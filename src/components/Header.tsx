import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Palette, Type } from '@/constants/theme';
import type { IconName } from '@/services/weatherIcon';

/** Petit bouton rond des en-têtes. */
export function IconButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <MaterialCommunityIcons name={icon} size={22} color={Palette.text} />
    </Pressable>
  );
}

interface Props {
  title: string;
  subtitle?: string;
  /** Flèche de retour devant le titre (écran ouvert depuis un autre). */
  onBack?: () => void;
  /** Croix de fermeture à droite (fenêtre). */
  onClose?: () => void;
  /** Actions à droite du titre. */
  children?: ReactNode;
}

/** En-tête commun : titre à gauche, action ou fermeture à droite. Les onglets ont un titre plus grand que les fenêtres. */
export function Header({ title, subtitle, onBack, onClose, children }: Props) {
  return (
    <View style={styles.header}>
      {onBack && <IconButton icon="arrow-left" label="Retour" onPress={onBack} />}
      <View style={styles.texts}>
        <Text style={onBack || onClose ? Type.heading : Type.title} numberOfLines={2} accessibilityRole="header">{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {children}
      {onClose && <IconButton icon="close" label="Fermer" onPress={onClose} />}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 12 },
  texts: { flex: 1, gap: 2 },
  subtitle: { color: Palette.textSecondary, fontSize: 15, lineHeight: 20 },
  iconButton: {
    width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center',
    backgroundColor: Palette.surfaceRaised,
  },
  pressed: { opacity: 0.6 },
});
