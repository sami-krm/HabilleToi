import type { Weather } from '@/types';

/**
 * Une phrase pour décider : les 12 prochaines heures (aujourd'hui) ou la journée choisie.
 * `offset` : degrés ajoutés pour les frileux ou ceux qui ont chaud, comme pour la tenue proposée.
 */
export function weatherAdvice(weather: Pick<Weather, 'temperature' | 'minTemperature' | 'maxTemperature' | 'hours'>, offset = 0): string {
  const ahead = (weather.hours ?? []).slice(0, 12);
  const temperatures = ahead.length
    ? ahead.map((hour) => hour.temperature)
    : [weather.minTemperature ?? weather.temperature, weather.maxTemperature ?? weather.temperature];
  const low = Math.min(...temperatures) + offset;
  const high = Math.max(...temperatures) + offset;
  const wet = ahead.find((hour) => hour.rainChance >= 50);

  if (wet) return wet === ahead[0] ? 'Il pleut : prends une veste imperméable.' : `Pluie vers ${Number(wet.time.slice(0, 2))} h : prends une veste imperméable.`;
  if (high <= 5) return 'Grand froid : manteau, écharpe et bonnet.';
  if (low < 12 && high >= 18) return 'Frais puis doux : superpose les couches.';
  if (low < 10) return 'Couvre-toi : prends une veste chaude.';
  if (low < 12) return 'Il fait frais : pull et veste.';
  if (high > 25) return 'Il va faire chaud : choisis léger.';
  if (high > 21) return 'Une tenue légère suffit.';
  return weather.temperature + offset < 18 ? 'Un pull suffit.' : 'Prévois une veste légère.';
}
