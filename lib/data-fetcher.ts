import {
  LATITUDE,
  LONGITUDE,
  TIMEZONE,
  OPEN_METEO_MARINE_URL,
  OPEN_METEO_WEATHER_URL,
  MAREE_INFO_URL,
} from './config';
import { circularMean } from './scoring';
import { parisDate, addDays, formatDateFr } from './dates';

// Toutes les données sont indexées par date 'AAAA-MM-JJ' du fuseau de Paris.
//
// Convention horaire : les heures d'Open-Meteo et de maree.info sont des heures
// « murales » de Paris sans fuseau ('2026-12-01T09:52'). Elles sont toutes lues avec
// new Date('…T09:52'), donc dans le fuseau du processus : comparables entre elles,
// et getHours() redonne l'heure murale, en UTC (Vercel) comme à Paris (poste local).

// Durée de cache des réponses externes (secondes)
const FORECAST_REVALIDATE = 60 * 60; // Open-Meteo : modèles mis à jour toutes les heures
const TIDES_REVALIDATE = 3 * 60 * 60; // maree.info : horaires stables, page qui glisse chaque jour

// Types
export interface WaveData {
  [date: string]: {
    date: string;
    dateFormatted: string;
    heights: number[];
    periods: number[];
    times: string[];
    max: number;
    avg: number;
    periodAvg: number;
    seaMax: number; // Hauteur max de la mer totale (houle + mer du vent)
  };
}

export interface WindData {
  [date: string]: {
    date: string;
    speeds: number[];
    directions: number[];
    times: string[];
    max: number;
    avg: number;
    avgDirection: number;
    gustMax: number; // Rafale max
  };
}

export interface WeatherData {
  [date: string]: {
    date: string;
    condition: string; // Météo de la journée (secours sans données horaires)
    weatherCode: number;
    hourly?: { times: string[]; conditions: string[] }; // Météo heure par heure
  };
}

export interface SunTimes {
  [date: string]: {
    sunrise: Date;
    sunset: Date;
  };
}

export interface TideEvent {
  time: Date;
  height: number;
  type: 'high' | 'low';
  date: string;
  coefficient?: number; // Coefficient lu sur maree.info (pleines mers seulement)
}

// Réponse JSON d'Open-Meteo (seuls les champs lus)
interface OpenMeteoJson {
  hourly?: Record<string, unknown[] | undefined>;
  daily?: Record<string, unknown[] | undefined>;
}

const round = (value: number, decimals: number) => {
  const f = 10 ** decimals;
  return Math.round(value * f) / f;
};
const mean = (values: number[]) =>
  values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : 0;
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const strings = (v: unknown[] | undefined): string[] =>
  (v ?? []).filter((x): x is string => typeof x === 'string');

// ---------------------------------------------------------------------------
// Lecture des réponses (fonctions pures)
// ---------------------------------------------------------------------------

// Houle horaire -> par date. Une heure sans valeur est ignorée, pas comptée à 0.
export function parseMarine(json: OpenMeteoJson): WaveData {
  const times = strings(json.hourly?.time);
  const heights = json.hourly?.swell_wave_height ?? [];
  const periods = json.hourly?.swell_wave_period ?? [];
  const seas = json.hourly?.wave_height ?? [];
  const result: WaveData = {};

  times.forEach((time, i) => {
    const date = time.slice(0, 10);
    const day = (result[date] ??= {
      date,
      dateFormatted: formatDateFr(date),
      heights: [],
      periods: [],
      times: [],
      max: 0,
      avg: 0,
      periodAvg: 0,
      seaMax: 0,
    });
    const sea = seas[i];
    if (isNum(sea) && sea > day.seaMax) day.seaMax = sea;

    const h = heights[i];
    const p = periods[i];
    if (!isNum(h) || !isNum(p)) return;
    day.times.push(time);
    day.heights.push(h);
    day.periods.push(p);
  });

  for (const day of Object.values(result)) {
    day.max = day.heights.length > 0 ? Math.max(...day.heights) : 0;
    day.avg = round(mean(day.heights), 2);
    day.periodAvg = round(mean(day.periods), 1);
  }
  return result;
}

function weatherCondition(code: number): string {
  if (code === 0) return 'sunny';
  if (code >= 1 && code <= 3) return 'partly_cloudy';
  if (code >= 4 && code <= 48) return 'cloudy';
  if ((code >= 49 && code <= 67) || (code >= 80 && code <= 82)) return 'rainy';
  if (code >= 95) return 'stormy';
  return 'cloudy';
}

// Vent horaire, météo et soleil journaliers -> par date (un seul appel Open-Meteo)
export function parseForecast(json: OpenMeteoJson): {
  windData: WindData;
  weatherData: WeatherData;
  sunTimes: SunTimes;
} {
  const windData: WindData = {};
  const times = strings(json.hourly?.time);
  const speeds = json.hourly?.wind_speed_10m ?? [];
  const directions = json.hourly?.wind_direction_10m ?? [];
  const gusts = json.hourly?.wind_gusts_10m ?? [];

  times.forEach((time, i) => {
    const date = time.slice(0, 10);
    const day = (windData[date] ??= {
      date,
      speeds: [],
      directions: [],
      times: [],
      max: 0,
      avg: 0,
      avgDirection: 0,
      gustMax: 0,
    });
    const g = gusts[i];
    if (isNum(g) && g > day.gustMax) day.gustMax = g;

    const s = speeds[i];
    const d = directions[i];
    if (!isNum(s) || !isNum(d)) return;
    day.times.push(time);
    day.speeds.push(s);
    day.directions.push(d);
  });

  for (const day of Object.values(windData)) {
    day.max = day.speeds.length > 0 ? Math.max(...day.speeds) : 0;
    day.avg = round(mean(day.speeds), 1);
    // Moyenne vectorielle pondérée par la vitesse (pas de moyenne arithmétique d'angles)
    day.avgDirection = Math.round(circularMean(day.directions, day.speeds)) % 360;
  }

  const weatherData: WeatherData = {};
  const sunTimes: SunTimes = {};
  const dailyTimes = strings(json.daily?.time);
  const codes = json.daily?.weather_code ?? [];
  const sunrises = json.daily?.sunrise ?? [];
  const sunsets = json.daily?.sunset ?? [];

  dailyTimes.forEach((date, i) => {
    const code = isNum(codes[i]) ? (codes[i] as number) : 0;
    weatherData[date] = { date, condition: weatherCondition(code), weatherCode: code };

    const sunrise = sunrises[i];
    const sunset = sunsets[i];
    if (typeof sunrise === 'string' && typeof sunset === 'string') {
      sunTimes[date] = { sunrise: new Date(sunrise), sunset: new Date(sunset) };
    }
  });

  // Météo heure par heure, rattachée à la journée (heures sans code ignorées)
  const hourlyCodes = json.hourly?.weather_code ?? [];
  times.forEach((time, i) => {
    const code = hourlyCodes[i];
    const day = weatherData[time.slice(0, 10)];
    if (!day || !isNum(code)) return;
    day.hourly ??= { times: [], conditions: [] };
    day.hourly.times.push(time);
    day.hourly.conditions.push(weatherCondition(code));
  });

  return { windData, weatherData, sunTimes };
}

// Tableau des marées de maree.info -> événements des `days` jours à partir de `today`.
// Une ligne <tr class="MJ ..."> par jour : en-tête (n° du jour), heures, hauteurs,
// coefficients. Les pleines mers sont en gras et portent le coefficient : c'est ce
// qui les distingue, pas leur hauteur (une pleine mer de morte-eau peut passer sous 3 m).
export function parseTides(html: string, today: string, days: number): TideEvent[] {
  // La page couvre une semaine : le n° du jour suffit à retrouver la date
  const dateByDayNum: Record<number, string> = {};
  for (let k = 0; k < days; k++) {
    const date = addDays(today, k);
    dateByDayNum[parseInt(date.slice(8), 10)] = date;
  }

  const rowPattern = /<tr class="MJ[^"]*"[^>]*>([\s\S]*?)<\/tr>/g;
  const parts = (cell: string) => cell.split('<br>');
  const text = (part: string) => part.replace(/<[^>]+>/g, '').trim();

  const events: TideEvent[] = [];
  let row;
  while ((row = rowPattern.exec(html)) !== null) {
    const dayNumMatch = row[1].match(/<th>[\s\S]*?<b>(\d{1,2})<\/b>[\s\S]*?<\/th>/);
    if (!dayNumMatch) continue; // Ligne d'en-tête
    const date = dateByDayNum[parseInt(dayNumMatch[1], 10)];
    if (!date) continue; // Jour hors de la période demandée

    const cells = Array.from(row[1].matchAll(/<td>([\s\S]*?)<\/td>/g), (m) => m[1]);
    if (cells.length < 2) continue;

    const timeParts = parts(cells[0]);
    const heightParts = parts(cells[1]);
    // Coefficient national (référence Brest) : il vaut aussi pour Capbreton
    const coefParts = cells[2] ? parts(cells[2]) : [];

    timeParts.forEach((timePart, i) => {
      const timeMatch = text(timePart).match(/^(\d{2})h(\d{2})$/);
      const heightMatch = text(heightParts[i] ?? '').match(/^(\d[,.]\d{2})m$/);
      if (!timeMatch || !heightMatch) return;

      const coefMatch = text(coefParts[i] ?? '').match(/^\d{2,3}$/);
      const isHigh = /<b>/.test(timePart) || coefMatch !== null;

      events.push({
        time: new Date(`${date}T${timeMatch[1]}:${timeMatch[2]}`),
        height: parseFloat(heightMatch[1].replace(',', '.')),
        type: isHigh ? 'high' : 'low',
        date,
        ...(coefMatch ? { coefficient: parseInt(coefMatch[0], 10) } : {}),
      });
    });
  }

  events.sort((a, b) => a.time.getTime() - b.time.getTime());
  return events;
}

// ---------------------------------------------------------------------------
// Appels externes (mis en cache par Next.js)
// ---------------------------------------------------------------------------

async function fetchJson(url: string, label: string): Promise<OpenMeteoJson> {
  const response = await fetch(url, { next: { revalidate: FORECAST_REVALIDATE } });
  if (!response.ok) {
    throw new Error(`Erreur API ${label}: ${response.status}`);
  }
  return response.json();
}

const commonParams = (days: number) =>
  `latitude=${LATITUDE}&longitude=${LONGITUDE}&forecast_days=${days}&timezone=${encodeURIComponent(TIMEZONE)}`;

export async function getWaveData(days: number = 4): Promise<WaveData> {
  const url = `${OPEN_METEO_MARINE_URL}?${commonParams(days)}&hourly=swell_wave_height,swell_wave_period,wave_height`;
  return parseMarine(await fetchJson(url, 'vagues'));
}

export async function getForecastData(days: number = 4) {
  const url =
    `${OPEN_METEO_WEATHER_URL}?${commonParams(days)}` +
    `&hourly=wind_speed_10m,wind_direction_10m,wind_gusts_10m,weather_code&daily=weather_code,sunrise,sunset`;
  return parseForecast(await fetchJson(url, 'météo'));
}

// Origine des marées : relevé réel, ou marées types quand maree.info est inexploitable
export type TideSource = 'maree.info' | 'fallback';

export async function getTideData(
  days: number = 4,
  today: string = parisDate()
): Promise<{ events: TideEvent[]; source: TideSource }> {
  try {
    const response = await fetch(MAREE_INFO_URL, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
      next: { revalidate: TIDES_REVALIDATE },
    });
    if (!response.ok) {
      throw new Error(`Erreur scraping: ${response.status}`);
    }

    const events = parseTides(await response.text(), today, days);
    // Relevé inexploitable (page modifiée, blocage…) : marées de secours
    if (events.length < 4) {
      console.error('[marées] Relevé maree.info inexploitable :', events.length, 'marée(s) lue(s)');
      return { events: generateDefaultTides(days, today), source: 'fallback' };
    }
    return { events, source: 'maree.info' };
  } catch (error) {
    console.error('Erreur scraping maree.info:', error);
    return { events: generateDefaultTides(days, today), source: 'fallback' };
  }
}

// Marées types (secours) : horaires fictifs, sans coefficient (inconnu)
function generateDefaultTides(days: number, today: string): TideEvent[] {
  const events: TideEvent[] = [];
  const tides = [
    { time: '05:00', height: 4.0, type: 'high' as const },
    { time: '11:30', height: 1.2, type: 'low' as const },
    { time: '17:30', height: 4.2, type: 'high' as const },
    { time: '23:45', height: 1.0, type: 'low' as const },
  ];

  for (let k = 0; k < days; k++) {
    const date = addDays(today, k);
    tides.forEach((tide) => {
      events.push({
        time: new Date(`${date}T${tide.time}`),
        height: tide.height,
        type: tide.type,
        date,
      });
    });
  }
  return events;
}

// Récupérer toutes les données
export async function getAllForecastData(days: number = 4) {
  const [waveData, { windData, weatherData, sunTimes }, tides] = await Promise.all([
    getWaveData(days),
    getForecastData(days),
    getTideData(days),
  ]);

  return {
    waveData,
    windData,
    weatherData,
    sunTimes,
    tideEvents: tides.events,
    tidesSource: tides.source,
  };
}
