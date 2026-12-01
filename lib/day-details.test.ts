import { describe, it, expect } from 'vitest';
import { minutesOfDay, buildDayTides, maxCoefOf, attachDayDetails } from './day-details';
import type { TideEvent, SunTimes } from './data-fetcher';
import type { DayScores } from './scoring';

// Heures « murales » sans fuseau, lues dans le fuseau du processus comme en production
function tide(date: string, hhmm: string, type: 'high' | 'low', height: number, coefficient?: number): TideEvent {
  return {
    time: new Date(`${date}T${hhmm}`),
    height,
    type,
    date,
    ...(coefficient !== undefined ? { coefficient } : {}),
  };
}

const EVENTS: TideEvent[] = [
  tide('2026-12-01', '20:05', 'low', 1.0),
  tide('2026-12-02', '01:40', 'high', 4.0, 78),
  tide('2026-12-02', '07:50', 'low', 1.2),
  tide('2026-12-02', '13:55', 'high', 4.1, 82),
  tide('2026-12-02', '20:05', 'low', 1.1),
  tide('2026-12-03', '02:20', 'high', 4.0, 85),
  tide('2026-12-03', '08:30', 'low', 1.2),
];

const SUN: SunTimes = {
  '2026-12-02': { sunrise: new Date('2026-12-02T08:25'), sunset: new Date('2026-12-02T17:20') },
};

function scores(): Record<string, DayScores> {
  return {
    '2026-12-02': { date: '2026-12-02', dateFormatted: 'Mercredi 2 décembre', sessions: [] },
    '2026-12-03': { date: '2026-12-03', dateFormatted: 'Jeudi 3 décembre', sessions: [] },
  };
}

describe('minutesOfDay', () => {
  it('compte les minutes depuis minuit, heure murale', () => {
    expect(minutesOfDay(new Date('2026-12-02T07:50'), '2026-12-02')).toBe(470);
    expect(minutesOfDay(new Date('2026-12-02T07:50'), '2026-12-01')).toBe(470 + 1440);
  });

  // Processus réglé à l'heure de Paris (poste local) : le jour du changement d'heure
  // compte 23 h ou 25 h, mais une heure murale reste une heure murale
  it("ne dépend pas du fuseau du processus les jours de changement d'heure", () => {
    const previousTz = process.env.TZ;
    process.env.TZ = 'Europe/Paris';
    try {
      expect(minutesOfDay(new Date('2026-03-29T09:52'), '2026-03-29')).toBe(592);
      expect(minutesOfDay(new Date('2026-10-25T09:52'), '2026-10-25')).toBe(592);
      expect(minutesOfDay(new Date('2026-03-29T09:52'), '2026-03-28')).toBe(592 + 1440);
      expect(minutesOfDay(new Date('2026-10-24T20:05'), '2026-10-25')).toBe(1205 - 1440);
    } finally {
      if (previousTz === undefined) delete process.env.TZ;
      else process.env.TZ = previousTz;
    }
  });
});

describe('buildDayTides', () => {
  it('ajoute la dernière marée de la veille et la première du lendemain', () => {
    expect(buildDayTides(EVENTS, '2026-12-02').map((t) => t.minutes)).toEqual([
      -235, 100, 470, 835, 1205, 1580,
    ]);
  });

  it('garde hauteur, type et coefficient', () => {
    const pm = buildDayTides(EVENTS, '2026-12-02').find((t) => t.minutes === 835);
    expect(pm).toEqual({ minutes: 835, height: 4.1, type: 'high', coefficient: 82 });
  });
});

describe('maxCoefOf', () => {
  it('prend le plus fort coefficient du jour', () => {
    expect(maxCoefOf(EVENTS, '2026-12-02')).toBe(82);
  });

  it('vaut null sans pleine mer chiffrée', () => {
    const sansCoef = EVENTS.map((e) => ({ ...e, coefficient: undefined }));
    expect(maxCoefOf(sansCoef, '2026-12-02')).toBeNull();
  });
});

describe('attachDayDetails', () => {
  it('masque le coefficient sur des marées de secours', () => {
    const day = attachDayDetails(scores(), EVENTS, SUN, false)['2026-12-02'];
    expect(day.maxCoef).toBeNull();
    expect(day.tidesReliable).toBe(false);
  });

  it('donne lever et coucher en minutes', () => {
    const r = attachDayDetails(scores(), EVENTS, SUN, true);
    expect(r['2026-12-02'].sunriseMin).toBe(505);
    expect(r['2026-12-02'].sunsetMin).toBe(1040);
    expect(r['2026-12-02'].maxCoef).toBe(82);
    expect(r['2026-12-03'].sunriseMin).toBeUndefined();
    expect(r['2026-12-03'].sunsetMin).toBeUndefined();
  });
});
