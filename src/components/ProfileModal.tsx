import { MaterialCommunityIcons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
import { Alert, Image, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { Header } from '@/components/Header';
import Screen from '@/components/Screen';
import { SettingsGroup, SettingsRow } from '@/components/SettingsRow';
import { STYLE_OPTIONS, TYPE_LABELS, TYPE_ORDER } from '@/constants/clothing';
import { PRIVACY_SECTIONS, PRIVACY_UPDATED_AT } from '@/constants/privacyPolicy';
import { Palette, Radius, Type } from '@/constants/theme';
import { askToSignIn } from '@/features/auth/askToSignIn';
import AuthScreen, { type AuthMode } from '@/features/auth/AuthScreen';
import { useCloudSession } from '@/hooks/useCloudSession';
import MorningReminderModal from '@/features/notifications/MorningReminderModal';
import { loadReminderSettings } from '@/features/notifications/reminderSettings';
import {
  AGE_OPTIONS, CHANNEL_OPTIONS, COUNTRIES, GENDER_OPTIONS, OCCUPATION_OPTIONS, SHOPS,
  loadProfile, saveProfile as saveQuestionnaire, type UserProfile,
} from '@/features/onboarding/profile';
import ShopLogo from '@/features/onboarding/ShopLogo';
import type { ColdLevel, Profile } from '@/hooks/useProfile';
import { clearUserData } from '@/services/backupService';
import { enableCalendarAccess } from '@/services/calendarOccasion';
import { deleteCloudAccount, saveCloudBackup, signOutCloudAccount } from '@/services/cloudSync';
import type { IconName } from '@/services/weatherIcon';
import { DEFAULT_LAUNDRY, loadLaundryThresholds, saveLaundryThresholds } from '@/storage/preferences';

interface Props {
  visible: boolean;
  onClose: () => void;
  profile: Profile;
  update: (patch: Partial<Profile>) => void;
  onDataRestored?: () => void;
  onShowTutorial?: () => void;
}

type Page = 'main' | 'name' | 'style' | 'cold' | 'laundry' | 'shops' | 'about' | 'privacy';

const PAGE_TITLES: Record<Exclude<Page, 'main'>, string> = {
  name: 'Prénom',
  style: 'Style du quotidien',
  cold: 'Ressenti du froid',
  laundry: 'Lavage automatique',
  shops: 'Boutiques préférées',
  about: 'À propos de moi',
  privacy: 'Confidentialité',
};

const COLD_CHOICES: { key: ColdLevel; label: string; hint: string; icon: IconName }[] = [
  { key: 'frileux', label: 'J’ai souvent froid', hint: 'Tenues un peu plus chaudes', icon: 'snowflake' },
  { key: 'normal', label: 'Ça dépend des jours', hint: 'Tenues selon la météo', icon: 'thermometer' },
  { key: 'chaud', label: 'J’ai souvent chaud', hint: 'Tenues un peu plus légères', icon: 'fire' },
];

const COLD_LABELS: Record<ColdLevel, string> = { frileux: 'Frileux', normal: 'Normal', chaud: 'Toujours chaud' };

// ---------- Petits éléments des sous-pages ----------
function Choice({ label, hint, selected, onPress, icon }: {
  label: string; hint?: string; selected: boolean; onPress: () => void; icon?: IconName;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.choice, selected && styles.choiceOn, pressed && styles.pressed]}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
    >
      {icon && <MaterialCommunityIcons name={icon} size={26} color={Palette.textSecondary} />}
      <View style={styles.flex}>
        <Text style={styles.choiceLabel}>{label}</Text>
        {hint && <Text style={styles.hint}>{hint}</Text>}
      </View>
      <MaterialCommunityIcons
        name={selected ? 'check-circle' : 'circle-outline'}
        size={24}
        color={selected ? Palette.accent : Palette.textSecondary}
      />
    </Pressable>
  );
}

export default function ProfileModal({ visible, onClose, profile, update, onDataRestored = () => {}, onShowTutorial }: Props) {
  const [page, setPage] = useState<Page>('main');
  const [questionnaire, setQuestionnaire] = useState<UserProfile>({ onboardingDone: false });
  const [thresholds, setThresholds] = useState(DEFAULT_LAUNDRY);
  const session = useCloudSession();
  const [reminderOpen, setReminderOpen] = useState(false);
  const [reminderTime, setReminderTime] = useState('');
  const [syncStatus, setSyncStatus] = useState('Automatique, à chaque changement');
  const [authMode, setAuthMode] = useState<AuthMode | null>(null);

  // On revient toujours sur la page principale à la prochaine ouverture
  const close = () => { setPage('main'); onClose(); };

  useEffect(() => {
    if (!visible) return;
    loadProfile().then((value) => value && setQuestionnaire(value));
    loadLaundryThresholds().then(setThresholds);
  }, [visible]);

  // Relu aussi quand la fenêtre du rappel se referme
  useEffect(() => {
    if (!visible || reminderOpen) return;
    loadReminderSettings().then(({ enabled, hour, minute }) => setReminderTime(enabled ? `${hour} h ${String(minute).padStart(2, '0')}` : 'Désactivé'));
  }, [visible, reminderOpen]);

  // ---------- Actions ----------
  const patchQuestionnaire = (patch: Partial<UserProfile>) => {
    const next = { ...questionnaire, ...patch };
    setQuestionnaire(next);
    saveQuestionnaire(next).catch(() => {});
  };

  const setThreshold = (type: keyof typeof thresholds, delta: number) => {
    const next = { ...thresholds, [type]: Math.min(30, Math.max(1, thresholds[type] + delta)) };
    setThresholds(next);
    saveLaundryThresholds(next).catch(() => {});
  };

  // Sans compte, les infos du profil et la photo ne s'enregistrent pas : on propose de se connecter
  const ifSignedIn = (action: () => void) => () => (session ? action() : askToSignIn(() => setAuthMode('login')));

  const pickAvatar = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.7 });
    if (!res.canceled) update({ avatar: res.assets[0].uri });
  };

  const toggleCalendar = async (enabled: boolean) => {
    if (!enabled) { update({ calendarEnabled: false }); return; }
    try {
      if (await enableCalendarAccess()) update({ calendarEnabled: true });
      else Alert.alert('Accès refusé', 'Autorise le calendrier dans les réglages pour détecter l’occasion de ta journée.');
    } catch {
      Alert.alert('Calendrier indisponible', 'Impossible de demander l’accès au calendrier sur cet appareil.');
    }
  };

  const syncNow = async () => {
    setSyncStatus('Synchronisation…');
    try { await saveCloudBackup(); setSyncStatus('Tout est à jour'); }
    catch (error) { setSyncStatus(error instanceof Error ? error.message : 'Synchronisation impossible. Réessaie.'); }
  };

  const doSignOut = () => Alert.alert('Se déconnecter ?', 'Tes données restent sur ce téléphone.', [
    { text: 'Annuler', style: 'cancel' },
    { text: 'Se déconnecter', style: 'destructive', onPress: async () => { await signOutCloudAccount(); } },
  ]);

  const doDeleteAccount = () => Alert.alert(
    'Supprimer ton compte ?',
    'Ton compte, ton dressing, tes photos et toutes tes données seront effacés définitivement, en ligne et sur ce téléphone.',
    [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer mon compte', style: 'destructive', onPress: async () => {
        try {
          await deleteCloudAccount();
          Alert.alert('Compte supprimé', 'Redémarre l’app pour recommencer.');
          close();
        } catch (error) {
          Alert.alert('Suppression impossible', error instanceof Error ? error.message : 'Réessaie dans un instant.');
        }
      } },
    ],
  );

  const doClear = () => Alert.alert('Supprimer toutes les données ?', 'Cette action efface le dressing, les favoris, l’historique et le profil de ce téléphone.', [
    { text: 'Annuler', style: 'cancel' },
    { text: 'Tout supprimer', style: 'destructive', onPress: async () => {
      await clearUserData();
      Alert.alert('Données supprimées', 'Redémarre l’app pour recommencer.');
      close();
    } },
  ]);

  // ---------- Libellés affichés à droite des lignes ----------
  const styleLabel = STYLE_OPTIONS.find((s) => s.key === profile.style)?.label ?? '';
  const aboutLabel = [
    GENDER_OPTIONS.find((g) => g.key === questionnaire.gender)?.label.split(' ')[0],
    AGE_OPTIONS.find((a) => a.key === questionnaire.ageRange)?.label,
  ].filter(Boolean).join(', ');
  const shopsCount = questionnaire.shops?.length ?? 0;
  const version = Constants.expoConfig?.version ?? '';

  // ---------- Page principale : du plus utilisé au plus rare ----------
  const renderMain = () => (
    <>
      <View style={styles.identity}>
        <Pressable onPress={ifSignedIn(pickAvatar)} style={styles.avatarWrap} accessibilityRole="button" accessibilityLabel="Changer la photo">
          {profile.avatar
            ? <Image source={{ uri: profile.avatar }} style={styles.avatar} />
            : <Text style={styles.initial}>{profile.name.trim().charAt(0).toUpperCase() || '?'}</Text>}
          <View style={styles.cameraBadge}>
            <MaterialCommunityIcons name="camera" size={15} color={Palette.onInk} />
          </View>
        </Pressable>
        <Pressable style={styles.flex} onPress={ifSignedIn(() => setPage('name'))} accessibilityRole="button" accessibilityHint="Modifier le prénom">
          <Text style={styles.name} numberOfLines={1}>{profile.name.trim() || 'Ajoute ton prénom'}</Text>
          <Text style={styles.hint} numberOfLines={1}>{session?.user.email ?? 'Sans compte'}</Text>
        </Pressable>
      </View>

      {!session && (
        <Card style={styles.account}>
          <Text style={styles.accountTitle}>Garde ton dressing en sécurité</Text>
          <Text style={styles.text}>Avec un compte, tes vêtements et tes réglages te suivent d’un téléphone à l’autre.</Text>
          <Button label="Créer mon compte" onPress={() => setAuthMode('signup')} />
          <Button label="J’ai déjà un compte" kind="soft" onPress={() => setAuthMode('login')} />
        </Card>
      )}

      <SettingsGroup title="Chaque matin" footer="Les titres de tes événements sont lus sur ce téléphone et n’en sortent pas.">
        <SettingsRow icon="bell-outline" title="Rappel du matin" value={reminderTime} onPress={() => setReminderOpen(true)} />
        <SettingsRow icon="calendar-star" title="Suivre mon calendrier" subtitle="Choisit l’occasion selon ta journée" right={<Switch accessibilityLabel="Suivre mon calendrier" value={profile.calendarEnabled} onValueChange={toggleCalendar} trackColor={{ true: Palette.accentFill }} />} last />
      </SettingsGroup>

      <SettingsGroup title="Mes tenues">
        <SettingsRow icon="hanger" title="Style du quotidien" value={styleLabel} onPress={ifSignedIn(() => setPage('style'))} />
        <SettingsRow icon="thermometer" title="Ressenti du froid" value={COLD_LABELS[profile.cold]} onPress={ifSignedIn(() => setPage('cold'))} />
        <SettingsRow
          icon="temperature-celsius"
          title="Unité de température"
          last
          right={(
            <View style={styles.unitSwitch}>
              {(['C', 'F'] as const).map((u) => (
                <Pressable
                  key={u}
                  onPress={() => update({ unit: u })}
                  style={[styles.unitItem, profile.unit === u && styles.unitItemOn]}
                  hitSlop={4}
                  accessibilityRole="button"
                  accessibilityLabel={u === 'C' ? 'Degrés Celsius' : 'Degrés Fahrenheit'}
                  accessibilityState={{ selected: profile.unit === u }}
                >
                  <Text style={[styles.unitText, profile.unit === u && styles.unitTextOn]}>°{u}</Text>
                </Pressable>
              ))}
            </View>
          )}
        />
      </SettingsGroup>

      <SettingsGroup title="Mon dressing">
        <SettingsRow icon="washing-machine" title="Lavage automatique" subtitle="Après combien de ports une pièce est à laver" onPress={() => setPage('laundry')} />
        <SettingsRow icon="storefront-outline" title="Boutiques préférées" value={shopsCount ? String(shopsCount) : 'Aucune'} onPress={ifSignedIn(() => setPage('shops'))} />
        <SettingsRow icon="card-account-details-outline" title="À propos de moi" subtitle={aboutLabel || 'Genre, âge, situation, pays'} onPress={ifSignedIn(() => setPage('about'))} last />
      </SettingsGroup>

      <SettingsGroup title="Aide">
        {onShowTutorial && <SettingsRow icon="map-marker-path" title="Revoir le tuto" onPress={onShowTutorial} />}
        <SettingsRow icon="shield-lock-outline" title="Confidentialité" subtitle="Tes données et ce qu’on en fait" onPress={() => setPage('privacy')} last />
      </SettingsGroup>

      <SettingsGroup title={session ? 'Compte' : 'Données'}>
        {session && <SettingsRow icon="cloud-check-outline" title="Synchroniser maintenant" subtitle={syncStatus} onPress={syncNow} right={null} />}
        {session && <SettingsRow icon="logout" title="Se déconnecter" onPress={doSignOut} right={null} />}
        <SettingsRow icon="trash-can-outline" title="Effacer mes données" subtitle="Sur ce téléphone seulement" onPress={doClear} danger last={!session} />
        {session && <SettingsRow icon="account-remove-outline" title="Supprimer mon compte" onPress={doDeleteAccount} danger last />}
      </SettingsGroup>

      <Text style={styles.version}>HabilleToi{version ? `, version ${version}` : ''}</Text>
    </>
  );

  // ---------- Sous-pages ----------
  const renderPage = () => {
    switch (page) {
      case 'name':
        return (
          <>
            <TextInput
              style={styles.nameInput}
              value={profile.name}
              onChangeText={(name) => update({ name })}
              placeholder="Ton prénom"
              placeholderTextColor={Palette.textSecondary}
              autoFocus
              autoCapitalize="words"
              returnKeyType="done"
              onSubmitEditing={() => setPage('main')}
            />
            <Text style={styles.text}>L’app s’en sert pour te donner le conseil du jour.</Text>
          </>
        );
      case 'style':
        return STYLE_OPTIONS.map((o) => (
          <Choice key={o.key} label={o.label} selected={profile.style === o.key} onPress={() => { update({ style: o.key }); setPage('main'); }} />
        ));
      case 'cold':
        return COLD_CHOICES.map((c) => (
          <Choice
            key={c.key}
            label={c.label}
            hint={c.hint}
            selected={profile.cold === c.key}
            onPress={() => { update({ cold: c.key }); setPage('main'); }}
            icon={c.icon}
          />
        ));
      case 'laundry':
        return (
          <>
            <Text style={styles.text}>Une pièce passe dans « À laver » après ce nombre de ports.</Text>
            <View style={styles.listCard}>
              {TYPE_ORDER.map((type, i) => (
                <View key={type} style={[styles.stepRow, i < TYPE_ORDER.length - 1 && styles.stepSeparator]}>
                  <Text style={styles.stepLabel}>{TYPE_LABELS[type]}</Text>
                  <Pressable style={styles.stepBtn} onPress={() => setThreshold(type, -1)} accessibilityRole="button" accessibilityLabel={`Moins pour ${TYPE_LABELS[type]}`}>
                    <MaterialCommunityIcons name="minus" size={18} color={Palette.text} />
                  </Pressable>
                  <Text style={styles.stepValue}>{thresholds[type]}</Text>
                  <Pressable style={styles.stepBtn} onPress={() => setThreshold(type, 1)} accessibilityRole="button" accessibilityLabel={`Plus pour ${TYPE_LABELS[type]}`}>
                    <MaterialCommunityIcons name="plus" size={18} color={Palette.text} />
                  </Pressable>
                </View>
              ))}
            </View>
            <Button label="Revenir aux valeurs de départ" kind="soft" onPress={() => { setThresholds(DEFAULT_LAUNDRY); saveLaundryThresholds(DEFAULT_LAUNDRY).catch(() => {}); }} />
          </>
        );
      case 'shops':
        return (
          <View style={styles.shopGrid}>
            {SHOPS.map((shop) => {
              const selected = questionnaire.shops?.includes(shop.id) ?? false;
              return (
                <Pressable key={shop.id} style={[styles.shop, selected && styles.choiceOn]} accessibilityRole="checkbox" accessibilityState={{ checked: selected }}
                  onPress={() => patchQuestionnaire({ shops: selected ? questionnaire.shops?.filter((id) => id !== shop.id) : [...(questionnaire.shops ?? []), shop.id] })}>
                  <ShopLogo shop={shop} size={44} />
                  <Text style={styles.shopName} numberOfLines={1}>{shop.name}</Text>
                  {selected && <View style={styles.shopCheck}><MaterialCommunityIcons name="check" size={14} color={Palette.onAccent} /></View>}
                </Pressable>
              );
            })}
          </View>
        );
      case 'privacy':
        return (
          <>
            <Text style={styles.text}>Mise à jour le {PRIVACY_UPDATED_AT}</Text>
            {PRIVACY_SECTIONS.map((section) => (
              <View key={section.title} style={styles.privacy}>
                <Text style={styles.label}>{section.title}</Text>
                <Text style={styles.privacyText}>{section.body}</Text>
              </View>
            ))}
          </>
        );
      case 'about':
        return (
          <>
            <Text style={styles.label}>Genre</Text>
            <View style={styles.chips}>
              {GENDER_OPTIONS.map((o) => <Chip key={o.key} label={o.label} active={questionnaire.gender === o.key} onPress={() => patchQuestionnaire({ gender: o.key })} />)}
            </View>
            <Text style={styles.label}>Tranche d’âge</Text>
            <View style={styles.chips}>
              {AGE_OPTIONS.map((o) => <Chip key={o.key} label={o.label} active={questionnaire.ageRange === o.key} onPress={() => patchQuestionnaire({ ageRange: o.key })} />)}
            </View>
            <Text style={styles.label}>Situation</Text>
            <View style={styles.chips}>
              {OCCUPATION_OPTIONS.map((o) => <Chip key={o.key} label={o.label} active={questionnaire.occupation === o.key} onPress={() => patchQuestionnaire({ occupation: o.key })} />)}
            </View>
            <Text style={styles.label}>Pays</Text>
            <View style={styles.chips}>
              {COUNTRIES.map((c) => <Chip key={c} label={c} active={questionnaire.country === c} onPress={() => patchQuestionnaire({ country: c })} />)}
            </View>
            <Text style={styles.label}>Où j’achète mes vêtements</Text>
            <View style={styles.chips}>
              {CHANNEL_OPTIONS.map((o) => {
                const selected = questionnaire.channels?.includes(o.key) ?? false;
                return <Chip key={o.key} label={o.label} active={selected} onPress={() => patchQuestionnaire({
                  channels: selected ? questionnaire.channels?.filter((c) => c !== o.key) : [...(questionnaire.channels ?? []), o.key],
                })} />;
              })}
            </View>
          </>
        );
      default:
        return null;
    }
  };

  const isMain = page === 'main';

  return (
    <>
      <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={isMain ? close : () => setPage('main')}>
        <Screen>
          {isMain
            ? <Header title="Mon profil" onClose={close} />
            : <Header title={PAGE_TITLES[page]} onBack={() => setPage('main')} />}
          {/* La page principale reste en place sous la sous-page : au retour, on retrouve la ligne d'où l'on vient */}
          <View style={styles.flex}>
            <ScrollView
              contentContainerStyle={[styles.container, styles.main]}
              accessibilityElementsHidden={!isMain}
              importantForAccessibility={isMain ? 'auto' : 'no-hide-descendants'}
            >
              {renderMain()}
            </ScrollView>
            {!isMain && (
              <Animated.View key={page} entering={FadeIn.duration(200)} style={styles.over}>
                <ScrollView contentContainerStyle={[styles.container, styles.page]} keyboardShouldPersistTaps="handled">
                  {renderPage()}
                </ScrollView>
              </Animated.View>
            )}
          </View>
        </Screen>

        {/* Sur iOS, une fenêtre ouverte depuis le profil doit être déclarée à l'intérieur de celui-ci */}
        <MorningReminderModal visible={reminderOpen} onClose={() => setReminderOpen(false)} />
        <Modal visible={authMode !== null} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setAuthMode(null)}>
          {authMode && (
            <AuthScreen
              initialMode={authMode}
              onDone={({ restored }) => { setAuthMode(null); if (restored) onDataRestored(); }}
              onSkip={() => setAuthMode(null)}
            />
          )}
        </Modal>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.7 },
  container: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 60 },
  main: { gap: 28 },
  over: { ...StyleSheet.absoluteFill, backgroundColor: Palette.background },
  page: { gap: 12 },
  text: { color: Palette.textSecondary, fontSize: 16, lineHeight: 22 },
  hint: { color: Palette.textSecondary, fontSize: 15, lineHeight: 20 },
  label: { color: Palette.text, fontSize: 16, fontWeight: '700', marginTop: 10 },

  identity: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  avatarWrap: {
    width: 76, height: 76, borderRadius: 38, backgroundColor: Palette.accentFill,
    alignItems: 'center', justifyContent: 'center',
  },
  avatar: { width: 76, height: 76, borderRadius: 38 },
  initial: { ...Type.number, color: Palette.onAccent, fontSize: 32 },
  cameraBadge: {
    position: 'absolute', right: -4, bottom: -4, width: 30, height: 30, borderRadius: 15,
    backgroundColor: Palette.ink, alignItems: 'center', justifyContent: 'center',
    borderWidth: 3, borderColor: Palette.background,
  },
  name: { ...Type.heading },
  account: { gap: 10, backgroundColor: Palette.accentSoft },
  accountTitle: { ...Type.section },

  unitSwitch: { flexDirection: 'row', backgroundColor: Palette.surfaceRaised, borderRadius: Radius.pill, padding: 3 },
  unitItem: { minWidth: 46, minHeight: 34, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.pill },
  unitItemOn: { backgroundColor: Palette.ink },
  unitText: { color: Palette.textSecondary, fontWeight: '700', fontSize: 15 },
  unitTextOn: { color: Palette.onInk },

  version: { color: Palette.textSecondary, fontSize: 14, textAlign: 'center' },

  // Sous-pages
  nameInput: {
    backgroundColor: Palette.surfaceRaised, borderRadius: Radius.tile, paddingHorizontal: 18, height: 60,
    color: Palette.text, fontSize: 20, fontWeight: '600',
  },
  choice: {
    flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64,
    backgroundColor: Palette.surface, borderRadius: Radius.tile, padding: 16, borderWidth: 2, borderColor: 'transparent',
  },
  choiceOn: { borderColor: Palette.accent, backgroundColor: Palette.accentSoft },
  choiceLabel: { color: Palette.text, fontSize: 17, fontWeight: '600' },

  listCard: { backgroundColor: Palette.surface, borderRadius: Radius.card, paddingHorizontal: 16 },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  stepSeparator: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Palette.hairline },
  stepLabel: { flex: 1, color: Palette.text, fontSize: 16 },
  stepBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: Palette.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  stepValue: { ...Type.number, fontSize: 18, minWidth: 28, textAlign: 'center' },

  shopGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  shop: {
    width: '31%', flexGrow: 1, alignItems: 'center', gap: 8, paddingVertical: 14,
    borderRadius: Radius.tile, backgroundColor: Palette.surface, borderWidth: 2, borderColor: 'transparent',
  },
  shopName: { color: Palette.text, fontSize: 14, fontWeight: '600' },
  shopCheck: {
    position: 'absolute', top: 8, right: 8, width: 22, height: 22, borderRadius: 11,
    backgroundColor: Palette.accentFill, alignItems: 'center', justifyContent: 'center',
  },

  privacy: { gap: 4 },
  privacyText: { color: Palette.text, fontSize: 16, lineHeight: 24 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
