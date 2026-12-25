import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { FloatingAction } from '@/components/FloatingAction';
import { Header } from '@/components/Header';
import { ProgressBar } from '@/components/ProgressBar';
import Screen from '@/components/Screen';
import { Palette, Radius, TabBarSpace, Type } from '@/constants/theme';
import type { TripFormValues } from '@/features/trip/TripForm';
import TripForm from '@/features/trip/TripForm';
import TripResult from '@/features/trip/TripResult';
import type { SavedTrip } from '@/features/trip/tripTypes';
import { useWardrobe } from '@/hooks/useWardrobe';
import { generatePacking } from '@/services/packingGenerator';
import { formatDay, todayISO, tripStatus } from '@/services/tripDates';
import { getTripWeather, TripWeatherError } from '@/services/tripWeather';
import { loadTrips, saveTrips } from '@/storage/tripStorage';
import { TourTarget } from '@/features/tutorial/tour';
import type { ClothingItem } from '@/types';

/** Les voyages à venir d'abord, du plus proche au plus lointain ; les voyages terminés en bas. */
function byDeparture(a: SavedTrip, b: SavedTrip): number {
  const today = todayISO();
  const pastA = a.endDate < today;
  const pastB = b.endDate < today;
  if (pastA !== pastB) return pastA ? 1 : -1;
  return pastA ? b.startDate.localeCompare(a.startDate) : a.startDate.localeCompare(b.startDate);
}

export default function TripScreen() {
  const { items, reload } = useWardrobe();
  const [trips, setTrips] = useState<SavedTrip[]>([]);
  const [openId, setOpenId] = useState<string | null>(null); // valise affichée ; null = la liste
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      reload();
      loadTrips().then(setTrips);
    }, [reload]),
  );

  const persist = useCallback(async (next: SavedTrip[]) => {
    setTrips(next);
    await saveTrips(next);
  }, []);

  const createTrip = async (v: TripFormValues) => {
    setBusy(true);
    setError(null);
    try {
      const weather = await getTripWeather(v.place, v.startDate, v.endDate);
      const packing = generatePacking({ wardrobe: items, days: weather.days, occasions: v.occasions });
      const trip: SavedTrip = {
        id: String(Date.now()),
        place: v.place,
        startDate: v.startDate,
        endDate: v.endDate,
        occasions: v.occasions,
        weather,
        itemIds: packing.items.map((i) => i.id),
        dayOutfits: packing.dayOutfits,
        notes: packing.notes,
        packed: [],
        createdAt: Date.now(),
      };
      await persist([trip, ...trips]);
      setOpenId(trip.id);
      setCreating(false);
    } catch (e) {
      setError(e instanceof TripWeatherError ? e.message : 'Une erreur est survenue. Réessaie.');
    } finally {
      setBusy(false);
    }
  };

  const closeForm = () => { setCreating(false); setError(null); };

  const update = (id: string, patch: (t: SavedTrip) => SavedTrip) =>
    persist(trips.map((t) => (t.id === id ? patch(t) : t)));

  const trip = trips.find((t) => t.id === openId);

  return (
    <>
      {trip ? (
        <TripResult
          trip={trip}
          wardrobe={items}
          onBack={() => setOpenId(null)}
          onTogglePacked={(itemId) =>
            update(trip.id, (t) => ({
              ...t,
              packed: t.packed.includes(itemId) ? t.packed.filter((x) => x !== itemId) : [...t.packed, itemId],
            }))
          }
          onRegenerate={() => {
            // Même météo et mêmes occasions, avec plus de variété
            const packing = generatePacking({
              wardrobe: items, days: trip.weather.days, occasions: trip.occasions, variation: 2.5,
            });
            update(trip.id, (t) => ({
              ...t,
              itemIds: packing.items.map((i) => i.id),
              dayOutfits: packing.dayOutfits,
              notes: packing.notes,
              packed: [],
            }));
          }}
          onDelete={async () => {
            await persist(trips.filter((t) => t.id !== trip.id));
            setOpenId(null);
          }}
        />
      ) : (
        <Screen>
          <FlatList
            data={[...trips].sort(byDeparture)}
            keyExtractor={(t) => t.id}
            contentContainerStyle={styles.list}
            ListHeaderComponent={
              <View style={styles.header}>
                <Header title="Valise" subtitle="Ce qu’il faut emporter, selon la météo sur place" />
              </View>
            }
            ListEmptyComponent={
              <View style={styles.empty}>
                <Text style={styles.emptyText}>
                  Donne une destination et des dates. L’app choisit dans ton dressing des vêtements qui vont ensemble,
                  avec une tenue pour chaque jour.
                </Text>
                <TourTarget id="trip-new">
                  <Button label="Préparer une valise" icon="plus" onPress={() => setCreating(true)} />
                </TourTarget>
              </View>
            }
            renderItem={({ item }) => <TripCard trip={item} wardrobe={items} onPress={() => setOpenId(item.id)} />}
          />
          {trips.length > 0 && <FloatingAction label="Nouvelle valise" tourId="trip-new" onPress={() => setCreating(true)} />}
        </Screen>
      )}

      {/* À côté de l'écran : la fenêtre se referme sur la valise qui vient d'être créée */}
      <Modal visible={creating} animationType="slide" presentationStyle="pageSheet" onRequestClose={closeForm}>
        <TripForm busy={busy} error={error} wardrobeSize={items.length} onSubmit={createTrip} onCancel={closeForm} />
      </Modal>
    </>
  );
}

/** Une valise dans la liste : où, quand, et ce qu'il reste à y mettre. */
function TripCard({ trip, wardrobe, onPress }: { trip: SavedTrip; wardrobe: ClothingItem[]; onPress: () => void }) {
  const known = trip.itemIds.filter((id) => wardrobe.some((i) => i.id === id));
  const packed = known.filter((id) => trip.packed.includes(id)).length;
  const over = trip.endDate < todayISO();
  return (
    <Pressable style={({ pressed }) => [styles.card, pressed && styles.pressed]} onPress={onPress} accessibilityRole="button">
      <View style={styles.cardTop}>
        <Text style={styles.place} numberOfLines={1}>{trip.place.name}</Text>
        <Text style={[styles.status, over && styles.over]}>{tripStatus(trip.startDate, trip.endDate)}</Text>
      </View>
      <Text style={styles.dates}>Du {formatDay(trip.startDate)} au {formatDay(trip.endDate)}</Text>
      {!over && known.length > 0 && (
        <>
          <ProgressBar value={packed} total={known.length} />
          <Text style={styles.dates}>{packed === known.length ? 'Valise prête' : `${packed} sur ${known.length} dans la valise`}</Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: 20, gap: 12, paddingBottom: TabBarSpace + 60 },
  header: { marginHorizontal: -20 },
  empty: { gap: 20 },
  emptyText: { color: Palette.textSecondary, fontSize: 16, lineHeight: 23 },
  card: { gap: 8, padding: 18, borderRadius: Radius.card, backgroundColor: Palette.surface },
  over: { color: Palette.textSecondary },
  pressed: { opacity: 0.7 },
  cardTop: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  place: { ...Type.heading, flexShrink: 1 },
  status: { ...Type.number, fontSize: 16, color: Palette.accent },
  dates: { color: Palette.textSecondary, fontSize: 15, lineHeight: 20 },
});
