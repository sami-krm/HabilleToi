import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { ActivityIndicator, Image, StyleSheet, View } from 'react-native';

import { Palette } from '@/constants/theme';

/** Même image que l'écran de lancement natif : l'app s'ouvre sans changement d'écran. children remplace l'attente (erreur…). */
export default function LoadingScreen({ children }: { children?: ReactNode }) {
  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <Image source={require('@/assets/images/splash-screen.png')} style={styles.image} resizeMode="cover" accessibilityLabel="HabilleToi" />
      <View style={styles.below}>{children ?? <ActivityIndicator size="large" color={Palette.white} accessibilityLabel="Chargement" />}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Palette.accentFill },
  image: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  below: { position: 'absolute', top: '62%', left: 32, right: 32, gap: 14 },
});
