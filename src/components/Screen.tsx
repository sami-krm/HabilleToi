import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { Palette } from '@/constants/theme';

/** Fond et marges communs à tous les écrans et fenêtres. */
export default function Screen({ children }: { children: ReactNode }) {
  return (
    // Fournisseur local : une fenêtre Modal ne reçoit pas les marges de l'écran principal
    <SafeAreaProvider style={styles.root}>
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>{children}</SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Palette.background },
  safe: { flex: 1 },
});
