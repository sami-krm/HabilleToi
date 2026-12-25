import type { ReactNode } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';

import { Palette, Radius } from '@/constants/theme';

/** Bloc de contenu posé sur la page. */
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: { borderRadius: Radius.card, padding: 18, backgroundColor: Palette.surface, overflow: 'hidden' },
});
