import { DarkTheme, ThemeProvider } from 'expo-router';
import * as Linking from 'expo-linking';
import { useEffect, useState } from 'react';
import { AppState, Modal } from 'react-native';
import { useLifecycleLog } from '@/utils/lifecycleLog';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import AppTabs from '@/components/app-tabs';
import LoadingScreen from '@/components/loading-screen';
import { Palette } from '@/constants/theme';
import AuthScreen from '@/features/auth/AuthScreen';
import { parseRecoveryLink, recoveryState } from '@/features/auth/recoveryLink';
import { saveCloudBackup } from '@/services/cloudSync';
import OnboardingFlow from '@/features/onboarding/OnboardingFlow';
import { useOnboardingGate } from '@/features/onboarding/useOnboardingGate';

SplashScreen.preventAutoHideAsync();

// Thème de navigation sombre, aux couleurs de l'app
const navTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: Palette.background,
    card: Palette.background,
    border: Palette.border,
    text: Palette.text,
    primary: Palette.accent,
  },
};

export default function TabLayout() {
  const { ready, done, finish } = useOnboardingGate();
  useLifecycleLog('Layout racine');
  // Compte connecté : les changements partent dans la base au lancement, toutes les 30 s et quand on quitte l'app
  useEffect(() => {
    const push = () => { saveCloudBackup().catch((e) => console.warn('Synchronisation :', e)); };
    push();
    const timer = setInterval(push, 30_000);
    const sub = AppState.addEventListener('change', (status) => { if (status !== 'active') push(); });
    return () => { clearInterval(timer); sub.remove(); };
  }, []);
  // Lien « mot de passe oublié » touché alors qu'aucun écran de connexion ne l'attendait
  const linkingUrl = Linking.useLinkingURL();
  const [closedUrl, setClosedUrl] = useState<string | null>(null);
  const recoveryUrl = linkingUrl && linkingUrl !== closedUrl && !recoveryState.screenWaiting
    && !recoveryState.used.has(linkingUrl) && parseRecoveryLink(linkingUrl) ? linkingUrl : null;
  const closeRecovery = () => { if (recoveryUrl) recoveryState.used.add(recoveryUrl); setClosedUrl(recoveryUrl); };

  return (
    // L'écran de lancement natif est une copie de l'écran de chargement : on le retire dès le premier affichage
    <GestureHandlerRootView style={{ flex: 1 }} onLayout={() => { SplashScreen.hideAsync(); }}>
      <ThemeProvider value={navTheme}>
        <StatusBar style="light" />
        {!ready ? <LoadingScreen /> : done ? <AppTabs /> : <OnboardingFlow onFinish={finish} />}
        <Modal visible={!!recoveryUrl} animationType="slide" presentationStyle="pageSheet" onRequestClose={closeRecovery}>
          {recoveryUrl && <AuthScreen initialMode="reset" recoveryUrl={recoveryUrl} onDone={closeRecovery} onSkip={closeRecovery} />}
        </Modal>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}