import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useMemo } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Header } from '@/components/Header';
import { OutfitBoard } from '@/components/OutfitBoard';
import { ProgressBar } from '@/components/ProgressBar';
import Screen from '@/components/Screen';
import { COLOR_HEX, TYPE_LABELS, TYPE_PLURALS } from '@/constants/clothing';
import { Palette, Radius, TabBarSpace, Type } from '@/constants/theme';
import { PACK_ORDER } from '@/services/packingGenerator';
import { formatDay, formatShort, tripStatus } from '@/services/tripDates';
import type { IconName } from '@/services/weatherIcon';
import type { ClothingItem } from '@/types';
import { allColors } from '@/types';
import type { DayWeather, SavedTrip } from './tripTypes';

function weatherIcon(d: DayWeather): IconName {
  if (d.precipitation >= 1) return 'weather-rainy';
  if (d.tMax >= 24) return 'weather-sunny';
  if (d.tMax >= 14) return 'weather-partly-cloudy';
  return 'weather-cloudy';
}

interface Props {
  trip: SavedTrip;
  wardrobe: ClothingItem[];
  onBack: () => void;
  onTogglePacked: (id: string) => void;
  onRegenerate: () => void;
  onDelete: () => void;
}

/** Une valise : la météo du séjour, la liste à cocher, puis les tenues jour par jour. */
export default function TripResult({ trip, wardrobe, onBack, onTogglePacked, onRegenerate, onDelete }: Props) {
  const byId = useMemo(() => new Map(wardrobe.map((i) => [i.id, i])), [wardrobe]);
  const items = trip.itemIds.map((id) => byId.get(id)).filter((i): i is ClothingItem => !!i);
  const packedCount = items.filter((i) => trip.packed.includes(i.id)).length;

  const days = trip.weather.days;
  const lowest = Math.round(Math.min(...days.map((d) => d.tMin)));
  const highest = Math.round(Math.max(...days.map((d) => d.tMax)));
  const rainDays = days.filter((d) => d.precipitation >= 1).length;

  const confirmDelete = () =>
    Alert.alert('Supprimer cette valise ?', undefined, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: onDelete },
    ]);

  // Une autre sélection repart de zéro : on prévient si des pièces sont déjà cochées
  const regenerate = () => {
    if (packedCount === 0) return onRegenerate();
    Alert.alert('Changer la sélection ?', 'Les pièces déjà cochées seront décochées.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Changer', onPress: onRegenerate },
    ]);
  };

  return (
    <Screen>
      <Header
        title={trip.place.name}
        subtitle={`Du ${formatDay(trip.startDate)} au ${formatDay(trip.endDate)}, ${tripStatus(trip.startDate, trip.endDate).toLowerCase()}`}
        onBack={onBack}
      />
      <ScrollView contentContainerStyle={styles.body}>
        {/* Météo du séjour */}
        <View style={styles.weather}>
          <Text style={styles.range}>
            De {lowest}° à {highest}°, {rainDays === 0 ? 'pas de pluie prévue' : `pluie ${rainDays} jour${rainDays > 1 ? 's' : ''} sur ${days.length}`}
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dayStrip}>
            {days.map((d) => (
              <View key={d.date} style={styles.dayWeather}>
                <Text style={styles.small}>{formatDay(d.date)}</Text>
                <MaterialCommunityIcons name={weatherIcon(d)} size={24} color={Palette.textSecondary} />
                <Text style={styles.dayMax}>{Math.round(d.tMax)}°</Text>
                <Text style={styles.small}>{Math.round(d.tMin)}°</Text>
              </View>
            ))}
          </ScrollView>
          {trip.weather.estimated && (
            <Text style={styles.small}>Estimation d’après les mêmes jours l’an dernier : le départ est trop loin pour une vraie prévision.</Text>
          )}
        </View>

        {trip.notes.map((n) => <Text key={n} style={styles.note}>{n}</Text>)}

        {/* À cocher en faisant la valise */}
        <Text style={styles.section}>
          {items.length > 0 && packedCount === items.length ? 'Valise prête' : `${packedCount} sur ${items.length} dans la valise`}
        </Text>
        <ProgressBar value={packedCount} total={items.length} />

        {items.length === 0 && (
          <Text style={styles.empty}>Aucun vêtement n’a pu être choisi. Ajoute des pièces dans ton dressing, puis change la sélection.</Text>
        )}

        {PACK_ORDER.map((type) => {
          const group = items.filter((i) => i.type === type);
          if (group.length === 0) return null;
          return (
            <View key={type}>
              <Text style={styles.groupTitle}>{TYPE_PLURALS[type]}</Text>
              {group.map((item) => {
                const packed = trip.packed.includes(item.id);
                return (
                  <Pressable
                    key={item.id}
                    style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      onTogglePacked(item.id);
                    }}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: packed }}
                    accessibilityLabel={`${TYPE_LABELS[item.type]} ${allColors(item).join(' et ')}`}
                  >
                    <View style={[styles.photo, packed && styles.packed]}>
                      <Image source={{ uri: item.uri }} style={styles.image} resizeMode="contain" />
                    </View>
                    <View style={styles.rowInfo}>
                      <Text style={[styles.rowName, packed && styles.rowNamePacked]}>{TYPE_LABELS[item.type]}</Text>
                      <View style={styles.dots}>
                        {allColors(item).map((c) => <View key={c} style={[styles.dot, { backgroundColor: COLOR_HEX[c] }]} />)}
                        {!item.clean && <Text style={styles.dirty}>À laver avant de partir</Text>}
                      </View>
                    </View>
                    <MaterialCommunityIcons
                      name={packed ? 'check-circle' : 'circle-outline'}
                      size={32}
                      color={packed ? Palette.success : Palette.textSecondary}
                    />
                  </Pressable>
                );
              })}
            </View>
          );
        })}

        {/* Tenues jour par jour */}
        {trip.dayOutfits.length > 0 && <Text style={styles.section}>Jour par jour</Text>}
        {trip.dayOutfits.map((d, index) => {
          const w = days[index];
          return (
            <View key={d.date} style={styles.day}>
              <View style={styles.dayInfo}>
                <Text style={styles.dayName}>{formatShort(d.date)}</Text>
                {w && (
                  <View style={styles.dots}>
                    <MaterialCommunityIcons name={weatherIcon(w)} size={20} color={Palette.textSecondary} />
                    <Text style={styles.dayTemps}>{Math.round(w.tMin)}° à {Math.round(w.tMax)}°</Text>
                  </View>
                )}
              </View>
              <OutfitBoard items={d.itemIds.flatMap((id) => byId.get(id) ?? [])} compact style={styles.board} />
            </View>
          );
        })}

        <View style={styles.actions}>
          <Button label="Changer la sélection" icon="autorenew" kind="soft" onPress={regenerate} />
          <Button label="Supprimer cette valise" icon="trash-can-outline" kind="danger" onPress={confirmDelete} />
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 20, gap: 12, paddingBottom: TabBarSpace },
  weather: { padding: 16, gap: 12, borderRadius: Radius.card, backgroundColor: Palette.surface },
  range: { color: Palette.text, fontSize: 16, lineHeight: 22, fontWeight: '600' },
  dayStrip: { gap: 18 },
  dayWeather: { alignItems: 'center', gap: 4 },
  dayMax: { ...Type.number, fontSize: 17 },
  small: { color: Palette.textSecondary, fontSize: 14, lineHeight: 19 },
  note: {
    backgroundColor: Palette.warningSoft, color: Palette.warning, fontSize: 15, lineHeight: 21,
    borderRadius: Radius.tile, padding: 14, overflow: 'hidden',
  },
  section: { ...Type.section, marginTop: 14 },
  empty: { color: Palette.textSecondary, fontSize: 16, lineHeight: 22 },

  groupTitle: { color: Palette.textSecondary, fontSize: 15, fontWeight: '600', marginTop: 6, marginBottom: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 6 },
  pressed: { opacity: 0.6 },
  photo: { width: 64, height: 64, padding: 6, borderRadius: 16, backgroundColor: Palette.studio },
  image: { flex: 1 },
  packed: { opacity: 0.45 },
  rowInfo: { flex: 1, gap: 5 },
  rowName: { fontSize: 17, fontWeight: '600', color: Palette.text },
  rowNamePacked: { color: Palette.textSecondary, textDecorationLine: 'line-through' },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  dot: { width: 16, height: 16, borderRadius: 8, borderWidth: 1, borderColor: Palette.hairline },
  dirty: { color: Palette.warning, fontSize: 14, fontWeight: '600' },

  day: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  dayInfo: { flex: 1, gap: 4 },
  dayName: { color: Palette.text, fontSize: 16, fontWeight: '700' },
  dayTemps: { color: Palette.text, fontSize: 15 },
  board: { width: 172, height: 150 },
  actions: { marginTop: 16, gap: 4 },
});
