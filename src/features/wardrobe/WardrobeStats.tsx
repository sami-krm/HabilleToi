import { useEffect, useState } from 'react';
import { Image, ScrollView, StyleSheet, View } from 'react-native';

import { BottomSheet } from '@/components/BottomSheet';
import { ListRow } from '@/components/ListRow';
import { COLOR_HEX, isJacket, TYPE_LABELS } from '@/constants/clothing';
import { Palette, Radius } from '@/constants/theme';
import { loadHistory } from '@/storage/wardrobeStorage';
import { allColors, type ClothingItem, type ColorName } from '@/types';

/** Ce que l'historique dit du dressing : pièces jamais portées, couleurs, coût par port. */
export function WardrobeStats({ visible, onClose, items }: { visible: boolean; onClose: () => void; items: ClothingItem[] }) {
  const [wears, setWears] = useState<Map<string, number> | null>(null);

  useEffect(() => {
    if (!visible) return;
    loadHistory().then((history) => {
      const count = new Map<string, number>();
      for (const id of history.flatMap((entry) => entry.itemIds)) count.set(id, (count.get(id) ?? 0) + 1);
      setWears(count);
    });
  }, [visible]);

  const never = items.filter((item) => !wears?.has(item.id));
  const colors = new Map<ColorName, number>();
  for (const color of items.flatMap(allColors)) colors.set(color, (colors.get(color) ?? 0) + 1);
  const dominant = [...colors].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([color]) => color);
  const costs = items.flatMap((item) => (item.price === undefined ? [] : [item.price / Math.max(1, wears?.get(item.id) ?? 0)]));
  const averageCost = costs.reduce((sum, cost) => sum + cost, 0) / costs.length;

  return (
    <BottomSheet
      visible={visible && wears !== null}
      onClose={onClose}
      title="Statistiques du dressing"
      subtitle={never.length === 0 ? 'Toutes tes pièces ont déjà servi' : never.length > 1 ? `${never.length} pièces jamais portées` : 'Une pièce jamais portée'}
    >
      {never.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip} contentContainerStyle={styles.stripContent}>
          {never.map((item) => (
            <View key={item.id} style={styles.tile} accessible accessibilityLabel={`${TYPE_LABELS[item.type]} ${allColors(item).join(' et ')}`}>
              <Image source={{ uri: item.uri }} style={styles.photo} resizeMode="contain" />
            </View>
          ))}
        </ScrollView>
      )}
      <ListRow
        icon="palette-outline"
        title="Couleurs dominantes"
        subtitle={dominant.join(', ')}
        value={<View style={styles.dots}>{dominant.map((color) => <View key={color} style={[styles.dot, { backgroundColor: COLOR_HEX[color] }]} />)}</View>}
      />
      {costs.length > 0 && (
        <ListRow icon="tag-outline" title="Coût moyen par port" value={averageCost.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })} />
      )}
      <ListRow
        icon="umbrella-outline"
        title="Veste imperméable"
        subtitle={items.some((item) => isJacket(item.type) && item.waterproof) ? 'Tu en as une' : 'Il t’en manque une'}
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  strip: { marginHorizontal: -22, marginBottom: 8 },
  stripContent: { paddingHorizontal: 22, gap: 8 },
  tile: { width: 76, height: 88, padding: 6, borderRadius: Radius.tile, backgroundColor: Palette.studio },
  photo: { flex: 1 },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 26, height: 26, borderRadius: 13, borderWidth: 1, borderColor: Palette.hairline },
});
