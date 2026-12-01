import {
  TIDE_COEFFICIENT_THRESHOLD,
  WAVE_HEIGHT_THRESHOLD,
  WIND_SPEED_THRESHOLD,
  WIND_GUST_THRESHOLD,
} from './config';
import type { WaveData, WindData, TideEvent } from './data-fetcher';
import { parisDate, addDays } from './dates';

export interface StormDay {
  date: string;
  dateFormatted: string;
  waveMax: number; // Mer totale (houle + mer du vent)
  windMax: number; // Vent moyen
  gustMax: number; // Rafales
  maxCoef: number | null; // null : coefficient inconnu (marées de secours)
}

// Nombre de jours surveillés (aujourd'hui + 2), comme l'ancien script alerte-tempete-capbreton
export const STORM_CHECK_DAYS = 3;

// Coefficient max par jour, tel que lu sur maree.info. Un jour sans coefficient
// (marées de secours) n'apparaît pas : son coefficient est inconnu.
function maxCoefByDay(tideEvents: TideEvent[]): Record<string, number> {
  const result: Record<string, number> = {};
  tideEvents.forEach((event) => {
    if (event.type !== 'high' || event.coefficient === undefined) return;
    if (!result[event.date] || event.coefficient > result[event.date]) {
      result[event.date] = event.coefficient;
    }
  });
  return result;
}

// Premier jour, à partir d'aujourd'hui (date de Paris), où les 3 critères sont réunis :
// - mer totale >= seuil (la houle seule sous-estime une mer de tempête) ;
// - vent moyen >= seuil, OU rafales >= seuil ;
// - coefficient >= seuil. S'il est inconnu (marées de secours), on alerte quand même
//   sur les deux autres critères : mieux vaut une fausse alerte qu'une alerte manquée.
// Retourne null si aucun jour n'est concerné : une seule alerte par vérification.
export function detectStorm(
  waveData: WaveData,
  windData: WindData,
  tideEvents: TideEvent[],
  days: number = STORM_CHECK_DAYS,
  today: string = parisDate()
): StormDay | null {
  const coefs = maxCoefByDay(tideEvents);

  for (let k = 0; k < days; k++) {
    const date = addDays(today, k);
    const wave = waveData[date];
    const wind = windData[date];
    if (!wave || !wind) continue;

    const seaMax = Math.max(wave.seaMax ?? 0, wave.max);
    const gustMax = wind.gustMax ?? 0;
    const maxCoef = coefs[date] ?? null;

    const waves = seaMax >= WAVE_HEIGHT_THRESHOLD;
    const windy = wind.max >= WIND_SPEED_THRESHOLD || gustMax >= WIND_GUST_THRESHOLD;
    const tide = maxCoef === null || maxCoef >= TIDE_COEFFICIENT_THRESHOLD;

    if (waves && windy && tide) {
      return {
        date,
        dateFormatted: wave.dateFormatted,
        waveMax: seaMax,
        windMax: wind.max,
        gustMax,
        maxCoef,
      };
    }
  }

  return null;
}
