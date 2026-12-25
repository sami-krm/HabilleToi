import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Header } from '@/components/Header';
import { OutfitBoard } from '@/components/OutfitBoard';
import Screen from '@/components/Screen';
import { Palette, Radius, Type } from '@/constants/theme';
import { useProfile } from '@/hooks/useProfile';
import { loadHistory, loadWardrobe } from '@/storage/wardrobeStorage';
import { generateOutfit, outfitSignature } from '@/services/outfitGenerator';
import { weatherVisual } from '@/services/weatherIcon';
import { getCurrentWeather, getWeatherAt } from '@/services/weatherService';
import type { Outfit, Weather } from '@/types';

interface PlanDay { date: string; weather: Weather; outfit: Outfit | null }

export default function WeeklyPlanModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [days, setDays] = useState<PlanDay[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { profile } = useProfile();
  useEffect(() => {
    if (!visible) return;
    let active = true;
    Promise.resolve().then(() => { setLoading(true); setError(''); }).then(() => Promise.all([loadWardrobe(), loadHistory()])).then(async ([wardrobe, history]) => {
      const generated: PlanDay[] = [];
      const used = new Set<string>();
      const today = await getCurrentWeather();
      const { latitude, longitude, city } = today;
      const next = latitude === undefined || longitude === undefined ? []
        : await Promise.all([1, 2, 3, 4, 5, 6].map((offset) => getWeatherAt(latitude, longitude, city, offset)));
      for (const weather of [today, ...next]) {
        const weekday = new Date(`${weather.date}T12:00:00`).getDay();
        const style = profile.style === 'formel' ? (weekday >= 1 && weekday <= 5 ? 'formel' : 'casual') : profile.style;
        const outfit = generateOutfit(wardrobe, weather, style, used, history);
        if (outfit) used.add(outfitSignature(outfit.items));
        generated.push({ date: weather.date ?? '', weather, outfit });
      }
      if (active) setDays(generated);
    }).catch((e) => { if (active) setError(e instanceof Error ? e.message : 'Prévisions indisponibles.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [visible, profile.style]);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <Screen>
        <Header title="Ta semaine" subtitle="Une tenue par jour, selon la météo" onClose={onClose} />
        {loading ? <ActivityIndicator color={Palette.accent} style={styles.spinner} /> : error ? <Text style={styles.error}>{error}</Text> : (
          <ScrollView contentContainerStyle={styles.list}>
            {days.map(({ date, weather, outfit }, index) => (
              <View key={date || index} style={styles.day}>
                <View style={styles.dayInfo}>
                  <Text style={styles.dayName}>{index === 0 ? 'Aujourd’hui' : new Date(`${date}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long' })}</Text>
                  {index > 0 && <Text style={styles.date}>{new Date(`${date}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</Text>}
                  <View style={styles.weather}>
                    <MaterialCommunityIcons name={weatherVisual(weather.weatherCode).name} size={20} color={Palette.textSecondary} />
                    <Text style={styles.temps}>{Math.round(weather.minTemperature ?? weather.temperature)}° à {Math.round(weather.maxTemperature ?? weather.temperature)}°</Text>
                  </View>
                  {weather.rainTime && <Text style={styles.rain}>Pluie vers {Number(weather.rainTime.slice(0, 2))} h</Text>}
                </View>
                {outfit
                  ? <OutfitBoard items={outfit.items} compact style={styles.board} />
                  : <View style={[styles.board, styles.none]}><Text style={styles.noneText}>Pas de tenue propre pour cette météo</Text></View>}
              </View>
            ))}
          </ScrollView>
        )}
      </Screen>
    </Modal>
  );
}

const styles = StyleSheet.create({
  spinner: { marginTop: 80 },
  error: { margin: 20, color: Palette.textSecondary, fontSize: 16, lineHeight: 22 },
  list: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 40, gap: 14 },
  day: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  dayInfo: { flex: 1, gap: 3 },
  dayName: { ...Type.section, textTransform: 'capitalize' },
  date: { color: Palette.textSecondary, fontSize: 15 },
  weather: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  temps: { color: Palette.text, fontSize: 15, fontWeight: '600' },
  rain: { color: Palette.rain, fontSize: 14, fontWeight: '700' },
  board: { width: 172, height: 150 },
  none: { backgroundColor: Palette.surface, borderRadius: Radius.tile, alignItems: 'center', justifyContent: 'center', padding: 16 },
  noneText: { color: Palette.textSecondary, fontSize: 14, lineHeight: 19, textAlign: 'center' },
});
