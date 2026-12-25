import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text } from 'react-native';

import { Palette, Radius } from '@/constants/theme';
import type { IconName } from '@/services/weatherIcon';

interface Props {
  label: string;
  active: boolean;
  onPress: () => void;
  count?: number;
  icon?: IconName;
}

/** Pastille de choix ou de filtre. */
export function Chip({ label, active, onPress, count, icon }: Props) {
  const color = active ? Palette.onInk : Palette.text;
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, active && styles.active]}
      accessibilityRole="button"
      accessibilityLabel={count === undefined ? label : `${label}, ${count}`}
      accessibilityState={{ selected: active }}
    >
      {icon && <MaterialCommunityIcons name={icon} size={17} color={color} />}
      <Text style={[styles.label, { color }]}>{label}</Text>
      {count !== undefined && <Text style={[styles.count, active && { color }]}>{count}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 13,
    borderRadius: Radius.pill, backgroundColor: Palette.surfaceRaised,
  },
  active: { backgroundColor: Palette.ink },
  label: { fontSize: 15, fontWeight: '600' },
  count: { fontSize: 13, fontWeight: '600', color: Palette.textSecondary, fontVariant: ['tabular-nums'] },
});
