import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { Button } from '@/components/Button';
import { OutfitBoard } from '@/components/OutfitBoard';
import { Palette, TabBarSpace } from '@/constants/theme';
import { useWardrobe } from '@/hooks/useWardrobe';
import { loadFavorites, saveFavorites } from '@/storage/wardrobeStorage';
import type { FavoriteOutfit } from '@/types';

const GAP = 14;

/** Les tenues gardées en favori, en grille de deux colonnes. */
export default function FavoritesView() {
  const [favorites, setFavorites] = useState<FavoriteOutfit[]>([]);
  const { items, reload } = useWardrobe();
  const cardWidth = (useWindowDimensions().width - 40 - GAP) / 2;

  // Recharge favoris et dressing à chaque retour sur l'onglet
  useFocusEffect(
    useCallback(() => {
      reload();
      loadFavorites().then(setFavorites);
    }, [reload]),
  );

  const removeFavorite = async (id: string) => {
    const next = favorites.filter((f) => f.id !== id);
    setFavorites(next);
    await saveFavorites(next);
  };

  const confirmRemove = (id: string) =>
    Alert.alert('Retirer cette tenue des favoris ?', undefined, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Retirer', style: 'destructive', onPress: () => removeFavorite(id) },
    ]);

  return (
    <FlatList
      // Les plus récentes en premier
      data={[...favorites].sort((a, b) => b.createdAt - a.createdAt)}
      keyExtractor={(f) => f.id}
      numColumns={2}
      columnWrapperStyle={styles.row}
      contentContainerStyle={styles.list}
      ListEmptyComponent={
        <View style={styles.empty}>
          <Text style={styles.emptyText}>Glisse une tenue vers la droite, ou touche son cœur : elle t’attendra ici.</Text>
          <Button label="Voir les tenues du jour" kind="soft" onPress={() => router.navigate('/')} />
        </View>
      }
      renderItem={({ item: fav }) => {
        // Vêtements encore présents dans le dressing (certains ont pu être supprimés)
        const pieces = fav.itemIds.flatMap((id) => items.find((i) => i.id === id) ?? []);
        const dirty = pieces.filter((p) => !p.clean).length;
        const missing = fav.itemIds.length - pieces.length;

        return (
          <View style={{ width: cardWidth }}>
            <OutfitBoard items={pieces} compact style={styles.board} />
            <View style={styles.foot}>
              <Text style={styles.caption}>
                {dirty > 0 ? `${dirty} pièce${dirty > 1 ? 's' : ''} à laver` : 'Prête à porter'}
                {missing > 0 ? `, ${missing} supprimée${missing > 1 ? 's' : ''}` : ''}
              </Text>
              <Pressable onPress={() => confirmRemove(fav.id)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Retirer des favoris">
                <MaterialCommunityIcons name="heart" size={22} color={Palette.accent} />
              </Pressable>
            </View>
          </View>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: TabBarSpace },
  row: { gap: GAP, marginBottom: 18 },
  board: { aspectRatio: 0.88 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, paddingRight: 4 },
  caption: { flex: 1, color: Palette.textSecondary, fontSize: 14, lineHeight: 19 },
  empty: { gap: 18, paddingTop: 8 },
  emptyText: { color: Palette.textSecondary, fontSize: 16, lineHeight: 23 },
});
