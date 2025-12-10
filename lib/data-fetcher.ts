import {
  LATITUDE,
  LONGITUDE,
  OPEN_METEO_MARINE_URL,
  OPEN_METEO_WEATHER_URL,
  MAREE_INFO_URL,
  DAYS_FR,
  MONTHS_FR,
} from './config';

// Types
export interface WaveData {
  [key: string]: {
    date: string;
    dateFormatted: string;
    heights: number[];
    periods: number[];
    times: string[];
    max: number;
    avg: number;
    periodAvg: number;
  };
}

export interface WindData {
  [key: string]: {
    date: string;
    speeds: number[];
    directions: number[];
    times: string[];
    max: number;
    avg: number;
    avgDirection: number;
  };
}

export interface WeatherData {
  [key: string]: {
    date: string;
    condition: string;
    weatherCode: number;
  };
}

export interface SunTimes {
  [key: string]: {
    sunrise: Date;
    sunset: Date;
  };
}

export interface TideEvent {
  time: Date;
  height: number;
  type: 'high' | 'low';
  date: string;
}

// Formater la date en français
function formatDateFr(date: Date): string {
  const dayName = DAYS_FR[date.getDay()];
  const dayNum = date.getDate();
  const month = MONTHS_FR[date.getMonth()];
  return `${dayName} ${dayNum} ${month}`;
}

// Récupérer les données de vagues
export async function getWaveData(days: number = 4): Promise<WaveData> {
  const url = `${OPEN_METEO_MARINE_URL}?latitude=${LATITUDE}&longitude=${LONGITUDE}&hourly=swell_wave_height,swell_wave_period&forecast_days=${days}&timezone=Europe/Paris`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Erreur API vagues: ${response.status}`);
  }

  const data = await response.json();
  const hourlyTimes: string[] = data.hourly?.time || [];
  const hourlyHeights: number[] = data.hourly?.swell_wave_height || [];
  const hourlyPeriods: number[] = data.hourly?.swell_wave_period || [];

  const result: WaveData = {};

  for (let dayOffset = 0; dayOffset < days; dayOffset++) {
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + dayOffset);
    const dateStr = targetDate.toISOString().split('T')[0];
    const dayKey = `day_${dayOffset}`;

    const dayHeights: number[] = [];
    const dayPeriods: number[] = [];
    const dayTimes: string[] = [];

    hourlyTimes.forEach((timeStr, idx) => {
      if (timeStr.startsWith(dateStr)) {
        dayHeights.push(hourlyHeights[idx] || 0);
        dayPeriods.push(hourlyPeriods[idx] || 0);
        dayTimes.push(timeStr);
      }
    });

    result[dayKey] = {
      date: dateStr,
      dateFormatted: formatDateFr(targetDate),
      heights: dayHeights,
      periods: dayPeriods,
      times: dayTimes,
      max: dayHeights.length > 0 ? Math.max(...dayHeights) : 0,
      avg: dayHeights.length > 0
        ? Math.round((dayHeights.reduce((a, b) => a + b, 0) / dayHeights.length) * 100) / 100
        : 0,
      periodAvg: dayPeriods.length > 0
        ? Math.round((dayPeriods.reduce((a, b) => a + b, 0) / dayPeriods.length) * 10) / 10
        : 0,
    };
  }

  return result;
}

// Récupérer les données de vent
export async function getWindData(days: number = 4): Promise<WindData> {
  const url = `${OPEN_METEO_WEATHER_URL}?latitude=${LATITUDE}&longitude=${LONGITUDE}&hourly=wind_speed_10m,wind_direction_10m&forecast_days=${days}&timezone=Europe/Paris`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Erreur API vent: ${response.status}`);
  }

  const data = await response.json();
  const hourlyTimes: string[] = data.hourly?.time || [];
  const hourlySpeeds: number[] = data.hourly?.wind_speed_10m || [];
  const hourlyDirections: number[] = data.hourly?.wind_direction_10m || [];

  const result: WindData = {};

  for (let dayOffset = 0; dayOffset < days; dayOffset++) {
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + dayOffset);
    const dateStr = targetDate.toISOString().split('T')[0];
    const dayKey = `day_${dayOffset}`;

    const daySpeeds: number[] = [];
    const dayDirections: number[] = [];
    const dayTimes: string[] = [];

    hourlyTimes.forEach((timeStr, idx) => {
      if (timeStr.startsWith(dateStr)) {
        daySpeeds.push(hourlySpeeds[idx] || 0);
        dayDirections.push(hourlyDirections[idx] || 0);
        dayTimes.push(timeStr);
      }
    });

    result[dayKey] = {
      date: dateStr,
      speeds: daySpeeds,
      directions: dayDirections,
      times: dayTimes,
      max: daySpeeds.length > 0 ? Math.max(...daySpeeds) : 0,
      avg: daySpeeds.length > 0
        ? Math.round((daySpeeds.reduce((a, b) => a + b, 0) / daySpeeds.length) * 10) / 10
        : 0,
      avgDirection: dayDirections.length > 0
        ? Math.round(dayDirections.reduce((a, b) => a + b, 0) / dayDirections.length)
        : 0,
    };
  }

  return result;
}

// Récupérer les conditions météo
export async function getWeatherData(days: number = 4): Promise<WeatherData> {
  const url = `${OPEN_METEO_WEATHER_URL}?latitude=${LATITUDE}&longitude=${LONGITUDE}&daily=weather_code&forecast_days=${days}&timezone=Europe/Paris`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Erreur API météo: ${response.status}`);
  }

  const data = await response.json();
  const dailyTimes: string[] = data.daily?.time || [];
  const dailyCodes: number[] = data.daily?.weather_code || [];

  const result: WeatherData = {};

  dailyTimes.forEach((dateStr, idx) => {
    const dayOffset = idx;
    const dayKey = `day_${dayOffset}`;
    const code = dailyCodes[idx] || 0;

    let condition = 'cloudy';
    if (code === 0) condition = 'sunny';
    else if (code >= 1 && code <= 3) condition = 'partly_cloudy';
    else if (code >= 4 && code <= 48) condition = 'cloudy';
    else if ((code >= 49 && code <= 67) || (code >= 80 && code <= 82)) condition = 'rainy';
    else if (code >= 95) condition = 'stormy';

    result[dayKey] = {
      date: dateStr,
      condition,
      weatherCode: code,
    };
  });

  return result;
}

// Récupérer lever/coucher du soleil
export async function getSunriseSunset(days: number = 4): Promise<SunTimes> {
  const url = `${OPEN_METEO_WEATHER_URL}?latitude=${LATITUDE}&longitude=${LONGITUDE}&daily=sunrise,sunset&forecast_days=${days}&timezone=Europe/Paris`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Erreur API soleil: ${response.status}`);
  }

  const data = await response.json();
  const dailyTimes: string[] = data.daily?.time || [];
  const sunrises: string[] = data.daily?.sunrise || [];
  const sunsets: string[] = data.daily?.sunset || [];

  const result: SunTimes = {};

  dailyTimes.forEach((dateStr, idx) => {
    result[dateStr] = {
      sunrise: new Date(sunrises[idx]),
      sunset: new Date(sunsets[idx]),
    };
  });

  return result;
}

// Récupérer les marées via scraping maree.info
export async function getTideData(days: number = 4): Promise<TideEvent[]> {
  try {
    const response = await fetch(MAREE_INFO_URL, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
    });

    if (!response.ok) {
      throw new Error(`Erreur scraping: ${response.status}`);
    }

    const html = await response.text();
    const events: TideEvent[] = [];
    const today = new Date();

    // Pattern pour trouver les blocs de marée par jour
    const dayPattern = /<td>(<b>)?(\d{2}h\d{2})(<\/b>)?<br>(<b>)?(\d{2}h\d{2})(<\/b>)?<br>(<b>)?(\d{2}h\d{2})(<\/b>)?<br>(<b>)?(\d{2}h\d{2})(<\/b>)?<\/td>\s*<td>(<b>)?(\d[,\.]\d{2}m)(<\/b>)?<br>(<b>)?(\d[,\.]\d{2}m)(<\/b>)?<br>(<b>)?(\d[,\.]\d{2}m)(<\/b>)?<br>(<b>)?(\d[,\.]\d{2}m)(<\/b>)?<\/td>/g;

    let match;
    let dayOffset = 0;

    while ((match = dayPattern.exec(html)) !== null && dayOffset < days) {
      const targetDate = new Date(today);
      targetDate.setDate(today.getDate() + dayOffset);
      const dateStr = targetDate.toISOString().split('T')[0];

      // Extraire les 4 marées du jour
      const times = [match[2], match[5], match[8], match[11]];
      const heightsRaw = [match[14], match[17], match[20], match[23]];

      let prevHour = -1;
      let currentDate = new Date(targetDate);

      times.forEach((timeStr, i) => {
        const hour = parseInt(timeStr.substring(0, 2));
        const minute = parseInt(timeStr.substring(3, 5));
        const height = parseFloat(heightsRaw[i].replace(',', '.').replace('m', ''));

        // Détecter passage au jour suivant
        if (hour < prevHour && prevHour >= 20) {
          currentDate = new Date(targetDate);
          currentDate.setDate(targetDate.getDate() + 1);
        }
        prevHour = hour;

        const eventTime = new Date(currentDate);
        eventTime.setHours(hour, minute, 0, 0);

        events.push({
          time: eventTime,
          height,
          type: height > 3.0 ? 'high' : 'low',
          date: currentDate.toISOString().split('T')[0],
        });
      });

      dayOffset++;
    }

    // Fallback si le scraping échoue
    if (events.length < 4) {
      return generateDefaultTides(days);
    }

    events.sort((a, b) => a.time.getTime() - b.time.getTime());
    return events;
  } catch (error) {
    console.error('Erreur scraping maree.info:', error);
    return generateDefaultTides(days);
  }
}

// Générer des marées par défaut (fallback)
function generateDefaultTides(days: number): TideEvent[] {
  const events: TideEvent[] = [];
  const today = new Date();

  for (let dayOffset = 0; dayOffset < days; dayOffset++) {
    const targetDate = new Date(today);
    targetDate.setDate(today.getDate() + dayOffset);
    const dateStr = targetDate.toISOString().split('T')[0];

    // Marées typiques
    const tides = [
      { hour: 5, minute: 0, height: 4.0, type: 'high' as const },
      { hour: 11, minute: 30, height: 1.2, type: 'low' as const },
      { hour: 17, minute: 30, height: 4.2, type: 'high' as const },
      { hour: 23, minute: 45, height: 1.0, type: 'low' as const },
    ];

    tides.forEach((tide) => {
      const eventTime = new Date(targetDate);
      eventTime.setHours(tide.hour, tide.minute, 0, 0);

      events.push({
        time: eventTime,
        height: tide.height,
        type: tide.type,
        date: dateStr,
      });
    });
  }

  return events;
}

// Récupérer toutes les données
export async function getAllForecastData(days: number = 4) {
  const [waveData, windData, weatherData, sunTimes, tideEvents] = await Promise.all([
    getWaveData(days),
    getWindData(days),
    getWeatherData(days),
    getSunriseSunset(days),
    getTideData(days),
  ]);

  return {
    waveData,
    windData,
    weatherData,
    sunTimes,
    tideEvents,
  };
}