import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Palette, Radius, Type } from '@/constants/theme';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

/** Groupe de réglages : titre discret puis carte arrondie qui contient les lignes. */
export function SettingsGroup({ title, footer, children }: { title?: string; footer?: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      {title && <Text style={styles.groupTitle}>{title}</Text>}
      <View style={styles.card}>{children}</View>
      {footer && <Text style={styles.groupFooter}>{footer}</Text>}
    </View>
  );
}

interface RowProps {
  icon: IconName;
  title: string;
  subtitle?: string;
  value?: string;
  /** Élément à droite (interrupteur...) ou null pour rien ; sinon un chevron si la ligne ouvre une page. */
  right?: ReactNode;
  onPress?: () => void;
  danger?: boolean;
  last?: boolean;
}

/** Ligne de réglage : icône, libellé, valeur et chevron. */
export function SettingsRow({ icon, title, subtitle, value, right, onPress, danger, last }: RowProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      accessible={!!onPress} // sinon VoiceOver ne pourrait pas atteindre l'interrupteur posé à droite
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={[title, subtitle, value].filter(Boolean).join(', ')}
    >
      <MaterialCommunityIcons name={icon} size={24} color={danger ? Palette.danger : Palette.textSecondary} />
      <View style={[styles.main, !last && styles.separator]}>
        <View style={styles.texts}>
          <Text style={[styles.title, danger && styles.danger]} numberOfLines={1}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle} numberOfLines={2}>{subtitle}</Text> : null}
        </View>
        {value ? <Text style={styles.value} numberOfLines={1}>{value}</Text> : null}
        {right !== undefined ? right : onPress && !danger && <MaterialCommunityIcons name="chevron-right" size={22} color={Palette.textSecondary} />}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: { gap: 8 },
  groupTitle: { ...Type.section, marginLeft: 4 },
  groupFooter: { color: Palette.textSecondary, fontSize: 14, lineHeight: 19, marginHorizontal: 4 },
  card: { backgroundColor: Palette.surface, borderRadius: Radius.card, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingLeft: 16, gap: 14 },
  pressed: { backgroundColor: Palette.surfaceRaised },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 14, paddingRight: 14, minHeight: 56 },
  separator: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Palette.hairline },
  texts: { flex: 1, gap: 2 },
  title: { color: Palette.text, fontSize: 16, fontWeight: '500' },
  subtitle: { color: Palette.textSecondary, fontSize: 14, lineHeight: 19 },
  value: { color: Palette.textSecondary, fontSize: 15, maxWidth: 150 },
  danger: { color: Palette.danger, fontWeight: '600' },
});
