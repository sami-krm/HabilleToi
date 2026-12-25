import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AnimatedSegmented } from '@/components/AnimatedSegmented';
import { Palette, Type } from '@/constants/theme';
import { TourTarget } from '@/features/tutorial/tour';
import { weatherVisual } from '@/services/weatherIcon';
import type { Weather } from '@/types';

const DAYS = [
  { key: '0', label: 'Aujourd’hui' },
  { key: '1', label: 'Demain' },
  { key: '2', label: 'Après-demain' },
];

/** Hauteur de l'en-tête sous la barre d'état. */
export const HEADER_HEIGHT = 237;

/** Paysage selon la température (°C). */
function landscape(celsius: number) {
  if (celsius <= 0) return require('@/assets/images/home/gel.jpg');
  if (celsius <= 10) return require('@/assets/images/home/froid.jpg');
  if (celsius <= 20) return require('@/assets/images/home/doux.jpg');
  if (celsius <= 28) return require('@/assets/images/home/chaud.jpg');
  return require('@/assets/images/home/canicule.jpg');
}

interface Props {
  weather: Weather;
  /** Convertit une température en °C dans l'unité du profil, arrondie. */
  toUnit: (celsius: number) => number;
  advice: string;
  dayOffset: number;
  onDayChange: (dayOffset: number) => void;
  avatar?: string;
  onCity: () => void;
  onProfile: () => void;
  onDetails: () => void;
  /** Remonte en haut de l'écran quand le tuto montre un élément de l'en-tête. */
  onTour: () => void;
}

/** Haut de l'accueil : où, quand, quel temps, et le conseil qui en découle. */
export function WeatherHeader({ weather, toUnit, advice, dayOffset, onDayChange, avatar, onCity, onProfile, onDetails, onTour }: Props) {
  const { top } = useSafeAreaInsets();
  const visual = weatherVisual(weather.weatherCode, weather.isDay ?? true);
  const city = weather.city?.split(',')[0] ?? 'Ma position';
  const low = toUnit(weather.minTemperature ?? weather.temperature);
  const high = toUnit(weather.maxTemperature ?? weather.temperature);

  return (
    <View style={[styles.root, { paddingTop: top + 6 }]}>
      <Image source={landscape(weather.temperature)} style={styles.image} resizeMode="cover" />
      <View style={styles.veil} />

      <View style={styles.topRow}>
        <Pressable style={styles.city} onPress={onCity} hitSlop={8} accessibilityRole="button" accessibilityLabel={`${city}, changer de ville`}>
          <Text style={styles.cityName} numberOfLines={1}>{city}</Text>
          <MaterialCommunityIcons name="chevron-down" size={24} color={Palette.white} />
        </Pressable>
        <TourTarget id="home-profile" onActivate={onTour}>
          <Pressable style={styles.avatar} onPress={onProfile} hitSlop={6} accessibilityRole="button" accessibilityLabel="Mon profil">
            {avatar
              ? <Image source={{ uri: avatar }} style={styles.avatarImage} />
              : <MaterialCommunityIcons name="account" size={24} color={Palette.white} />}
          </Pressable>
        </TourTarget>
      </View>

      <AnimatedSegmented options={DAYS} value={String(dayOffset)} onChange={(key) => onDayChange(Number(key))} onImage />

      <TourTarget id="home-weather" onActivate={onTour}>
        <Pressable onPress={onDetails} accessibilityRole="button" accessibilityHint="Affiche la pluie, le vent et le ressenti">
          <View style={styles.now}>
            <Text style={styles.temperature}>{toUnit(weather.temperature)}°</Text>
            <View>
              <Text style={styles.condition}>{visual.label}</Text>
              <Text style={styles.range}>{low}° à {high}°</Text>
            </View>
          </View>
          <Text style={styles.advice}>{advice}</Text>
        </Pressable>
      </TourTarget>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingHorizontal: 20, paddingBottom: 18, gap: 12, backgroundColor: Palette.black, overflow: 'hidden' },
  image: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: undefined, height: undefined },
  // Voile : assombrit la gauche et le bas, là où se lit le texte
  veil: {
    ...StyleSheet.absoluteFill,
    experimental_backgroundImage: 'linear-gradient(75deg, rgba(14,10,36,0.62) 0%, rgba(14,10,36,0.42) 45%, rgba(14,10,36,0) 88%)',
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  city: { flexDirection: 'row', alignItems: 'center', gap: 2, flexShrink: 1, minHeight: 44 },
  cityName: { ...Type.heading, color: Palette.white, flexShrink: 1 },
  avatar: {
    width: 42, height: 42, borderRadius: 21, overflow: 'hidden',
    backgroundColor: Palette.overlay, alignItems: 'center', justifyContent: 'center',
  },
  avatarImage: { width: 42, height: 42 },
  temperature: { ...Type.number, color: Palette.white, fontSize: 64, lineHeight: 70, letterSpacing: -2 },
  now: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  condition: { color: Palette.white, fontSize: 18, lineHeight: 23, fontWeight: '700' },
  range: { color: Palette.white, fontSize: 16, lineHeight: 21, fontWeight: '500' },
  advice: { color: Palette.white, fontSize: 17, lineHeight: 23, fontWeight: '700', marginTop: 8 },
});
