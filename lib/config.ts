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
export const WAVE_MAX_VALID = 2.7;

// Plage idéale (score vagues = 10) et plafond du score global hors plage valide
export const WAVE_IDEAL_MIN = 1.0;
export const WAVE_IDEAL_MAX = 2.0;
export const WAVE_OUT_OF_RANGE_MAX_SCORE = 2;

// Période : 0 à PERIOD_MIN secondes, 10 à partir de PERIOD_FULL secondes
export const PERIOD_MIN = 4;
export const PERIOD_FULL = 12;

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