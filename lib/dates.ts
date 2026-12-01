import { TIMEZONE, DAYS_FR, MONTHS_FR, MONTHS_SHORT_FR } from './config';

// Dates du calendrier sous forme 'AAAA-MM-JJ', toujours dans le fuseau de Capbreton.
// Le serveur Vercel tourne en UTC : new Date().toISOString() y donne la date d'UTC,
// fausse entre minuit et 1h (2h en été) à Paris.

const parisFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

// Date du jour à Paris
export function parisDate(now: Date = new Date()): string {
  return parisFormatter.format(now); // en-CA formate en AAAA-MM-JJ
}

// Ajoute n jours à une date 'AAAA-MM-JJ' (calcul en UTC : pas d'effet du changement d'heure)
export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// 'Mardi 1 décembre'
export function formatDateFr(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  return `${DAYS_FR[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS_FR[d.getUTCMonth()]}`;
}

// 'jeudi 3 déc.'
export function formatDateShortFr(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  return `${DAYS_FR[d.getUTCDay()].toLowerCase()} ${d.getUTCDate()} ${MONTHS_SHORT_FR[d.getUTCMonth()]}`;
}

// Écart en jours entre deux dates 'AAAA-MM-JJ'
function daysBetween(from: string, to: string): number {
  const ms = new Date(`${to}T00:00:00Z`).getTime() - new Date(`${from}T00:00:00Z`).getTime();
  return Math.round(ms / 86_400_000);
}

// Libellé d'un jour par rapport à aujourd'hui : « Aujourd'hui », « Demain », « J+2 »…
export function dayLabel(date: string, today: string): string {
  const n = daysBetween(today, date);
  if (n === 0) return "Aujourd'hui";
  if (n === 1) return 'Demain';
  return `J+${n}`;
}
