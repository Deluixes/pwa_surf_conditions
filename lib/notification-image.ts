import type { DayTide } from './day-details';
import type { SessionScore, WeatherCondition } from './scoring';

// Image jointe aux notifications surf (Android) : toutes ses données passent dans
// l'URL, sans base ni secret. Android la télécharge à l'affichage de la notification.

export interface NotificationImageData {
  date: string; // AAAA-MM-JJ
  score: number;
  type: string; // Type de session (montante, marée haute, descendante)
  start: string; // « 08h25 »
  end: string;
  wave: number; // m
  period: number; // s
  wind: number; // km/h
  windDir: number; // d'où vient le vent (degrés)
  windScore: number;
  weather: WeatherCondition;
  coef: number | null;
  tides: DayTide[];
  sunriseMin?: number;
  sunsetMin?: number;
}

const IMAGE_PATH = '/api/notification-image';
const CONDITIONS: WeatherCondition[] = ['sunny', 'partly_cloudy', 'cloudy', 'rainy', 'stormy'];
const SESSION_TYPES = ['montante', 'marée haute', 'descendante'];

// Bornes plausibles : la route est publique, une valeur extrême ferait calculer une
// courbe démesurée ou afficherait un texte libre sur le domaine de production
const MAX_TIDES = 12;
const inRange = (n: number, min: number, max: number) => n >= min && n <= max;
const HHMM = /^([01]\d|2[0-3])h[0-5]\d$/;

function encodeTides(tides: DayTide[]): string {
  return tides
    .map((t) =>
      [t.minutes, t.height, t.type === 'high' ? 'H' : 'L', ...(t.coefficient !== undefined ? [t.coefficient] : [])].join(',')
    )
    .join(';');
}

function decodeTides(raw: string): DayTide[] | null {
  const parts = raw.split(';');
  if (parts.length > MAX_TIDES) return null;
  const tides: DayTide[] = [];
  for (const part of parts) {
    const [m, h, type, coef] = part.split(',');
    const minutes = num(m);
    const height = num(h);
    if (minutes === null || height === null || (type !== 'H' && type !== 'L')) return null;
    if (!inRange(minutes, -1440, 2880) || !inRange(height, -2, 10)) return null;
    const tide: DayTide = { minutes, height, type: type === 'H' ? 'high' : 'low' };
    if (coef !== undefined) {
      const c = num(coef);
      if (c === null || !inRange(c, 0, 130)) return null;
      tide.coefficient = c;
    }
    tides.push(tide);
  }
  return tides;
}

// Nombre fini, ou null (chaîne vide, absente ou non numérique)
function num(raw: string | null | undefined): number | null {
  if (raw === null || raw === undefined || raw.trim() === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

export function buildNotificationImageUrl(baseUrl: string, data: NotificationImageData): string {
  const params = new URLSearchParams({
    d: data.date,
    s: String(data.score),
    ty: data.type,
    a: data.start,
    b: data.end,
    h: String(data.wave),
    p: String(data.period),
    w: String(data.wind),
    wd: String(data.windDir),
    ws: String(data.windScore),
    c: data.weather,
    tr: encodeTides(data.tides),
  });
  if (data.coef !== null) params.set('k', String(data.coef));
  if (data.sunriseMin !== undefined) params.set('sr', String(data.sunriseMin));
  if (data.sunsetMin !== undefined) params.set('ss', String(data.sunsetMin));
  return `${baseUrl}${IMAGE_PATH}?${params.toString()}`;
}

// Données de l'image, ou null si un paramètre manque ou n'a pas le bon format
export function parseNotificationImageParams(params: URLSearchParams): NotificationImageData | null {
  const date = params.get('d');
  const type = params.get('ty');
  const start = params.get('a');
  const end = params.get('b');
  const weather = CONDITIONS.find((c) => c === params.get('c'));
  const numbers = ['s', 'h', 'p', 'w', 'wd', 'ws'].map((k) => num(params.get(k)));
  const tides = params.get('tr') ? decodeTides(params.get('tr') as string) : null;
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  if (!type || !SESSION_TYPES.includes(type) || !weather || !tides) return null;
  if (!start || !end || !HHMM.test(start) || !HHMM.test(end)) return null;
  if (numbers.some((n) => n === null)) return null;
  const [score, wave, period, wind, windDir, windScore] = numbers as number[];
  if (!inRange(score, 0, 10) || !inRange(windScore, 0, 10) || !inRange(windDir, -360, 720)) return null;
  if (!inRange(wave, 0, 20) || !inRange(period, 0, 30) || !inRange(wind, 0, 250)) return null;

  const coef = params.has('k') ? num(params.get('k')) : null;
  if (params.has('k') && (coef === null || !inRange(coef, 0, 130))) return null;
  const sr = num(params.get('sr'));
  const ss = num(params.get('ss'));
  if ((sr !== null && !inRange(sr, 0, 1440)) || (ss !== null && !inRange(ss, 0, 1440))) return null;
  if (sr !== null && ss !== null && sr >= ss) return null;

  return {
    date,
    score,
    type,
    start,
    end,
    wave,
    period,
    wind,
    windDir,
    windScore,
    weather,
    coef,
    tides,
    ...(sr !== null ? { sunriseMin: sr } : {}),
    ...(ss !== null ? { sunsetMin: ss } : {}),
  };
}

// Domaine public de production. Jamais VERCEL_URL : les adresses propres à chaque
// déploiement sont protégées par Vercel, Android recevrait un 401 sans rien dire.
// APP_URL sans schéma (« surf.exemple.fr ») : https:// ajouté, sinon l'URL de l'image
// serait invalide et Android l'abandonnerait sans rien dire. Autre schéma : ignoré.
export function notificationImageBaseUrl(env: Record<string, string | undefined>): string | null {
  const appUrl = env.APP_URL?.trim().replace(/\/+$/, '');
  if (appUrl) {
    if (/^https?:\/\//i.test(appUrl)) return appUrl;
    if (!appUrl.includes('://')) return `https://${appUrl}`;
  }
  if (env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return null;
}

// Données de l'image pour une session et son jour ; null s'il manque une donnée
// d'affichage (pas d'image plutôt qu'une image fausse) ou moins de deux marées
export function imageDataFor(
  session: SessionScore,
  day: { date: string; tides: DayTide[]; sunriseMin?: number; sunsetMin?: number; maxCoef: number | null }
): NotificationImageData | null {
  const { windDirection, windScore, weatherCondition } = session;
  if (windDirection == null || windScore == null || !weatherCondition || day.tides.length < 2) return null;
  return {
    date: day.date,
    score: session.globalScore,
    type: session.sessionType,
    start: session.startStr,
    end: session.endStr,
    wave: session.waveAvg,
    period: session.periodAvg,
    wind: session.windAvg,
    windDir: windDirection,
    windScore,
    weather: weatherCondition,
    coef: day.maxCoef,
    tides: day.tides,
    ...(day.sunriseMin !== undefined ? { sunriseMin: day.sunriseMin } : {}),
    ...(day.sunsetMin !== undefined ? { sunsetMin: day.sunsetMin } : {}),
  };
}

// URL de l'image d'une notification surf, ou undefined : marées de secours (aucune
// notification surf n'en part), pas de session, pas de domaine de production, ou
// donnée d'affichage manquante
export function notificationImageUrlFor(
  session: SessionScore | null,
  day: Parameters<typeof imageDataFor>[1],
  baseUrl: string | null,
  tidesReliable: boolean
): string | undefined {
  if (!tidesReliable || !session || !baseUrl) return undefined;
  const data = imageDataFor(session, day);
  return data ? buildNotificationImageUrl(baseUrl, data) : undefined;
}
