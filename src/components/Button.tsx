import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, type StyleProp, StyleSheet, Text, type ViewStyle } from 'react-native';

import { Palette, Radius } from '@/constants/theme';
import type { IconName } from '@/services/weatherIcon';

interface Props {
  label: string;
  onPress: () => void;
  icon?: IconName;
  /** primary : l'action principale ; sun : porter la tenue ; soft : action secondaire ; veil : la même sur fond violet ; danger : suppression. */
  kind?: keyof typeof KINDS;
  disabled?: boolean;
  busy?: boolean;
  style?: StyleProp<ViewStyle>;
}

const KINDS = {
  primary: { background: Palette.accentFill, color: Palette.onAccent },
  sun: { background: Palette.sunFill, color: Palette.onSun },
  soft: { background: Palette.surfaceRaised, color: Palette.text },
  veil: { background: Palette.overlay, color: Palette.white },
  danger: { background: 'transparent', color: Palette.danger },
} as const;

/** Bouton d'action de l'app. */
export function Button({ label, onPress, icon, kind = 'primary', disabled, busy, style }: Props) {
  const { background, color } = KINDS[kind];
  return (
    <Pressable
      style={({ pressed }) => [styles.button, { backgroundColor: background }, pressed && styles.pressed, disabled && styles.disabled, style]}
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
    >
      {busy ? <ActivityIndicator color={color} /> : icon && <MaterialCommunityIcons name={icon} size={20} color={color} />}
      <Text style={[styles.label, { color }]} numberOfLines={1} adjustsFontSizeToFit>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 52, borderRadius: Radius.pill, paddingHorizontal: 22, paddingVertical: 12,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  pressed: { opacity: 0.8, transform: [{ scale: 0.98 }] },
  disabled: { opacity: 0.4 },
  label: { fontSize: 16, fontWeight: '700', flexShrink: 1 },
});
