import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { OutfitBoard } from '@/components/OutfitBoard';
import { Palette, TabBarSpace, Type } from '@/constants/theme';
import { useHistory } from '@/hooks/useHistory';
import { useWardrobe } from '@/hooks/useWardrobe';
import { daysAgo, signatureOfIds } from '@/services/historyUtils';
import type { WornOutfit } from '@/types';

const REPEAT_WINDOW = 3; // une même tenue revenue en moins de 3 jours est signalée

function dayTitle(t: number): string {
  const d = daysAgo(t);
  if (d === 0) return 'Aujourd’hui';
  if (d === 1) return 'Hier';
  const s = new Date(t).toLocaleDateString('fr-FR', { weekday: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Les tenues portées, la plus récente en haut. */
export default function HistoryView() {
  const { items, reload: reloadItems } = useWardrobe();
  const { entries, reload, removeEntry, clearAll } = useHistory();

  useFocusEffect(
    useCallback(() => {
      reloadItems();
      reload();
    }, [reloadItems, reload]),
  );

  const lastWeekCount = entries.filter((e) => daysAgo(e.wornAt) <= 6).length;

  // Cette tenue a-t-elle déjà été portée en moins de REPEAT_WINDOW jours avant ?
  const isRepeat = (e: WornOutfit) => {
    const sig = signatureOfIds(e.itemIds);
    return entries.some(
      (o) =>
        o.id !== e.id &&
        o.wornAt < e.wornAt &&
        daysAgo(o.wornAt, e.wornAt) <= REPEAT_WINDOW &&
        signatureOfIds(o.itemIds) === sig,
    );
  };

  const confirmRemove = (id: string) =>
    Alert.alert('Retirer cette tenue de l’historique ?', undefined, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Retirer', style: 'destructive', onPress: () => removeEntry(id) },
    ]);

  const confirmClear = () =>
    Alert.alert('Effacer tout l’historique ?', 'Cette action est définitive.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Effacer', style: 'destructive', onPress: () => clearAll() },
    ]);

  return (
    <FlatList
      data={[...entries].sort((a, b) => b.wornAt - a.wornAt)}
      keyExtractor={(e) => e.id}
      contentContainerStyle={styles.list}
      ListHeaderComponent={
        entries.length > 0 ? (
          <Text style={styles.text}>
            {lastWeekCount} tenue{lastWeekCount > 1 ? 's' : ''} portée{lastWeekCount > 1 ? 's' : ''} ces 7 derniers jours
          </Text>
        ) : null
      }
      ListEmptyComponent={
        <View style={styles.empty}>
          <Text style={styles.text}>
            Quand tu touches « Je la porte », la tenue se range ici. L’app évite ensuite de te reproposer les mêmes
            vêtements plusieurs jours de suite.
          </Text>
          <Button label="Choisir la tenue du jour" kind="soft" onPress={() => router.navigate('/')} />
        </View>
      }
      ListFooterComponent={
        entries.length > 0 ? <Button label="Effacer l’historique" kind="danger" onPress={confirmClear} style={styles.clear} /> : null
      }
      renderItem={({ item: e }) => {
        const pieces = e.itemIds.flatMap((id) => items.find((i) => i.id === id) ?? []);
        const missing = e.itemIds.length - pieces.length;
        return (
          <View style={styles.day}>
            <View style={styles.info}>
              <Text style={styles.dayName}>{dayTitle(e.wornAt)}</Text>
              <Text style={styles.text}>{new Date(e.wornAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</Text>
              {missing > 0 && <Text style={styles.text}>{missing} pièce{missing > 1 ? 's supprimées' : ' supprimée'} depuis</Text>}
              {isRepeat(e) && <Text style={styles.repeat}>Déjà portée 3 jours plus tôt ou moins</Text>}
              <Pressable style={styles.remove} onPress={() => confirmRemove(e.id)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Retirer de l’historique">
                <MaterialCommunityIcons name="trash-can-outline" size={18} color={Palette.textSecondary} />
                <Text style={styles.text}>Retirer</Text>
              </Pressable>
            </View>
            {/* L'état propre ou sale d'aujourd'hui n'a pas de sens pour une tenue passée */}
            <OutfitBoard items={pieces.map((p) => ({ ...p, clean: true }))} compact style={styles.board} />
          </View>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: 20, paddingTop: 14, gap: 16, paddingBottom: TabBarSpace },
  text: { color: Palette.textSecondary, fontSize: 15, lineHeight: 21 },
  empty: { gap: 18, paddingTop: 8 },
  day: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  info: { flex: 1, gap: 4 },
  dayName: { ...Type.section },
  repeat: { color: Palette.warning, fontSize: 14, lineHeight: 19, fontWeight: '600' },
  remove: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4, alignSelf: 'flex-start' },
  board: { width: 172, height: 160 },
  clear: { marginTop: 8 },
});
