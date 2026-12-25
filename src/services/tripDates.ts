// Dates du séjour en texte « AAAA-MM-JJ » (heure locale), faciles à comparer et à stocker.
const pad = (n: number) => String(n).padStart(2, '0');

export const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const parseISO = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const todayISO = () => toISO(new Date());

export const addDaysISO = (s: string, n: number) => {
  const d = parseISO(s);
  d.setDate(d.getDate() + n);
  return toISO(d);
};

/** Nombre de jours entre a et b (b - a). */
export const diffDays = (a: string, b: string) =>
  Math.round((parseISO(b).getTime() - parseISO(a).getTime()) / 86_400_000);

/** « Ven. 1 janv. » : la majuscule au jour, jamais au mois. */
export const formatShort = (s: string) => {
  const day = parseISO(s).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
  return day.charAt(0).toUpperCase() + day.slice(1);
};

/** Où en est le séjour : compte à rebours avant le départ, puis « En cours » et « Terminé ». */
export function tripStatus(startDate: string, endDate: string, today = todayISO()): string {
  if (today > endDate) return 'Terminé';
  const days = diffDays(today, startDate);
  if (days <= 0) return 'En cours';
  return days === 1 ? 'Demain' : `Dans ${days} jours`;
}

export const formatDay = (s: string) =>
  parseISO(s).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });