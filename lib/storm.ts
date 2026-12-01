import {
  TIDE_COEFFICIENT_THRESHOLD,
  WAVE_HEIGHT_THRESHOLD,
  WIND_SPEED_THRESHOLD,
} from './config';
import type { WaveData, WindData, TideEvent } from './data-fetcher';
import { estimateTideCoefficient } from './scoring';
import { parisDate, addDays } from './dates';

export interface StormDay {
  date: string;
  dateFormatted: string;
  waveMax: number;
  windMax: number;
  maxCoef: number;
}

// Nombre de jours surveillés (aujourd'hui + 2), comme l'ancien script alerte-tempete-capbreton
export const STORM_CHECK_DAYS = 3;

// Coefficient max par jour : le coefficient réel de maree.info, sinon une estimation
// à partir de la hauteur (marées de secours quand le relevé échoue)
function maxCoefByDay(tideEvents: TideEvent[]): Record<string, number> {
  const result: Record<string, number> = {};
  tideEvents.forEach((event) => {
    if (event.type !== 'high') return;
    const coef = event.coefficient ?? estimateTideCoefficient(event.height);
    if (!result[event.date] || coef > result[event.date]) {
      result[event.date] = coef;
    }
  });
  return result;
}

// Premier jour, à partir d'aujourd'hui (date de Paris), où les 3 seuils sont atteints
// en même temps (vagues, vent, coefficient).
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

    const maxCoef = coefs[date] ?? 0;

    if (
      wave.max >= WAVE_HEIGHT_THRESHOLD &&
      wind.max >= WIND_SPEED_THRESHOLD &&
      maxCoef >= TIDE_COEFFICIENT_THRESHOLD
    ) {
      return {
        date,
        dateFormatted: wave.dateFormatted,
        waveMax: wave.max,
        windMax: wind.max,
        maxCoef,
      };
    }
  }

  return null;
}
