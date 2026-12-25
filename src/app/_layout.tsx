import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import * as Linking from 'expo-linking';
import { useEffect, useState } from 'react';
import { AppState, Modal, useColorScheme } from 'react-native';
import { useLifecycleLog } from '@/utils/lifecycleLog';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import AppTabs from '@/components/app-tabs';
import { TourOverlay } from '@/features/tutorial/tour';
import LoadingScreen from '@/components/loading-screen';
import { Palette } from '@/constants/theme';
import AuthScreen from '@/features/auth/AuthScreen';
import { parseRecoveryLink, recoveryState } from '@/features/auth/recoveryLink';
import { pullCloudChanges, saveCloudBackup } from '@/services/cloudSync';
import OnboardingFlow from '@/features/onboarding/OnboardingFlow';
import { useOnboardingGate } from '@/features/onboarding/useOnboardingGate';

SplashScreen.preventAutoHideAsync();

// Thèmes de navigation aux couleurs de l'app, qui suivent déjà le mode clair ou sombre
const colors = {
  background: Palette.background, card: Palette.background, border: Palette.border, text: Palette.text, primary: Palette.accent,
};
const LIGHT = { ...DefaultTheme, colors: { ...DefaultTheme.colors, ...colors } };
const DARK = { ...DarkTheme, colors: { ...DarkTheme.colors, ...colors } };

export default function TabLayout() {
  const { ready, done, finish } = useOnboardingGate();
  const navTheme = useColorScheme() === 'dark' ? DARK : LIGHT;
  useLifecycleLog('Layout racine');
  // Compte connecté : à chaque ouverture, on récupère ce qu'un autre téléphone a changé puis on envoie ce qui a changé ici ;
  // les changements partent aussi toutes les 30 s et quand on quitte l'app
  const [dataVersion, setDataVersion] = useState(0);
  useEffect(() => {
    const push = () => { saveCloudBackup().catch((e) => console.warn('Synchronisation :', e)); };
    // Des données ont changé : les écrans sont recréés pour les relire
    const pull = () => {
      pullCloudChanges().then((count) => { if (count) setDataVersion((v) => v + 1); })
        .catch((e) => console.warn('Synchronisation :', e));
    };
    pull();
    const timer = setInterval(push, 30_000);
    const sub = AppState.addEventListener('change', (status) => { if (status === 'active') pull(); else push(); });
    return () => { clearInterval(timer); sub.remove(); };
  }, []);
  // Lien « mot de passe oublié » touché alors qu'aucun écran de connexion ne l'attendait
  const linkingUrl = Linking.useLinkingURL();
  const [closedUrl, setClosedUrl] = useState<string | null>(null);
  const recoveryUrl = linkingUrl && linkingUrl !== closedUrl && !recoveryState.screenWaiting
    && !recoveryState.used.has(linkingUrl) && parseRecoveryLink(linkingUrl) ? linkingUrl : null;
  const closeRecovery = () => { if (recoveryUrl) recoveryState.used.add(recoveryUrl); setClosedUrl(recoveryUrl); };

  return (
    // L'écran de lancement natif et l'écran de chargement montrent la même image : on le retire dès le premier affichage
    <GestureHandlerRootView style={{ flex: 1 }} onLayout={() => { SplashScreen.hideAsync(); }}>
      <ThemeProvider value={navTheme}>
        <StatusBar style="auto" />
        {!ready ? <LoadingScreen /> : done ? <AppTabs key={dataVersion} /> : <OnboardingFlow onFinish={finish} />}
        <TourOverlay />
        <Modal visible={!!recoveryUrl} animationType="slide" presentationStyle="pageSheet" onRequestClose={closeRecovery}>
          {recoveryUrl && <AuthScreen initialMode="reset" recoveryUrl={recoveryUrl} onDone={closeRecovery} onSkip={closeRecovery} />}
        </Modal>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}