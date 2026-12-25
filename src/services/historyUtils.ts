const DAY_MS = 86_400_000;

const startOfDay = (t: number) => {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

/** Nombre de jours calendaires entre t et now (0 = aujourd'hui, 1 = hier...). */
export function daysAgo(t: number, now: number = Date.now()): number {
  return Math.round((startOfDay(now) - startOfDay(t)) / DAY_MS);
}

/** Signature d'une tenue : mêmes vêtements = même signature, quel que soit l'ordre. */
export const signatureOfIds = (ids: string[]) => [...ids].sort().join('|');