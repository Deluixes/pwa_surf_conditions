import { DEFAULT_WEIGHTS, SESSION_TYPES } from './config';

// Types partagés client / serveur (sans 'use client' : utilisables par les routes API)
export interface ScoringWeights {
  waves: number;
  period: number;
  wind: number;
  sun: number;
  coef: number;
}

// Préférences qui pilotent le calcul et le choix de la session notifiée.
// Elles voyagent avec l'abonnement push et dans l'appel /api/forecast.
export interface NotificationPrefs {
  minScore: number;
  preferredSessions: string[];
  minWaveHeight: number;
  maxWindSpeed: number;
  weights: ScoringWeights;
}

export interface Preferences extends NotificationPrefs {
  notificationsEnabled: boolean;
}

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  minScore: 5,
  preferredSessions: Object.values(SESSION_TYPES),
  minWaveHeight: 0.4,
  maxWindSpeed: 30,
  weights: { ...DEFAULT_WEIGHTS },
};

export const DEFAULT_PREFERENCES: Preferences = {
  notificationsEnabled: true,
  ...DEFAULT_NOTIFICATION_PREFS,
};

// Bornes = celles des curseurs de la page Paramètres
function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// Assainit des préférences venues du client (localStorage, requête HTTP).
// Tout champ absent ou invalide reprend sa valeur par défaut.
export function sanitizePrefs(raw: unknown): NotificationPrefs {
  const d = DEFAULT_NOTIFICATION_PREFS;
  if (!isRecord(raw)) return { ...d, weights: { ...d.weights } };

  const validTypes: string[] = Object.values(SESSION_TYPES);
  const preferredSessions = Array.isArray(raw.preferredSessions)
    ? raw.preferredSessions.filter((t): t is string => typeof t === 'string' && validTypes.includes(t))
    : [...d.preferredSessions];

  const w = isRecord(raw.weights) ? raw.weights : {};
  const weights: ScoringWeights = {
    waves: clampNumber(w.waves, 0, 100, d.weights.waves),
    period: clampNumber(w.period, 0, 100, d.weights.period),
    wind: clampNumber(w.wind, 0, 100, d.weights.wind),
    sun: clampNumber(w.sun, 0, 100, d.weights.sun),
    coef: clampNumber(w.coef, 0, 100, d.weights.coef),
  };
  const total = weights.waves + weights.period + weights.wind + weights.sun + weights.coef;

  return {
    minScore: clampNumber(raw.minScore, 0, 10, d.minScore),
    preferredSessions,
    minWaveHeight: clampNumber(raw.minWaveHeight, 0, 2, d.minWaveHeight),
    maxWindSpeed: clampNumber(raw.maxWindSpeed, 10, 50, d.maxWindSpeed),
    weights: total > 0 ? weights : { ...d.weights },
  };
}

// Sous-ensemble envoyé au serveur
export function toNotificationPrefs(p: Preferences): NotificationPrefs {
  return {
    minScore: p.minScore,
    preferredSessions: p.preferredSessions,
    minWaveHeight: p.minWaveHeight,
    maxWindSpeed: p.maxWindSpeed,
    weights: p.weights,
  };
}
