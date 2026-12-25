import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Palette, Type } from '@/constants/theme';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

interface Props {
  icon: IconName;
  title: string;
  subtitle?: string;
  value?: ReactNode;
  onPress?: () => void;
}

/** Ligne de liste : icône, titre, sous-titre et valeur à droite (ou un chevron si la ligne s'ouvre). */
export function ListRow({ icon, title, subtitle, value, onPress }: Props) {
  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && onPress && styles.pressed]}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={[title, subtitle, typeof value === 'string' && value].filter(Boolean).join(', ')}
    >
      <MaterialCommunityIcons name={icon} size={26} color={onPress ? Palette.accent : Palette.textSecondary} />
      <View style={styles.texts}>
        <Text style={styles.title} numberOfLines={2}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle} numberOfLines={2}>{subtitle}</Text> : null}
      </View>
      {typeof value === 'string' ? <Text style={styles.value}>{value}</Text>
        : value ?? (onPress && <MaterialCommunityIcons name="chevron-right" size={22} color={Palette.textSecondary} />)}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 },
  pressed: { opacity: 0.6 },
  texts: { flex: 1, gap: 2 },
  title: { color: Palette.text, fontSize: 17, fontWeight: '600' },
  subtitle: { color: Palette.textSecondary, fontSize: 14, lineHeight: 19 },
  value: { ...Type.number, fontSize: 18 },
});
