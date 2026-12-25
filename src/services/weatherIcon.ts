import type { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export interface WeatherVisual {
  name: IconName;
  label: string; // pour l'accessibilité
}

/** Icône correspondant au code météo Open-Meteo (WMO). */
export function weatherVisual(code: number | undefined, isDay = true): WeatherVisual {
  if (code === undefined) return { name: 'weather-partly-cloudy', label: 'Météo' };

  if (code <= 1) {
    return isDay
      ? { name: 'weather-sunny', label: 'Ensoleillé' }
      : { name: 'weather-night', label: 'Nuit dégagée' };
  }
  if (code === 2) {
    return isDay
      ? { name: 'weather-partly-cloudy', label: 'Éclaircies' }
      : { name: 'weather-night-partly-cloudy', label: 'Nuit nuageuse' };
  }
  if (code === 3) return { name: 'weather-cloudy', label: 'Nuageux' };
  if (code === 45 || code === 48) return { name: 'weather-fog', label: 'Brouillard' };
  if (code === 65 || code === 67 || code === 82) return { name: 'weather-pouring', label: 'Forte pluie' };
  if (code >= 51 && code <= 82 && !(code >= 71 && code <= 77)) {
    return { name: 'weather-rainy', label: 'Pluie' };
  }
  if (code === 86) return { name: 'weather-snowy-heavy', label: 'Forte neige' };
  if ((code >= 71 && code <= 77) || code === 85) return { name: 'weather-snowy', label: 'Neige' };
  if (code >= 95) return { name: 'weather-lightning-rainy', label: 'Orage' };
  return { name: 'weather-cloudy', label: 'Nuageux' };
}
// Équivalents SF Symbols des icônes météo, pour le widget iOS
const SF_SYMBOLS: Partial<Record<IconName, string>> = {
  'weather-sunny': 'sun.max.fill',
  'weather-night': 'moon.stars.fill',
  'weather-partly-cloudy': 'cloud.sun.fill',
  'weather-night-partly-cloudy': 'cloud.moon.fill',
  'weather-cloudy': 'cloud.fill',
  'weather-fog': 'cloud.fog.fill',
  'weather-pouring': 'cloud.heavyrain.fill',
  'weather-rainy': 'cloud.rain.fill',
  'weather-snowy-heavy': 'cloud.snow.fill',
  'weather-snowy': 'cloud.snow.fill',
  'weather-lightning-rainy': 'cloud.bolt.rain.fill',
};

export function weatherSymbol(code: number | undefined, isDay = true): string {
  return SF_SYMBOLS[weatherVisual(code, isDay).name] ?? 'cloud.sun.fill';
}
