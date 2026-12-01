import {
  WAVE_MIN_VALID,
  WAVE_MAX_VALID,
  WAVE_IDEAL_MIN,
  WAVE_IDEAL_MAX,
  WAVE_OUT_OF_RANGE_MAX_SCORE,
  PERIOD_MIN,
  PERIOD_CURVE,
  WAVE_REF_PERIOD,
  HIGH_TIDE_SMALL_HEIGHT,
  HIGH_TIDE_SMALL_MIN_SWELL,
  HIGH_TIDE_BIG_HEIGHT,
  HIGH_TIDE_BIG_MIN_SWELL,
  HIGH_TIDE_MAX_PENALTY,
  HIGH_TIDE_MARGIN,
  OFFSHORE_MIN_DIRECTION,
  OFFSHORE_MAX_DIRECTION,
  ONSHORE_MIN_DIRECTION,
  ONSHORE_MAX_DIRECTION,
  DEFAULT_WEIGHTS,
  MIN_SESSION_DURATION,
  SESSION_TYPES,
} from './config';
import type { WaveData, WindData, WeatherData, SunTimes, TideEvent } from './data-fetcher';
import type { ScoringWeights, NotificationPrefs } from './preferences';
import type { DayTide } from './day-details';

// Types
export interface Session {
  start: Date;
  end: Date;
  type: string;
  date: string;
  startStr: string;
  endStr: string;
  tideHeight?: number; // Hauteur de la pleine mer (sessions marée haute)
}

export interface SessionScore {
  globalScore: number;
  waveAvg: number;
  waveComment: string;
  waveEnergy: number; // Puissance de la houle (kW/m)
  periodAvg: number;
  periodComment: string;
  windAvg: number;
  windComment: string;
  sunComment: string;
  sessionType: string;
  startStr: string;
  endStr: string;
  // Données d'affichage (absentes des prévisions gardées hors ligne avant la refonte)
  windDirection?: number; // D'où vient le vent (degrés, 0-359)
  windScore?: number; // Note du vent (0-10)
  weatherCondition?: WeatherCondition; // Météo dominante du créneau
  weatherHourly?: { hour: number; condition: WeatherCondition }[]; // Heure par heure
}

export interface DayScores {
  date: string;
  dateFormatted: string;
  sessions: SessionScore[];
  // Données d'affichage du jour (cf. attachDayDetails), absentes des anciennes prévisions
  tides?: DayTide[];
  maxCoef?: number | null; // null : inconnu (marées de secours)
  sunriseMin?: number; // Minutes depuis minuit, heure de Paris
  sunsetMin?: number;
  tidesReliable?: boolean;
}

export type WeatherCondition = 'sunny' | 'partly_cloudy' | 'cloudy' | 'rainy' | 'stormy';
export type WindSector = 'Offshore' | 'Onshore' | 'Nord' | 'Sud';

// Formater l'heure en "HHhMM"
function formatTime(date: Date): string {
  const hours = date.getHours().toString().padStart(2, '0');
  const minutes = date.getMinutes().toString().padStart(2, '0');
  return `${hours}h${minutes}`;
}

// Générer les sessions à partir des événements de marée
export function generateSessions(tideEvents: TideEvent[], sunTimes: SunTimes): Session[] {
  const sessions: Session[] = [];

  tideEvents.forEach((event, i) => {
    if (event.type === 'low') {
      const lowTime = event.time;

      // Trouver la prochaine marée haute
      let nextHigh: TideEvent | null = null;
      for (let j = i + 1; j < tideEvents.length; j++) {
        if (tideEvents[j].type === 'high') {
          nextHigh = tideEvents[j];
          break;
        }
      }

      if (nextHigh) {
        // Session montante : low -> low + 4h
        const montanteEnd = new Date(lowTime.getTime() + 4 * 60 * 60 * 1000);
        sessions.push({
          start: lowTime,
          end: montanteEnd,
          type: SESSION_TYPES.RISING,
          date: event.date,
          startStr: formatTime(lowTime),
          endStr: formatTime(montanteEnd),
        });

        // Session marée haute : low + 4h -> high + 2h
        const highEnd = new Date(nextHigh.time.getTime() + 2 * 60 * 60 * 1000);
        sessions.push({
          start: montanteEnd,
          end: highEnd,
          type: SESSION_TYPES.HIGH,
          date: event.date,
          startStr: formatTime(montanteEnd),
          endStr: formatTime(highEnd),
          tideHeight: nextHigh.height,
        });
      }
    } else if (event.type === 'high') {
      const highTime = event.time;

      // Trouver la prochaine marée basse
      let nextLow: TideEvent | null = null;
      for (let j = i + 1; j < tideEvents.length; j++) {
        if (tideEvents[j].type === 'low') {
          nextLow = tideEvents[j];
          break;
        }
      }

      if (nextLow) {
        // Session descendante : high + 2h -> next low
        const descendanteStart = new Date(highTime.getTime() + 2 * 60 * 60 * 1000);
        sessions.push({
          start: descendanteStart,
          end: nextLow.time,
          type: SESSION_TYPES.FALLING,
          date: event.date,
          startStr: formatTime(descendanteStart),
          endStr: formatTime(nextLow.time),
        });
      }
    }
  });

  // Filtrer par heures de jour
  return filterSessionsDaylight(sessions, sunTimes);
}

// Filtrer les sessions pour ne garder que celles en journée
function filterSessionsDaylight(sessions: Session[], sunTimes: SunTimes): Session[] {
  const filtered: Session[] = [];

  sessions.forEach((session) => {
    const dateStr = session.date;
    const sun = sunTimes[dateStr];

    if (!sun) return;

    const sunrise = sun.sunrise;
    const sunset = sun.sunset;

    // Ajuster aux heures de jour
    const start = session.start > sunrise ? session.start : sunrise;
    const end = session.end < sunset ? session.end : sunset;

    // Vérifier que la session est valide
    if (start >= sunset || end <= sunrise) return;

    const durationMinutes = (end.getTime() - start.getTime()) / (1000 * 60);
    if (durationMinutes < MIN_SESSION_DURATION) return;

    filtered.push({
      ...session,
      start,
      end,
      startStr: formatTime(start),
      endStr: formatTime(end),
    });
  });

  return filtered;
}

// Interpolation linéaire par morceaux entre des points [x, score] triés par x.
// En dehors des points, le score du point extrême s'applique.
function interpolate(x: number, points: [number, number][]): number {
  if (x <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [x1, y1] = points[i];
    if (x <= x1) {
      const [x0, y0] = points[i - 1];
      return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
    }
  }
  return points[points.length - 1][1];
}

// Moyenne d'angles en degrés (moyenne vectorielle), pondérée si des poids sont fournis.
// La moyenne arithmétique de 350° et 10° donnerait 180° (sud) au lieu de 0° (nord).
export function circularMean(angles: number[], weights?: number[]): number {
  if (angles.length === 0) return 0;
  const totalWeight = weights ? weights.reduce((a, b) => a + b, 0) : 0;
  const w = (i: number) => (weights && totalWeight > 0 ? weights[i] ?? 0 : 1);

  let sin = 0;
  let cos = 0;
  angles.forEach((a, i) => {
    const rad = (a * Math.PI) / 180;
    sin += w(i) * Math.sin(rad);
    cos += w(i) * Math.cos(rad);
  });
  const deg = ((Math.atan2(sin, cos) * 180) / Math.PI + 360) % 360;
  return (Math.round(deg * 100) / 100) % 360;
}

// Calculer le score des vagues : 3 à la limite basse, 10 sur la plage idéale,
// 5 à la limite haute ; 0 hors plage (éliminatoire, cf. calculateSessionScore)
export function calculateWaveScore(height: number): { score: number; comment: string } {
  if (height < WAVE_MIN_VALID) {
    return { score: 0, comment: 'Trop petit' };
  }
  if (height > WAVE_MAX_VALID) {
    return { score: 0, comment: 'Trop gros' };
  }

  let comment: string;
  if (height < 1.0) comment = 'Petites vagues';
  else if (height < 1.5) comment = 'Moyennes vagues';
  else if (height < 2.0) comment = 'Grosses vagues';
  else comment = 'Très grosses vagues';

  const score = interpolate(height, [
    [WAVE_MIN_VALID, 3],
    [WAVE_IDEAL_MIN, 10],
    [WAVE_IDEAL_MAX, 10],
    [WAVE_MAX_VALID, 5],
  ]);
  return { score, comment };
}

// Score du vent selon la vitesse (km/h), par secteur. Tous valent 10 jusqu'à 3 km/h
// (eau lisse) puis baissent progressivement : pas de marche d'escalier.
const WIND_CURVES: Record<'offshore' | 'onshore' | 'cross', [number, number][]> = {
  // Offshore : parfait jusqu'à 20 km/h, puis gêne pour ramer
  offshore: [[0, 10], [20, 10], [30, 6], [40, 3]],
  // Onshore : dégrade vite la surface de l'eau
  onshore: [[0, 10], [3, 10], [6, 8], [10, 5], [15, 3], [20, 0]],
  // Side-shore (nord ou sud) : entre les deux
  cross: [[0, 10], [3, 10], [10, 8], [15, 5], [20, 3], [25, 0]],
};

// Direction offshore de référence : milieu du secteur offshore (plein est)
const OFFSHORE_CENTER = (OFFSHORE_MIN_DIRECTION + OFFSHORE_MAX_DIRECTION) / 2;
// Demi-largeur du secteur offshore (et onshore) : 45°
const SECTOR_HALF_WIDTH = (OFFSHORE_MAX_DIRECTION - OFFSHORE_MIN_DIRECTION) / 2;

// Score du vent selon la vitesse et l'écart angulaire au plein offshore (0 à 180°) :
// courbe pure au cœur des secteurs (offshore jusqu'à 45°, side-shore à 90°,
// onshore à partir de 135°), mélange linéaire entre les deux : pas de saut aux frontières.
function blendedWindScore(speed: number, dir: number): number {
  const raw = Math.abs(dir - OFFSHORE_CENTER) % 360;
  const gap = raw > 180 ? 360 - raw : raw;
  const off = interpolate(speed, WIND_CURVES.offshore);
  const cross = interpolate(speed, WIND_CURVES.cross);
  const on = interpolate(speed, WIND_CURVES.onshore);
  const crossCenter = 2 * SECTOR_HALF_WIDTH; // 90°
  const onStart = 3 * SECTOR_HALF_WIDTH; // 135°

  if (gap <= SECTOR_HALF_WIDTH) return off;
  if (gap < crossCenter) {
    const t = (gap - SECTOR_HALF_WIDTH) / SECTOR_HALF_WIDTH;
    return off + t * (cross - off);
  }
  if (gap < onStart) {
    const t = (gap - crossCenter) / SECTOR_HALF_WIDTH;
    return cross + t * (on - cross);
  }
  return on;
}

// Secteur du vent (d'où il vient) : libellé seulement, le score passe progressivement
// d'un secteur à l'autre
export function windSector(direction: number): WindSector {
  const dir = ((direction % 360) + 360) % 360;
  if (dir >= OFFSHORE_MIN_DIRECTION && dir <= OFFSHORE_MAX_DIRECTION) return 'Offshore'; // Est
  if (dir >= ONSHORE_MIN_DIRECTION && dir <= ONSHORE_MAX_DIRECTION) return 'Onshore'; // Ouest
  // Reste : nord-ouest à nord-est (> 315° ou < 45°) ou sud-est à sud-ouest
  return dir > ONSHORE_MAX_DIRECTION || dir < OFFSHORE_MIN_DIRECTION ? 'Nord' : 'Sud';
}

// Calculer le score du vent
export function calculateWindScore(
  speed: number,
  direction: number
): { score: number; comment: string } {
  const dir = ((direction % 360) + 360) % 360;
  const score = blendedWindScore(speed, dir);
  const comment = speed < 5 ? 'Calme' : `${windSector(dir)} ${Math.round(speed)}km/h`;
  return { score, comment };
}

// Calculer le score météo
export function calculateSunScore(condition: string): { score: number; comment: string } {
  switch (condition) {
    case 'sunny':
      return { score: 10, comment: 'Gros soleil attendu' };
    case 'partly_cloudy':
      return { score: 8, comment: 'Éclaircies' };
    case 'cloudy':
      return { score: 6, comment: 'Temps couvert' };
    case 'rainy':
      return { score: 3, comment: 'Pluie prévue' };
    case 'stormy':
      return { score: 1, comment: 'Orage prévu' };
    default:
      return { score: 5, comment: 'Temps variable' };
  }
}

// Calculer le score du coefficient de marée
export function calculateCoefScore(coef: number): { score: number; comment: string } {
  if (coef < 70) {
    return { score: 10, comment: 'Petit coefficient' };
  }
  if (coef < 90) {
    return { score: 7, comment: 'Coefficient moyen' };
  }
  return { score: 5, comment: 'Gros coefficient' };
}

// Calculer le score de la période des vagues : 10 de 8 à 12 s, moins en dessous
// (houle courte, molle) comme au-dessus (houle longue, lourde) ; cf. PERIOD_CURVE
export function calculatePeriodScore(period: number): { score: number; comment: string } {
  if (period < PERIOD_MIN) {
    return { score: 0, comment: 'Période trop courte' };
  }

  let label: string;
  if (period < 8) label = 'Période courte';
  else if (period <= 12) label = 'Bonne période';
  else label = 'Longue période';

  return { score: interpolate(period, PERIOD_CURVE), comment: `${period}s - ${label}` };
}

// Puissance de la houle en eau profonde (kW par mètre de front de vague) : 0,49 × H² × T
export function swellPower(height: number, period: number): number {
  return 0.49 * height * height * period;
}

// Hauteur qui porterait la même énergie avec une période de WAVE_REF_PERIOD secondes :
// 1 m à 14 s « pèse » comme 1,18 m à 10 s, 1 m à 7 s comme 0,84 m
export function equivalentHeight(height: number, period: number): number {
  return period > 0 ? height * Math.sqrt(period / WAVE_REF_PERIOD) : height;
}

// Houle minimale pour que la session marée haute marche, selon la hauteur de la
// pleine mer : plus elle est haute, plus il faut de houle. Hauteur inconnue : seuil haut.
export function highTideMinSwell(tideHeight: number | undefined): number {
  if (tideHeight === undefined) return HIGH_TIDE_BIG_MIN_SWELL;
  return interpolate(tideHeight, [
    [HIGH_TIDE_SMALL_HEIGHT, HIGH_TIDE_SMALL_MIN_SWELL],
    [HIGH_TIDE_BIG_HEIGHT, HIGH_TIDE_BIG_MIN_SWELL],
  ]);
}

// Session marée haute : morte sous la houle minimale ; au-dessus, pénalité qui
// s'efface progressivement sur HIGH_TIDE_MARGIN mètres
function highTideEffect(swell: number, tideHeight: number | undefined): { dead: boolean; penalty: number } {
  const min = highTideMinSwell(tideHeight);
  if (swell < min) return { dead: true, penalty: 0 };
  const penalty = HIGH_TIDE_MAX_PENALTY * Math.max(0, 1 - (swell - min) / HIGH_TIDE_MARGIN);
  return { dead: false, penalty };
}

// Météo de la session : moyenne des notes horaires sur ses heures ; le commentaire
// est l'état dont la note est la plus proche de cette moyenne (le pire en cas d'égalité).
// Sans données horaires : météo du jour.
const SUN_CONDITIONS: WeatherCondition[] = ['sunny', 'partly_cloudy', 'cloudy', 'rainy', 'stormy'];

function asCondition(condition: string | undefined): WeatherCondition {
  return SUN_CONDITIONS.find((c) => c === condition) ?? 'cloudy';
}

function sessionSunScore(
  weather: WeatherData[string] | undefined,
  session: Session
): {
  score: number;
  comment: string;
  condition: WeatherCondition;
  hourly: { hour: number; condition: WeatherCondition }[];
} {
  const hourly = weather?.hourly;
  const startHour = session.start.getHours();
  const endHour = session.end.getHours();
  const hours: { hour: number; condition: WeatherCondition }[] = [];
  hourly?.times.forEach((time, i) => {
    const hour = new Date(time).getHours();
    if (hour >= startHour && hour <= endHour) {
      hours.push({ hour, condition: asCondition(hourly.conditions[i]) });
    }
  });
  if (hours.length === 0) {
    const condition = asCondition(weather?.condition);
    return { ...calculateSunScore(condition), condition, hourly: [] };
  }

  const scores = hours.map((h) => calculateSunScore(h.condition).score);
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  let best = SUN_CONDITIONS[0];
  for (const condition of SUN_CONDITIONS) {
    const diff = Math.abs(calculateSunScore(condition).score - avg);
    if (diff <= Math.abs(calculateSunScore(best).score - avg)) best = condition;
  }
  return { score: avg, comment: calculateSunScore(best).comment, condition: best, hourly: hours };
}

// Estimer le coefficient de marée depuis la hauteur
export function estimateTideCoefficient(height: number): number {
  const coef = Math.round(20 + (height - 2) * 28.5);
  return Math.max(20, Math.min(120, coef));
}

// Obtenir les données moyennes pour une session
function getSessionAverages(
  session: Session,
  waveData: WaveData,
  windData: WindData
): { waveAvg: number; periodAvg: number; windAvg: number; windDir: number } {
  const waves = waveData[session.date];
  const wind = windData[session.date];

  if (!waves || !wind) {
    return { waveAvg: 0, periodAvg: 0, windAvg: 0, windDir: 0 };
  }

  // Filtrer les données pour la période de la session
  const startHour = session.start.getHours();
  const endHour = session.end.getHours();

  let waveSum = 0,
    periodSum = 0,
    waveCount = 0;
  let windSum = 0,
    windCount = 0;
  const windDirs: number[] = [];
  const windSpeeds: number[] = [];

  waves.times.forEach((timeStr, idx) => {
    const hour = new Date(timeStr).getHours();
    if (hour >= startHour && hour <= endHour) {
      waveSum += waves.heights[idx] || 0;
      periodSum += waves.periods[idx] || 0;
      waveCount++;
    }
  });

  wind.times.forEach((timeStr, idx) => {
    const hour = new Date(timeStr).getHours();
    if (hour >= startHour && hour <= endHour) {
      windSum += wind.speeds[idx] || 0;
      windDirs.push(wind.directions[idx] || 0);
      windSpeeds.push(wind.speeds[idx] || 0);
      windCount++;
    }
  });

  return {
    waveAvg: waveCount > 0 ? Math.round((waveSum / waveCount) * 100) / 100 : waves.avg,
    periodAvg: waveCount > 0 ? Math.round((periodSum / waveCount) * 10) / 10 : waves.periodAvg,
    windAvg: windCount > 0 ? Math.round((windSum / windCount) * 10) / 10 : wind.avg,
    // Moyenne vectorielle pondérée par la vitesse : les heures calmes pèsent peu
    windDir: windCount > 0 ? Math.round(circularMean(windDirs, windSpeeds)) % 360 : wind.avgDirection,
  };
}

// Calculer le score global d'une session
export function calculateSessionScore(
  session: Session,
  waveData: WaveData,
  windData: WindData,
  weatherData: WeatherData,
  tideCoef: number = 70,
  weights: ScoringWeights = DEFAULT_WEIGHTS
): SessionScore {
  const { waveAvg, periodAvg, windAvg, windDir } = getSessionAverages(session, waveData, windData);
  const weather = weatherData[session.date];

  // Taille jugée sur l'énergie : hauteur équivalente à WAVE_REF_PERIOD secondes
  const waveResult = calculateWaveScore(equivalentHeight(waveAvg, periodAvg));
  const periodResult = calculatePeriodScore(periodAvg);
  const windResult = calculateWindScore(windAvg, windDir);
  const sunResult = sessionSunScore(weather, session);
  const coefResult = calculateCoefScore(tideCoef);

  // Normaliser les poids (au cas où ils ne font pas 100)
  const totalWeight = weights.waves + weights.period + weights.wind + weights.sun + weights.coef;
  const normalize = totalWeight > 0 ? 100 / totalWeight : 1;

  // Score pondéré avec poids normalisés (scores sont déjà sur 10)
  let globalScore =
    (waveResult.score * weights.waves * normalize +
    periodResult.score * weights.period * normalize +
    windResult.score * weights.wind * normalize +
    sunResult.score * weights.sun * normalize +
    coefResult.score * weights.coef * normalize) / 100;

  // Vagues hors plage (trop petites ou trop grosses) : éliminatoire,
  // quel que soit le reste des conditions
  let waveComment = waveResult.comment;
  if (waveResult.score === 0) {
    globalScore = Math.min(globalScore, WAVE_OUT_OF_RANGE_MAX_SCORE);
  }

  // Marée haute : la houle (hauteur réelle) doit dépasser un minimum qui dépend
  // de la hauteur de la pleine mer ; sinon la session est morte
  if (session.type === SESSION_TYPES.HIGH && waveResult.score > 0) {
    const { dead, penalty } = highTideEffect(waveAvg, session.tideHeight);
    if (dead) {
      globalScore = Math.min(globalScore, WAVE_OUT_OF_RANGE_MAX_SCORE);
      waveComment = 'Trop petit pour la marée haute';
    } else {
      globalScore -= penalty;
    }
  }

  // Borner le score
  globalScore = Math.max(0, Math.min(10, globalScore));
  globalScore = Math.round(globalScore * 10) / 10;

  return {
    globalScore,
    waveAvg,
    waveComment,
    waveEnergy: Math.round(swellPower(waveAvg, periodAvg) * 10) / 10,
    periodAvg,
    periodComment: periodResult.comment,
    windAvg,
    windComment: windResult.comment,
    sunComment: sunResult.comment,
    sessionType: session.type,
    startStr: session.startStr,
    endStr: session.endStr,
    windDirection: windDir,
    windScore: Math.round(windResult.score * 10) / 10,
    weatherCondition: sunResult.condition,
    weatherHourly: sunResult.hourly,
  };
}

// Calculer les scores de toutes les sessions
export function calculateAllSessionScores(
  sessions: Session[],
  waveData: WaveData,
  windData: WindData,
  weatherData: WeatherData,
  tideEvents: TideEvent[],
  weights: ScoringWeights = DEFAULT_WEIGHTS
): Record<string, DayScores> {
  const result: Record<string, DayScores> = {};

  // Estimer le coefficient moyen par jour
  const coefByDay: Record<string, number> = {};
  tideEvents.forEach((event) => {
    if (event.type === 'high') {
      const coef = event.coefficient ?? estimateTideCoefficient(event.height);
      if (!coefByDay[event.date] || coef > coefByDay[event.date]) {
        coefByDay[event.date] = coef;
      }
    }
  });

  sessions.forEach((session) => {
    const dateStr = session.date;
    const tideCoef = coefByDay[dateStr] || 70;

    const score = calculateSessionScore(session, waveData, windData, weatherData, tideCoef, weights);

    if (!result[dateStr]) {
      const waveDay = waveData[dateStr];
      result[dateStr] = {
        date: dateStr,
        dateFormatted: waveDay?.dateFormatted || dateStr,
        sessions: [],
      };
    }

    result[dateStr].sessions.push(score);
  });

  return result;
}

// Trouver la meilleure session d'un jour
export function getBestSession(sessions: SessionScore[]): SessionScore | null {
  if (sessions.length === 0) return null;
  return sessions.reduce((best, current) =>
    current.globalScore > best.globalScore ? current : best
  );
}

// Critères de l'utilisateur ; minScore n'est appliqué que s'il est fourni
// (seuil d'alerte des notifications, pas du bandeau d'accueil).
export type SessionCriteria = Pick<
  NotificationPrefs,
  'preferredSessions' | 'minWaveHeight' | 'maxWindSpeed'
> & { minScore?: number };

// Meilleure session parmi celles qui respectent les critères de l'utilisateur
export function getBestSessionFor(
  sessions: SessionScore[],
  criteria: SessionCriteria
): SessionScore | null {
  const eligible = sessions.filter(
    (s) =>
      criteria.preferredSessions.includes(s.sessionType) &&
      s.waveAvg >= criteria.minWaveHeight &&
      s.windAvg <= criteria.maxWindSpeed &&
      (criteria.minScore === undefined || s.globalScore >= criteria.minScore)
  );
  return getBestSession(eligible);
}