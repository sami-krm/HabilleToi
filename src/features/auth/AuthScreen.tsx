import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AnimatedSegmented } from '@/components/AnimatedSegmented';
import { Button } from '@/components/Button';
import { IconButton } from '@/components/Header';
import Screen from '@/components/Screen';
import { Palette, Radius, Type } from '@/constants/theme';
import {
  createCloudAccount, isCloudSyncConfigured, requestPasswordReset, restoreCloudBackup, saveCloudBackup,
  setPasswordFromRecovery, signInCloudAccount,
} from '@/services/cloudSync';

import { parseRecoveryLink, recoveryState } from './recoveryLink';

export type AuthMode = 'signup' | 'login' | 'reset';

interface Props {
  initialMode?: AuthMode;
  /** restored = une sauvegarde en ligne a remplacé les données du téléphone. */
  onDone: (result: { restored: boolean }) => void;
  onSkip: () => void;
  onBack?: () => void;
  /** Lien « mot de passe oublié » qui a ouvert l'app (mode reset). */
  recoveryUrl?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;
const MODES: { key: AuthMode; label: string }[] = [
  { key: 'signup', label: 'Inscription' },
  { key: 'login', label: 'Connexion' },
];

/** Inscription ou connexion par e-mail (compte Supabase), avec possibilité de continuer sans compte. */
export default function AuthScreen({ initialMode = 'signup', onDone, onSkip, onBack, recoveryUrl }: Props) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  // Mot de passe oublié : on attend le lien reçu par e-mail (URL de l'app au moment de l'envoi)
  const [linkSent, setLinkSent] = useState(false);
  const [urlAtSend, setUrlAtSend] = useState<string | null>(null);
  const linkingUrl = Linking.useLinkingURL();
  const incomingUrl = linkSent ? (linkingUrl !== urlAtSend ? linkingUrl : null) : recoveryUrl ?? null;
  const link = mode === 'reset' ? parseRecoveryLink(incomingUrl) : null;
  const tokens = link && !('error' in link) ? link : null;
  if (linkSent && incomingUrl && link) recoveryState.used.add(incomingUrl);
  const configured = isCloudSyncConfigured();

  useEffect(() => {
    recoveryState.screenWaiting = linkSent;
    return () => { recoveryState.screenWaiting = false; };
  }, [linkSent]);

  const emailOk = EMAIL_RE.test(email.trim());
  const passwordOk = password.length >= MIN_PASSWORD;
  const resetReady = tokens ? passwordOk : emailOk;
  const canSubmit = configured && !busy && (mode === 'reset' ? resetReady : emailOk && passwordOk);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError('');
    setInfo('');
    setLinkSent(false);
  };

  const submit = async () => {
    setBusy(true);
    setError('');
    setInfo('');
    try {
      if (mode === 'reset') {
        if (!tokens) {
          await requestPasswordReset(email);
          setUrlAtSend(linkingUrl);
          setLinkSent(true);
          setPassword('');
          setInfo('Si un compte existe pour cette adresse, un e-mail « Reset Your Password » vient d’être envoyé. Ouvre-le sur ce téléphone et touche le lien.');
          return;
        }
        await setPasswordFromRecovery(tokens, password);
        const restored = await restoreCloudBackup().then((count) => count > 0).catch(() => false);
        onDone({ restored });
      } else if (mode === 'signup') {
        const session = await createCloudAccount(email, password);
        if (!session) {
          // Le projet demande de confirmer l'adresse avant la première connexion
          setInfo('Compte créé ! Confirme ton adresse depuis l’e-mail reçu, puis connecte-toi.');
          setMode('login');
          return;
        }
        saveCloudBackup().catch(() => {});
        onDone({ restored: false });
      } else {
        await signInCloudAccount(email, password);
        // On récupère les données du compte sur ce téléphone
        const restored = await restoreCloudBackup().then((count) => count > 0).catch(() => false);
        onDone({ restored });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Connexion impossible. Réessaie.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          {onBack ? <IconButton icon="arrow-left" label="Retour" onPress={onBack} /> : <View />}
          <Pressable onPress={onSkip} hitSlop={12} accessibilityRole="button">
            <Text style={styles.link}>Plus tard</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <Animated.View key={mode} entering={FadeIn.duration(250)} style={styles.intro}>
            <Text style={styles.title} accessibilityRole="header">{mode === 'signup' ? 'Crée ton compte' : mode === 'reset' ? 'Mot de passe oublié' : 'Content de te revoir'}</Text>
            <Text style={styles.subtitle}>
              {mode === 'signup'
                ? 'Ton dressing, tes favoris et tes réglages te suivent d’un téléphone à l’autre.'
                : mode === 'reset'
                  ? tokens ? 'Choisis ton nouveau mot de passe.' : 'Indique ton adresse : on t’envoie un lien pour choisir un nouveau mot de passe.'
                  : 'Connecte-toi pour retrouver ton dressing.'}
            </Text>
          </Animated.View>

          {mode !== 'reset' && <AnimatedSegmented options={MODES} value={mode} onChange={switchMode} />}

          <View style={styles.form}>
            {!tokens && <View style={styles.field}>
              <MaterialCommunityIcons name="email-outline" size={22} color={Palette.textSecondary} />
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="Adresse e-mail"
                placeholderTextColor={Palette.textSecondary}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                textContentType="emailAddress"
                autoCorrect={false}
              />
              {emailOk && <MaterialCommunityIcons name="check-circle" size={20} color={Palette.success} />}
            </View>}
            {(mode !== 'reset' || tokens) && <View style={styles.field}>
              <MaterialCommunityIcons name="lock-outline" size={22} color={Palette.textSecondary} />
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                placeholder={mode === 'reset' ? 'Nouveau mot de passe' : 'Mot de passe'}
                placeholderTextColor={Palette.textSecondary}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                textContentType={mode === 'login' ? 'password' : 'newPassword'}
                onSubmitEditing={() => canSubmit && submit()}
              />
              <Pressable onPress={() => setShowPassword((v) => !v)} hitSlop={10} accessibilityRole="button"
                accessibilityLabel={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}>
                <MaterialCommunityIcons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={22} color={Palette.textSecondary} />
              </Pressable>
            </View>}
            {mode === 'login' && (
              <Pressable style={styles.forgot} onPress={() => switchMode('reset')} hitSlop={8} accessibilityRole="button">
                <Text style={styles.link}>Mot de passe oublié ?</Text>
              </Pressable>
            )}
            {(mode === 'signup' || tokens) && (
              <Text style={[styles.hint, password.length > 0 && !passwordOk && styles.hintWarn]}>
                Au moins {MIN_PASSWORD} caractères
              </Text>
            )}

            {!configured && (
              <Text style={styles.notice}>Les comptes ne sont pas encore disponibles dans cette version. Tu peux continuer sans compte.</Text>
            )}
            {link && 'error' in link ? <Text style={styles.error}>{link.error}</Text> : null}
            {error ? <Text style={styles.error}>{error}</Text> : null}
            {info && !tokens ? <Text style={styles.info}>{info}</Text> : null}
          </View>
        </ScrollView>

        <SafeAreaView edges={['bottom']} style={styles.footer}>
          <Button
            label={mode === 'signup' ? 'Créer mon compte' : mode === 'login' ? 'Se connecter' : tokens ? 'Changer le mot de passe' : linkSent ? 'Renvoyer le lien' : 'Envoyer le lien'}
            onPress={submit}
            busy={busy}
            disabled={!canSubmit}
          />
          {mode === 'reset' && <Button label="Revenir à la connexion" kind="soft" onPress={() => switchMode('login')} />}
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 52, paddingHorizontal: 20, paddingTop: 10 },
  link: { color: Palette.accent, fontWeight: '600', fontSize: 16 },
  body: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 24, gap: 24 },
  intro: { gap: 8 },
  title: { ...Type.title },
  subtitle: { color: Palette.textSecondary, fontSize: 17, lineHeight: 24 },
  form: { gap: 12 },
  field: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: Palette.surfaceRaised, borderRadius: Radius.tile, paddingHorizontal: 16, height: 56,
  },
  input: { flex: 1, color: Palette.text, fontSize: 17, height: '100%' },
  forgot: { alignSelf: 'flex-start', paddingVertical: 4 },
  hint: { color: Palette.textSecondary, fontSize: 15 },
  hintWarn: { color: Palette.warning },
  notice: { color: Palette.warning, fontSize: 15, lineHeight: 21 },
  error: { color: Palette.danger, fontSize: 15, lineHeight: 21, fontWeight: '600' },
  info: { color: Palette.text, fontSize: 15, lineHeight: 21, backgroundColor: Palette.accentSoft, borderRadius: Radius.tile, padding: 14, overflow: 'hidden' },
  footer: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12, gap: 10 },
});
