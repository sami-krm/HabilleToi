import { BottomSheet } from '@/components/BottomSheet';
import { ListRow } from '@/components/ListRow';
import { weatherVisual } from '@/services/weatherIcon';
import type { Weather } from '@/types';

interface Props {
  visible: boolean;
  onClose: () => void;
  weather: Weather;
  unit: 'C' | 'F';
  advice: string;
}

/** Le détail de la météo du jour choisi, ouvert en touchant la température. */
export default function WeatherDetailsModal({ visible, onClose, weather, unit, advice }: Props) {
  const toUnit = (t: number) => Math.round(unit === 'F' ? t * 9 / 5 + 32 : t);
  const visual = weatherVisual(weather.weatherCode, weather.isDay ?? true);
  const low = weather.minTemperature ?? weather.temperature;
  const high = weather.maxTemperature ?? weather.temperature;
  const feels = weather.apparentTemperature ?? weather.temperature;

  return (
    <BottomSheet visible={visible} onClose={onClose} title={weather.city?.split(',')[0] ?? 'Ma position'} subtitle={`${visual.label}. ${advice}`}>
      <ListRow icon="thermometer" title="Températures" subtitle="Au plus bas et au plus haut"
        value={`${toUnit(low)}° / ${toUnit(high)}°`} />
      <ListRow icon="account-outline" title="Ressenti" subtitle="Avec le vent et l’humidité"
        value={`${toUnit(feels)}°`} />
      <ListRow icon="weather-pouring" title="Pluie"
        subtitle={weather.rainTime ? `Vers ${Number(weather.rainTime.slice(0, 2))} h` : 'Pas de pluie prévue'}
        value={`${String(weather.precipitation).replace('.', ',')} mm`} />
      <ListRow icon="weather-windy" title="Vent"
        subtitle={weather.windSpeed > 30 ? 'Fort, couvre-toi' : 'Calme'} value={`${Math.round(weather.windSpeed)} km/h`} />
    </BottomSheet>
  );
}
