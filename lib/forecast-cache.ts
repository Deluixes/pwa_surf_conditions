import { TIMEZONE } from './config';
import type { DayScores, SessionScore } from './scoring';

// Réponse de /api/forecast
export interface ForecastResponse {
  scores: Record<string, DayScores>;
  bestTomorrow: SessionScore | null;
  tidesSource?: 'maree.info' | 'fallback';
  updatedAt: string;
}

// Dernière prévision reçue, gardée dans le navigateur pour l'affichage hors ligne
const STORAGE_KEY = 'surf-last-forecast';

export function saveForecast(storage: Storage, forecast: ForecastResponse): void {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(forecast));
  } catch {
    // Stockage plein ou bloqué (navigation privée) : on s'en passe
  }
}

export function loadForecast(storage: Storage): ForecastResponse | null {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const valid =
      typeof parsed === 'object' &&
      parsed !== null &&
      typeof parsed.scores === 'object' &&
      parsed.scores !== null &&
      typeof parsed.updatedAt === 'string';
    return valid ? (parsed as ForecastResponse) : null;
  } catch {
    return null;
  }
}

const updatedAtFormatter = new Intl.DateTimeFormat('fr-FR', {
  timeZone: TIMEZONE,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

// 'mardi 1 décembre à 14h05' (heure de Paris)
export function formatUpdatedAt(iso: string): string {
  const parts = Object.fromEntries(
    updatedAtFormatter.formatToParts(new Date(iso)).map((p) => [p.type, p.value])
  );
  return `${parts.weekday} ${parts.day} ${parts.month} à ${parts.hour}h${parts.minute}`;
}
