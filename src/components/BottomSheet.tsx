import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, SlideInDown } from 'react-native-reanimated';
import { initialWindowMetrics } from 'react-native-safe-area-context';

import { Palette, Type } from '@/constants/theme';

// Marge du bas de l'écran seul : dans un onglet, useSafeAreaInsets compterait aussi la barre d'onglets, cachée par la feuille
const BOTTOM = initialWindowMetrics?.insets.bottom ?? 0;

interface Props {
  visible: boolean;
  onClose: () => void;
  /** iOS : appelé une fois la feuille vraiment disparue. */
  onDismiss?: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
}

/** Petite feuille en bas de l'écran, pour un choix rapide ou une info à lire d'un coup d'œil. Toucher au-dessus la referme. */
export function BottomSheet({ visible, onClose, onDismiss, title, subtitle, children }: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} onDismiss={onDismiss}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel="Fermer" />
      <Animated.View entering={SlideInDown.duration(280).easing(Easing.out(Easing.cubic))} style={styles.sheet}>
        <Text style={styles.title} accessibilityRole="header">{title}</Text>
        {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
        <View style={styles.content}>{children}</View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(14,10,36,0.45)' },
  sheet: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    paddingHorizontal: 22, paddingTop: 22, paddingBottom: BOTTOM + 10,
    borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: Palette.surface,
  },
  title: { ...Type.section },
  subtitle: { color: Palette.textSecondary, fontSize: 15, lineHeight: 21, marginTop: 2 },
  content: { marginTop: 8 },
});
