// Configuration pour l'application surf Capbreton

// Localisation
export const LATITUDE = 43.6333;
export const LONGITUDE = -1.4333;
export const TIMEZONE = 'Europe/Paris';

// Seuils alertes tempête
export const TIDE_COEFFICIENT_THRESHOLD = 90;
export const WAVE_HEIGHT_THRESHOLD = 3.0;
export const WIND_SPEED_THRESHOLD = 30.0; // Vent moyen (km/h)
export const WIND_GUST_THRESHOLD = 60.0; // Rafales (km/h) : seuil atteint par l'un OU l'autre

// Plage de vagues valides pour le scoring
export const WAVE_MIN_VALID = 0.4;
export const WAVE_MAX_VALID = 3.0; // Hauteur équivalente à 10 s (cf. WAVE_REF_PERIOD)

// Plage idéale (score vagues = 10) et plafond du score global hors plage valide
export const WAVE_IDEAL_MIN = 1.0;
export const WAVE_IDEAL_MAX = 2.0;
export const WAVE_OUT_OF_RANGE_MAX_SCORE = 2;

// Période (s) -> score : 0 sous PERIOD_MIN, 10 de 8 à 12 s, puis décroît (houle lourde).
// Points [période, score] reliés en ligne droite ; au-delà du dernier, score constant.
export const PERIOD_MIN = 4;
export const PERIOD_CURVE: [number, number][] = [
  [PERIOD_MIN, 0],
  [8, 10],
  [12, 10],
  [16, 7],
  [20, 4],
];

// Énergie de la houle : la taille est jugée sur la hauteur qui porterait la même
// énergie (H² × T) avec cette période de référence (s)
export const WAVE_REF_PERIOD = 10;

// Session marée haute : houle minimale (m) selon la hauteur de la pleine mer (m).
// Petite pleine mer (morte-eau, coef ~45, ~3,2 m) -> 0,9 m ; grosse (vive-eau,
// coef ~95, ~4,3 m) -> 1,2 m ; progression linéaire entre les deux.
export const HIGH_TIDE_SMALL_HEIGHT = 3.2;
export const HIGH_TIDE_SMALL_MIN_SWELL = 0.9;
export const HIGH_TIDE_BIG_HEIGHT = 4.3;
export const HIGH_TIDE_BIG_MIN_SWELL = 1.2;
// Au-dessus du minimum : pénalité qui décroît de HIGH_TIDE_MAX_PENALTY points
// (juste au seuil) à 0 (seuil + HIGH_TIDE_MARGIN mètres)
export const HIGH_TIDE_MAX_PENALTY = 3;
export const HIGH_TIDE_MARGIN = 0.5;

// Direction vent offshore (Est)
export const OFFSHORE_MIN_DIRECTION = 45;
export const OFFSHORE_MAX_DIRECTION = 135;

// Direction vent onshore (Ouest)
export const ONSHORE_MIN_DIRECTION = 225;
export const ONSHORE_MAX_DIRECTION = 315;

// Pondération du score global (par défaut)
export const DEFAULT_WEIGHTS = {
  waves: 30,
  period: 30,
  wind: 30,
  sun: 5,
  coef: 5,
};

// Durée minimum d'une session (minutes)
export const MIN_SESSION_DURATION = 60;

// URLs des APIs
export const OPEN_METEO_MARINE_URL = 'https://marine-api.open-meteo.com/v1/marine';
export const OPEN_METEO_WEATHER_URL = 'https://api.open-meteo.com/v1/forecast';
// Port n° 143 = Capbreton (le n° 82 est Brest : décalage d'horaires de 20 à 40 min)
export const MAREE_INFO_URL = 'https://maree.info/143';

// Types de sessions
export const SESSION_TYPES = {
  RISING: 'montante',
  HIGH: 'marée haute',
  FALLING: 'descendante',
} as const;

// Jours de la semaine en français
export const DAYS_FR = [
  'Dimanche',
  'Lundi',
  'Mardi',
  'Mercredi',
  'Jeudi',
  'Vendredi',
  'Samedi',
];

// Mois en français
export const MONTHS_FR = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

// Mois abrégés (notifications)
export const MONTHS_SHORT_FR = [
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sept.',
  'oct.',
  'nov.',
  'déc.',
];
