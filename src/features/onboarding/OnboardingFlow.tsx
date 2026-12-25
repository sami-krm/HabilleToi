import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import { type ComponentProps, type ReactNode, useState } from 'react';
import { Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInRight } from 'react-native-reanimated';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { IconButton } from '@/components/Header';
import { ListRow } from '@/components/ListRow';
import { ProgressBar } from '@/components/ProgressBar';
import Screen from '@/components/Screen';
import { STYLE_OPTIONS } from '@/constants/clothing';
import { BrandGradient, Palette, Radius, Type } from '@/constants/theme';
import AuthScreen, { type AuthMode } from '@/features/auth/AuthScreen';
import ShopImport from '@/features/import/ShopImport';
import { useCloudSession } from '@/hooks/useCloudSession';
import { type ColdLevel, patchStoredProfile } from '@/hooks/useProfile';
import { restoreCloudBackup } from '@/services/cloudSync';
import type { Style } from '@/types';
import ShopLogo from './ShopLogo';
import {
  AGE_OPTIONS, CHANNEL_OPTIONS, COUNTRIES, GENDER_OPTIONS, GOAL_OPTIONS, OCCUPATION_OPTIONS, SHOPS,
  loadProfile, saveProfile, type Option, type UserProfile,
} from './profile';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

interface Answers extends Omit<UserProfile, 'onboardingDone'> {
  name?: string;
  style?: Style;
  cold?: ColdLevel;
}

// Questions, dans l'ordre (une par écran, avec barre de progression)
const QUESTIONS = [
  'name', 'goals', 'gender', 'style', 'cold', 'occupation', 'age', 'country', 'channels', 'shops',
] as const;
type Question = (typeof QUESTIONS)[number];
type Step = 'welcome' | Question | 'summary' | 'auth' | 'import';

const STYLE_ICONS: Record<Style, IconName> = {
  casual: 'tshirt-crew-outline', sport: 'run', formel: 'tie', soiree: 'glass-cocktail',
};

const COLD_OPTIONS: Option<ColdLevel>[] = [
  { key: 'frileux', label: 'J’ai souvent froid', icon: 'snowflake' },
  { key: 'normal', label: 'Ça dépend des jours', icon: 'thermometer' },
  { key: 'chaud', label: 'J’ai souvent chaud', icon: 'fire' },
];

/** Ce que chaque réponse change dans les tenues proposées. */
const COLD_EFFECTS: Record<ColdLevel, string> = {
  frileux: 'Tu as souvent froid : tes tenues seront plus chaudes.',
  normal: 'Ça dépend des jours : tes tenues suivent la météo.',
  chaud: 'Tu as souvent chaud : tes tenues seront plus légères.',
};

const AUTO_NEXT_MS = 260; // délai avant de passer à la question suivante après un choix unique

const toggle = <T extends string>(list: T[] | undefined, value: T): T[] => {
  const cur = list ?? [];
  return cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value];
};

// ---------- Cartes de réponse ----------
function ChoiceCard({ option, selected, multi, onPress }: {
  option: Option; selected: boolean; multi?: boolean; onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, selected && styles.cardOn, pressed && styles.pressed]}
      accessibilityRole={multi ? 'checkbox' : 'radio'}
      accessibilityState={{ checked: selected }}
    >
      {option.icon && (
        <MaterialCommunityIcons name={option.icon as IconName} size={26} color={selected ? Palette.accent : Palette.textSecondary} />
      )}
      <Text style={styles.cardLabel}>{option.label}</Text>
      <MaterialCommunityIcons
        name={selected ? (multi ? 'checkbox-marked-circle' : 'radiobox-marked') : (multi ? 'checkbox-blank-circle-outline' : 'radiobox-blank')}
        size={24}
        color={selected ? Palette.accent : Palette.hairline}
      />
    </Pressable>
  );
}

// ---------- Flux principal ----------
export default function OnboardingFlow({ onFinish }: { onFinish: () => void }) {
  const [step, setStep] = useState<Step>('welcome');
  const [a, setA] = useState<Answers>({});
  const [authMode, setAuthMode] = useState<AuthMode>('signup');
  const session = useCloudSession();

  const qIndex = QUESTIONS.indexOf(step as Question);
  const isQuestion = qIndex >= 0;

  const goTo = (next: Step) => setStep(next);
  const next = () => goTo(isQuestion && qIndex < QUESTIONS.length - 1 ? QUESTIONS[qIndex + 1] : 'summary');
  // Le compte est déjà créé : la première question ne revient pas en arrière
  const back = () => { if (qIndex > 0) goTo(QUESTIONS[qIndex - 1]); };

  /** Choix unique : on enregistre puis on avance tout seul, comme dans la plupart des questionnaires. */
  const pick = (patch: Partial<Answers>) => {
    Haptics.selectionAsync().catch(() => {});
    setA((p) => ({ ...p, ...patch }));
    setTimeout(next, AUTO_NEXT_MS);
  };

  const saveAnswers = async () => {
    const { name, style, cold, ...questionnaire } = a;
    await saveProfile({ ...questionnaire, onboardingDone: true });
    await patchStoredProfile({
      ...(name?.trim() ? { name: name.trim() } : {}),
      ...(style ? { style } : {}),
      ...(cold ? { cold } : {}),
    });
  };

  const finish = async () => {
    await saveAnswers();
    onFinish();
  };

  // Sans compte, rien ne serait enregistré : on saute le questionnaire, seul le fait d'avoir vu l'accueil est retenu
  const skipAccount = () => Alert.alert(
    'Continuer sans compte ?',
    'Tu pourras découvrir l’app, puis créer ton compte plus tard depuis le Profil pour enregistrer tes préférences et ton dressing.',
    [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Continuer', onPress: async () => { await saveProfile({ onboardingDone: true }); onFinish(); } },
    ],
  );

  // Déjà connecté (données du téléphone effacées) : on récupère le compte au lieu de redemander la connexion
  const startAccount = async () => {
    if (!session) { setAuthMode('signup'); goTo('auth'); return; }
    afterAuth({ restored: await restoreCloudBackup().then((count) => count > 0).catch(() => false) });
  };

  const afterAuth = async ({ restored }: { restored: boolean }) => {
    // Connexion d'un ancien utilisateur : sa sauvegarde contient déjà son profil
    if (restored && (await loadProfile())?.onboardingDone) { onFinish(); return; }
    goTo('name');
  };

  // ---------- Écrans hors questions ----------
  if (step === 'welcome') {
    return (
      <SafeAreaProvider style={styles.welcome}>
        <StatusBar style="light" />
        <SafeAreaView style={styles.welcomeSafe}>
          <Image source={require('@/assets/images/logo-horizontal.png')} style={styles.welcomeLogo} resizeMode="contain" accessibilityLabel="HabilleToi" />

          {/* Ce que l'app fait, en une image : la météo, et la tenue qui va avec */}
          <Animated.View entering={FadeInDown.duration(500)} style={styles.sample}>
            <View style={styles.sampleWeather}>
              <MaterialCommunityIcons name="weather-partly-cloudy" size={20} color={Palette.black} />
              <Text style={styles.sampleWeatherText}>8° ce matin</Text>
            </View>
            <Image
              source={require('@/assets/images/welcome-outfit.png')}
              style={styles.sampleOutfit}
              resizeMode="contain"
              accessibilityLabel="Exemple de tenue : veste, pull, jean, baskets et bonnet"
            />
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(150).duration(500)} style={styles.welcomeTexts}>
            <Text style={styles.welcomeTitle} accessibilityRole="header">Ta tenue idéale, chaque matin</Text>
            <Text style={styles.welcomeText}>L’app regarde la météo et choisit dans tes vrais vêtements.</Text>
          </Animated.View>

          <Animated.View entering={FadeIn.delay(350).duration(400)} style={styles.welcomeActions}>
            <Button label="Commencer" kind="sun" onPress={startAccount} />
            <Button label="J’ai déjà un compte" kind="veil" onPress={() => { setAuthMode('login'); goTo('auth'); }} />
          </Animated.View>
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  if (step === 'summary') {
    const style = STYLE_OPTIONS.find((s) => s.key === (a.style ?? 'casual'));
    const shopsCount = a.shops?.length ?? 0;
    return (
      <Screen>
        <ScrollView contentContainerStyle={styles.body}>
          <Animated.View entering={FadeInDown.duration(400)} style={styles.question}>
            <Text style={Type.title} accessibilityRole="header">{a.name?.trim() ? `C’est prêt, ${a.name.trim()} !` : 'C’est prêt !'}</Text>
            <Text style={styles.subtitle}>Voilà ce que l’app retient pour composer tes tenues. Tu peux tout changer dans ton profil.</Text>
            <Card style={styles.content}>
              <ListRow icon={STYLE_ICONS[a.style ?? 'casual']} title="Style du quotidien" subtitle={style?.label} />
              <ListRow icon="thermometer" title="Température" subtitle={COLD_EFFECTS[a.cold ?? 'normal']} />
              <ListRow icon="storefront-outline" title="Boutiques" subtitle={shopsCount ? `${shopsCount} boutique${shopsCount > 1 ? 's' : ''} pour importer tes achats` : 'Aucune pour l’instant'} />
            </Card>
          </Animated.View>
        </ScrollView>
        <View style={styles.footer}>
          <Button label={shopsCount ? 'Importer mes achats' : 'Découvrir l’app'} onPress={() => (shopsCount ? goTo('import') : finish())} />
        </View>
      </Screen>
    );
  }

  if (step === 'auth') {
    return (
      <AuthScreen
        initialMode={authMode}
        onDone={afterAuth}
        onSkip={skipAccount}
        onBack={() => goTo('welcome')}
      />
    );
  }

  if (step === 'import') {
    return <ShopImport shopIds={a.shops ?? []} onBack={() => goTo('summary')} onDone={finish} />;
  }

  // ---------- Questions ----------
  const firstName = a.name?.trim();
  let title = '';
  let subtitle: string | undefined;
  let canContinue = true;
  let multi = false;
  let content: ReactNode = null;

  switch (step) {
    case 'name':
      title = 'Comment tu t’appelles ?';
      subtitle = 'Pour te dire bonjour chaque matin.';
      canContinue = !!firstName;
      content = (
        <TextInput
          style={styles.nameInput}
          value={a.name ?? ''}
          onChangeText={(name) => setA((p) => ({ ...p, name }))}
          placeholder="Ton prénom"
          placeholderTextColor={Palette.textSecondary}
          autoFocus
          autoCapitalize="words"
          autoComplete="given-name"
          textContentType="givenName"
          returnKeyType="next"
          onSubmitEditing={() => firstName && next()}
        />
      );
      break;
    case 'goals':
      title = firstName ? `Enchanté, ${firstName} ! Qu’attends-tu de l’app ?` : 'Qu’attends-tu de l’app ?';
      subtitle = 'Plusieurs réponses possibles.';
      multi = true;
      canContinue = (a.goals?.length ?? 0) > 0;
      content = GOAL_OPTIONS.map((o) => (
        <ChoiceCard key={o.key} option={o} multi selected={a.goals?.includes(o.key) ?? false}
          onPress={() => setA((p) => ({ ...p, goals: toggle(p.goals, o.key) }))} />
      ));
      break;
    case 'gender':
      title = 'Tu es…';
      subtitle = 'Pour adapter les suggestions à ta silhouette.';
      content = GENDER_OPTIONS.map((o) => (
        <ChoiceCard key={o.key} option={o} selected={a.gender === o.key} onPress={() => pick({ gender: o.key })} />
      ));
      break;
    case 'style':
      title = 'Ton style au quotidien ?';
      subtitle = 'Tu pourras toujours changer d’occasion sur l’accueil.';
      content = (
        <View style={styles.tiles}>
          {STYLE_OPTIONS.map((o) => {
            const selected = a.style === o.key;
            return (
              <Pressable key={o.key} onPress={() => pick({ style: o.key })}
                style={({ pressed }) => [styles.tile, selected && styles.cardOn, pressed && styles.pressed]}
                accessibilityRole="radio" accessibilityState={{ checked: selected }}>
                <MaterialCommunityIcons name={STYLE_ICONS[o.key]} size={44} color={selected ? Palette.accent : Palette.textSecondary} />
                <Text style={styles.tileLabel}>{o.label}</Text>
              </Pressable>
            );
          })}
        </View>
      );
      break;
    case 'cold':
      title = 'Plutôt frileux ou toujours en t-shirt ?';
      subtitle = 'On ajuste la chaleur des tenues proposées.';
      content = COLD_OPTIONS.map((o) => (
        <ChoiceCard key={o.key} option={o} selected={a.cold === o.key} onPress={() => pick({ cold: o.key })} />
      ));
      break;
    case 'occupation':
      title = 'Quelle est ta situation ?';
      subtitle = 'Un look de bureau ou de cours ne se compose pas pareil.';
      content = OCCUPATION_OPTIONS.map((o) => (
        <ChoiceCard key={o.key} option={o} selected={a.occupation === o.key} onPress={() => pick({ occupation: o.key })} />
      ));
      break;
    case 'age':
      title = 'Quel âge as-tu ?';
      content = (
        <View style={styles.chips}>
          {AGE_OPTIONS.map((o) => <Chip key={o.key} label={o.label} active={a.ageRange === o.key} onPress={() => pick({ ageRange: o.key })} />)}
        </View>
      );
      break;
    case 'country':
      title = 'Dans quel pays vis-tu ?';
      subtitle = 'Les boutiques et le climat varient selon les pays.';
      content = (
        <View style={styles.chips}>
          {COUNTRIES.map((c) => <Chip key={c} label={c} active={a.country === c} onPress={() => pick({ country: c })} />)}
        </View>
      );
      break;
    case 'channels':
      title = 'Où achètes-tu tes vêtements ?';
      subtitle = 'Plusieurs réponses possibles.';
      multi = true;
      canContinue = (a.channels?.length ?? 0) > 0;
      content = CHANNEL_OPTIONS.map((o) => (
        <ChoiceCard key={o.key} option={o} multi selected={a.channels?.includes(o.key) ?? false}
          onPress={() => setA((p) => ({ ...p, channels: toggle(p.channels, o.key) }))} />
      ));
      break;
    case 'shops':
      title = 'Tes boutiques préférées';
      subtitle = 'Tu pourras y importer tes achats en un geste.';
      multi = true;
      content = (
        <View style={styles.grid}>
          {SHOPS.map((shop) => {
            const selected = a.shops?.includes(shop.id) ?? false;
            return (
              <Pressable key={shop.id} style={[styles.shop, selected && styles.cardOn]}
                accessibilityRole="checkbox" accessibilityLabel={shop.name} accessibilityState={{ checked: selected }}
                onPress={() => setA((p) => ({ ...p, shops: toggle(p.shops, shop.id) }))}>
                <ShopLogo shop={shop} size={48} />
                <Text style={styles.shopName} numberOfLines={1}>{shop.name}</Text>
                {selected && (
                  <View style={styles.shopCheck}>
                    <MaterialCommunityIcons name="check" size={14} color={Palette.onAccent} />
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      );
      break;
  }

  // Le bouton n'est utile que pour la saisie du prénom et les choix multiples
  const showContinue = step === 'name' || multi;

  return (
    <Screen>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          {qIndex > 0 && <IconButton icon="arrow-left" label="Retour" onPress={back} />}
          <View style={styles.flex}><ProgressBar value={qIndex} total={QUESTIONS.length} label={`Question ${qIndex + 1} sur ${QUESTIONS.length}`} /></View>
          <Pressable onPress={next} hitSlop={12} accessibilityRole="button">
            <Text style={styles.skip}>Passer</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <Animated.View key={step} entering={FadeInRight.duration(280)} style={styles.question}>
            <Text style={Type.title} accessibilityRole="header">{title}</Text>
            {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
            <View style={styles.content}>{content}</View>
          </Animated.View>
        </ScrollView>

        {showContinue && (
          <View style={styles.footer}>
            <Button label="Continuer" disabled={!canContinue} onPress={next} />
          </View>
        )}
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.75 },

  // Bienvenue, sur le violet du logo : même suite que l'écran de lancement
  welcome: { flex: 1, backgroundColor: Palette.accentFill, experimental_backgroundImage: BrandGradient },
  welcomeSafe: { flex: 1, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12, gap: 24 },
  welcomeLogo: { width: 168, height: 30, alignSelf: 'center' },
  sample: { flex: 1, borderRadius: Radius.card, backgroundColor: Palette.studio, padding: 16 },
  sampleWeather: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sampleWeatherText: { ...Type.number, fontSize: 17, color: Palette.black },
  sampleOutfit: { flex: 1, width: '100%' },
  welcomeTexts: { gap: 8 },
  welcomeTitle: { ...Type.title, color: Palette.white, textAlign: 'center' },
  welcomeText: { color: Palette.white, fontSize: 17, lineHeight: 24, textAlign: 'center' },
  welcomeActions: { gap: 10 },

  // Questions
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 52, paddingHorizontal: 20, paddingTop: 8 },
  skip: { color: Palette.accent, fontSize: 16, fontWeight: '600' },
  body: { paddingHorizontal: 20, paddingTop: 24, paddingBottom: 24 },
  question: { gap: 8 },
  subtitle: { fontSize: 17, lineHeight: 24, color: Palette.textSecondary },
  content: { marginTop: 16, gap: 10 },

  card: {
    flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64,
    backgroundColor: Palette.surface, borderRadius: Radius.tile, paddingHorizontal: 16, paddingVertical: 12,
    borderWidth: 2, borderColor: 'transparent',
  },
  cardOn: { borderColor: Palette.accent, backgroundColor: Palette.accentSoft },
  cardLabel: { flex: 1, fontSize: 17, fontWeight: '600', color: Palette.text },

  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    width: '47%', flexGrow: 1, height: 140, alignItems: 'center', justifyContent: 'center', gap: 12,
    backgroundColor: Palette.surface, borderRadius: Radius.card, borderWidth: 2, borderColor: 'transparent',
  },
  tileLabel: { ...Type.section },

  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },

  nameInput: {
    backgroundColor: Palette.surfaceRaised, borderRadius: Radius.tile, paddingHorizontal: 18, height: 64,
    color: Palette.text, fontSize: 22, fontWeight: '600',
  },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  shop: {
    width: '30%', flexGrow: 1, alignItems: 'center', gap: 8, paddingVertical: 14,
    borderRadius: Radius.tile, backgroundColor: Palette.surface, borderWidth: 2, borderColor: 'transparent',
  },
  shopName: { fontSize: 14, fontWeight: '600', maxWidth: '90%', color: Palette.text },
  shopCheck: {
    position: 'absolute', top: 6, right: 6, width: 22, height: 22, borderRadius: 11,
    backgroundColor: Palette.accentFill, alignItems: 'center', justifyContent: 'center',
  },

  footer: { paddingHorizontal: 20, paddingBottom: 24, paddingTop: 8 },
});
