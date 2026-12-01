import type { TideEvent, SunTimes } from './data-fetcher';
import type { DayScores } from './scoring';
import { addDays } from './dates';

// Données d'affichage d'un jour, ajoutées aux scores pour l'écran et l'image de notification.
// Les heures partent en minutes depuis minuit du jour (heure murale de Paris) : pas de
// fuseau à interpréter côté client (cf. convention horaire de data-fetcher).

export interface DayTide {
  minutes: number; // Peut être négatif (veille) ou dépasser 1440 (lendemain)
  height: number;
  type: 'high' | 'low';
  coefficient?: number;
}

// Minutes de l'heure murale depuis minuit du jour `date` : heures et minutes lues telles
// quelles, plus 1440 par jour calendaire d'écart. Pas de soustraction d'instants, qui
// perdrait ou gagnerait une heure les jours de changement d'heure si le processus
// tourne à l'heure de Paris (poste local ; Vercel est en UTC).
export function minutesOfDay(time: Date, date: string): number {
  const eventDay = Date.UTC(time.getFullYear(), time.getMonth(), time.getDate());
  const days = Math.round((eventDay - Date.parse(`${date}T00:00:00Z`)) / 86_400_000);
  return time.getHours() * 60 + time.getMinutes() + days * 1440;
}

function toDayTide(event: TideEvent, date: string): DayTide {
  return {
    minutes: minutesOfDay(event.time, date),
    height: event.height,
    type: event.type,
    ...(event.coefficient !== undefined ? { coefficient: event.coefficient } : {}),
  };
}

// Marées du jour, plus la dernière de la veille et la première du lendemain (bords de la courbe)
export function buildDayTides(tideEvents: TideEvent[], date: string): DayTide[] {
  const sorted = [...tideEvents].sort((a, b) => a.time.getTime() - b.time.getTime());
  const before = sorted.filter((e) => e.date === addDays(date, -1)).at(-1);
  const after = sorted.find((e) => e.date === addDays(date, 1));
  const picked = [
    ...(before ? [before] : []),
    ...sorted.filter((e) => e.date === date),
    ...(after ? [after] : []),
  ];
  return picked.map((e) => toDayTide(e, date));
}

// Plus fort coefficient lu pour les pleines mers du jour ; null s'il n'y en a aucun
export function maxCoefOf(tideEvents: TideEvent[], date: string): number | null {
  const coefs = tideEvents
    .filter((e) => e.date === date && e.type === 'high' && e.coefficient !== undefined)
    .map((e) => e.coefficient as number);
  return coefs.length > 0 ? Math.max(...coefs) : null;
}

// Ajoute à chaque jour ses marées, son coefficient, son lever et son coucher de soleil.
// Marées de secours : coefficient inconnu (null), la courbe sera dessinée en pointillés.
export function attachDayDetails(
  scores: Record<string, DayScores>,
  tideEvents: TideEvent[],
  sunTimes: SunTimes,
  tidesReliable: boolean
): Record<string, DayScores> {
  const result: Record<string, DayScores> = {};
  for (const [date, day] of Object.entries(scores)) {
    const sun = sunTimes[date];
    result[date] = {
      ...day,
      tides: buildDayTides(tideEvents, date),
      maxCoef: tidesReliable ? maxCoefOf(tideEvents, date) : null,
      tidesReliable,
      ...(sun
        ? { sunriseMin: minutesOfDay(sun.sunrise, date), sunsetMin: minutesOfDay(sun.sunset, date) }
        : {}),
    };
  }
  return result;
}
