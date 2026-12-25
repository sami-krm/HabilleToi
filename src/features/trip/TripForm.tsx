import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Header } from '@/components/Header';
import Screen from '@/components/Screen';
import { STYLE_OPTIONS } from '@/constants/clothing';
import { Palette, Radius } from '@/constants/theme';
import { addDaysISO, todayISO } from '@/services/tripDates';
import { searchPlaces } from '@/services/tripWeather';
import type { Style } from '@/types';
import RangeCalendar from './RangeCalendar';
import type { Place } from './tripTypes';

const MAX_DAYS = 21;    // durée maximale d'un séjour
const MAX_OFFSET = 365; // départ au plus tard dans un an

export interface TripFormValues {
  place: Place;
  startDate: string;
  endDate: string;
  occasions: Style[];
}

interface Props {
  busy: boolean;
  error: string | null;
  wardrobeSize: number;
  onSubmit: (values: TripFormValues) => void;
  onCancel: () => void;
}

export default function TripForm({ busy, error, wardrobeSize, onSubmit, onCancel }: Props) {
  const [query, setQuery] = useState('');
  const [place, setPlace] = useState<Place | null>(null);
  const [results, setResults] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const [occasions, setOccasions] = useState<Style[]>(['casual']);

  // Dates : par défaut, départ dans 7 jours pour 5 jours sur place
  const today = todayISO();
  const [start, setStart] = useState<string | null>(() => addDaysISO(today, 7));
  const [end, setEnd] = useState<string | null>(() => addDaysISO(today, 11));

  // Recherche de ville avec un petit délai pour ne pas appeler l'API à chaque lettre
  useEffect(() => {
    if (place) return;
    const q = query.trim();
    if (q.length < 2) {
      const clearTimer = setTimeout(() => setResults([]), 0);
      return () => clearTimeout(clearTimer);
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const found = await searchPlaces(q);
        if (!cancelled) setResults(found);
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 400);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [query, place]);

  const choose = (p: Place) => {
    setPlace(p);
    setQuery(p.name);
    setResults([]);
    Keyboard.dismiss(); // sinon le clavier cache les dates et le bouton
  };

  const toggleOccasion = (s: Style) =>
    setOccasions((prev) => (prev.includes(s) ? (prev.length > 1 ? prev.filter((x) => x !== s) : prev) : [...prev, s]));

  const tooSmall = wardrobeSize < 3;
  const canSubmit = !!place && !!start && !!end && !busy && !tooSmall;

  return (
    <Screen>
      <Header title="Nouvelle valise" onClose={onCancel} />
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Text style={styles.label}>Destination</Text>
        <View style={styles.search}>
          <MaterialCommunityIcons name="map-marker-outline" size={22} color={Palette.textSecondary} />
          <TextInput
            style={styles.input}
            placeholder="Lisbonne, Annecy, Montréal…"
            placeholderTextColor={Palette.textSecondary}
            value={query}
            onChangeText={(t) => { setQuery(t); setPlace(null); }}
            autoCorrect={false}
            clearButtonMode="while-editing"
          />
          {searching && <ActivityIndicator size="small" color={Palette.accent} />}
          {place && <MaterialCommunityIcons name="check-circle" size={20} color={Palette.success} />}
        </View>
        {results.map((r) => (
          <Pressable key={`${r.latitude},${r.longitude}`} style={styles.result} onPress={() => choose(r)} accessibilityRole="button">
            <Text style={styles.resultName}>{r.name}</Text>
            <Text style={styles.resultSub}>{[r.region, r.country].filter(Boolean).join(', ')}</Text>
          </Pressable>
        ))}

        <Text style={styles.label}>Occasions</Text>
        <View style={styles.chips}>
          {STYLE_OPTIONS.map((o) => (
            <Chip key={o.key} label={o.label} active={occasions.includes(o.key)} onPress={() => toggleOccasion(o.key)} />
          ))}
        </View>

        <Text style={styles.label}>Dates</Text>
        <RangeCalendar
          start={start}
          end={end}
          onChange={(s, e) => { setStart(s); setEnd(e); }}
          minDate={today}
          maxDate={addDaysISO(today, MAX_OFFSET)}
          maxDays={MAX_DAYS}
        />
      </ScrollView>

      {/* À côté du bouton : on voit tout de suite pourquoi il est grisé */}
      <SafeAreaView edges={['bottom']} style={styles.footer}>
        {tooSmall && <Text style={styles.warn}>Il faut au moins 3 vêtements dans ton dressing pour composer une valise.</Text>}
        {error && <Text style={styles.warn}>{error}</Text>}
        <Button
          label={busy ? 'Préparation…' : 'Préparer ma valise'}
          busy={busy}
          disabled={!canSubmit}
          onPress={() => { if (place && start && end) onSubmit({ place, startDate: start, endDate: end, occasions }); }}
        />
      </SafeAreaView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 20, gap: 10, paddingBottom: 24 },
  label: { fontSize: 16, fontWeight: '700', marginTop: 12, color: Palette.text },
  search: {
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16,
    borderRadius: Radius.tile, backgroundColor: Palette.surfaceRaised,
  },
  input: { flex: 1, minHeight: 52, fontSize: 17, color: Palette.text },
  result: { borderRadius: Radius.tile, padding: 14, backgroundColor: Palette.surface },
  resultName: { fontSize: 16, fontWeight: '600', color: Palette.text },
  resultSub: { color: Palette.textSecondary, fontSize: 14, marginTop: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  warn: { color: Palette.warning, fontSize: 15, lineHeight: 21, textAlign: 'center' },
  footer: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 8, gap: 10 },
});
