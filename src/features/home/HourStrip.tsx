import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Palette, Radius, Type } from '@/constants/theme';
import { weatherVisual } from '@/services/weatherIcon';
import type { HourWeather } from '@/types';

/** Prévisions heure par heure ; l'heure en cours est en orange. */
export function HourStrip({ hours, isToday, toUnit }: { hours: HourWeather[]; isToday: boolean; toUnit: (celsius: number) => number }) {
  const showRain = hours.some((hour) => hour.rainChance >= 30);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip} contentContainerStyle={styles.content}>
      {hours.map((hour, i) => {
        const visual = weatherVisual(hour.weatherCode, hour.isDay);
        const now = isToday && i === 0;
        const time = `${Number(hour.time.slice(0, 2))} h`;
        const rain = hour.rainChance >= 30 ? `${hour.rainChance} %` : '';
        return (
          <View
            key={`${hour.time}-${i}`}
            style={styles.hour}
            accessible
            accessibilityLabel={`${now ? 'Maintenant' : time}, ${visual.label}, ${toUnit(hour.temperature)}°${rain && `, pluie ${rain}`}`}
          >
            <Text style={[styles.time, now && styles.now]}>{now ? 'Maint.' : time}</Text>
            <MaterialCommunityIcons name={visual.name} size={24} color={now ? Palette.sun : Palette.textSecondary} />
            <Text style={styles.temperature}>{toUnit(hour.temperature)}°</Text>
            {showRain && <Text style={styles.rain}>{rain}</Text>}
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  strip: { backgroundColor: Palette.surface, borderRadius: Radius.card },
  content: { paddingHorizontal: 10, paddingVertical: 14 },
  hour: { width: 58, alignItems: 'center', gap: 6 },
  time: { color: Palette.textSecondary, fontSize: 14, fontWeight: '600' },
  now: { color: Palette.text, fontWeight: '700' },
  temperature: { ...Type.number, fontSize: 18 },
  rain: { color: Palette.rain, fontSize: 12, fontWeight: '700' },
});
