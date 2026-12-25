import { Image, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';

import { isAccessory, TYPE_LABELS } from '@/constants/clothing';
import { Palette, Radius } from '@/constants/theme';
import type { ClothingItem, ClothingType } from '@/types';

// Du vêtement le plus à l'extérieur au plus près du corps, puis de la taille aux pieds
const UPPER: ClothingType[] = ['veste_epaisse', 'veste', 'veste_legere', 'pull', 'chemise', 'tshirt'];
const LOWER: ClothingType[] = ['robe', 'pantalon', 'jupe', 'short', 'chaussures'];

interface Props {
  items: ClothingItem[];
  /** Miniature (listes) : marges réduites et sans ombre. */
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Une tenue posée à plat, rangée comme on la porte : hauts à gauche, bas et chaussures à droite, accessoires en petit. */
export function OutfitBoard({ items, compact, style }: Props) {
  const pick = (types: ClothingType[]) => types.flatMap((type) => items.filter((i) => i.type === type));
  const upper = pick(UPPER);
  const lower = pick(LOWER);
  const extras = items.filter((i) => isAccessory(i.type) && i.type !== 'chaussures');
  const gap = compact ? 4 : 10;
  // Trois hauts empilés : les accessoires passent sous les chaussures, sinon ils deviennent minuscules
  const extrasRight = lower.length > 0 && upper.length > lower.length;

  const photo = (item: ClothingItem, flex: number) => (
    <View key={item.id} style={[{ flex }, !compact && styles.shadow, !item.clean && styles.dirty]}>
      <Image source={{ uri: item.uri }} style={styles.photo} resizeMode="contain" />
    </View>
  );

  const extrasRow = extras.length > 0 && (
    <View style={[styles.extras, { gap, flex: upper.length ? 0.45 : 1 }]}>{extras.map((item) => photo(item, 1))}</View>
  );

  return (
    <View
      style={[styles.board, compact ? styles.boardCompact : styles.boardLarge, { gap }, style]}
      accessible
      accessibilityLabel={items.map((i) => `${TYPE_LABELS[i.type]} ${i.color}`).join(', ')}
    >
      {(upper.length > 0 || extras.length > 0) && (
        <View style={[styles.column, { gap }]}>
          {upper.map((item) => photo(item, 1))}
          {!extrasRight && extrasRow}
        </View>
      )}
      {lower.length > 0 && (
        <View style={[styles.column, { gap }]}>
          {lower.map((item) => photo(item, item.type === 'chaussures' ? 0.4 : 1))}
          {extrasRight && extrasRow}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  board: { flexDirection: 'row', backgroundColor: Palette.studio, overflow: 'hidden' },
  boardLarge: { borderRadius: Radius.card, padding: 16 },
  boardCompact: { borderRadius: Radius.tile, padding: 8 },
  column: { flex: 1 },
  extras: { flexDirection: 'row' },
  photo: { width: '100%', height: '100%' },
  dirty: { opacity: 0.45 },
  shadow: { shadowColor: Palette.black, shadowOpacity: 0.16, shadowRadius: 5, shadowOffset: { width: 0, height: 3 } },
});
