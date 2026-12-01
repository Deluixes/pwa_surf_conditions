import { describe, it, expect } from 'vitest';
import { tideWindow, tideHeightAt, tideChartGeometry, parseHHhMM } from './tide-curve';
import type { DayTide } from '../day-details';

// Marées du mercredi 2 décembre (veille et lendemain compris)
const TIDES: DayTide[] = [
  { minutes: -235, height: 1.0, type: 'low' },
  { minutes: 100, height: 4.0, type: 'high', coefficient: 78 },
  { minutes: 470, height: 1.2, type: 'low' },
  { minutes: 835, height: 4.1, type: 'high', coefficient: 82 },
  { minutes: 1205, height: 1.1, type: 'low' },
  { minutes: 1580, height: 4.0, type: 'high', coefficient: 85 },
];

const SESSIONS = [
  { startMin: 505, endMin: 670, score: 8 },
  { startMin: 870, endMin: 1040, score: 6 },
];

function geometry(extra: Partial<Parameters<typeof tideChartGeometry>[0]> = {}) {
  return tideChartGeometry({
    tides: TIDES,
    sunriseMin: 505,
    sunsetMin: 1040,
    tidesReliable: true,
    sessions: SESSIONS,
    ...extra,
  });
}

describe('tideWindow', () => {
  it('cadre la fenêtre sur le jour, une heure de marge', () => {
    expect(tideWindow(505, 1040)).toEqual({ start: 420, end: 1140 });
  });

  it('reste bornée à la veille au soir et au lendemain matin, quelles que soient les entrées', () => {
    expect(tideWindow(-1e6, 1e6)).toEqual({ start: -180, end: 1620 });
  });

  it('prend 6 h - 22 h sans lever ni coucher connus', () => {
    expect(tideWindow()).toEqual({ start: 360, end: 1320 });
  });
});

describe('tideHeightAt', () => {
  it('passe par les basses et pleines mers', () => {
    expect(tideHeightAt(470, TIDES)).toEqual({ height: 1.2, extrapolated: false });
    expect(tideHeightAt(835, TIDES)?.height).toBe(4.1);
  });

  it('est à mi-hauteur à mi-chemin', () => {
    expect(tideHeightAt(652.5, TIDES)?.height).toBeCloseTo(2.65, 2);
  });

  it('prolonge en pointillés au-delà des marées connues', () => {
    const two: DayTide[] = [
      { minutes: 470, height: 1.2, type: 'low' },
      { minutes: 835, height: 4.1, type: 'high' },
    ];
    expect(tideHeightAt(400, two)?.extrapolated).toBe(true);
    expect(tideHeightAt(900, two)?.extrapolated).toBe(true);
    expect(tideHeightAt(600, two)?.extrapolated).toBe(false);
  });
});

describe('tideChartGeometry', () => {
  it('annote BM et PM avec le coefficient', () => {
    expect(geometry()!.marks.map((m) => m.label)).toEqual(['BM 07h50', 'PM 13h55 · coef 82']);
  });

  it('colore les créneaux selon le score', () => {
    expect(geometry()!.bands.map((b) => [b.color, b.label])).toEqual([
      ['#4ade80', '8'],
      ['#facc15', '6'],
    ]);
  });

  it('ombre la nuit', () => {
    expect(geometry()!.nights).toHaveLength(2);
  });

  it("n'ombre rien sans lever ni coucher connus", () => {
    expect(geometry({ sunriseMin: undefined, sunsetMin: undefined })!.nights).toEqual([]);
  });

  it('gradue toutes les 3 heures', () => {
    expect(geometry()!.ticks.map((t) => t.label)).toEqual(['9h', '12h', '15h', '18h']);
  });

  it("ne montre rien d'inventé sur des marées de secours", () => {
    const g = geometry({ tidesReliable: false })!;
    expect(g.marks).toEqual([]);
    expect(g.linePath).toBe('');
    expect(g.dashedPaths.length).toBeGreaterThan(0);
  });

  it('ne dessine rien sans marées', () => {
    expect(geometry({ tides: undefined })).toBeNull();
    expect(geometry({ tides: [TIDES[2]] })).toBeNull();
  });

  it('trace en plein les heures encadrées par deux marées connues', () => {
    const g = geometry()!;
    expect(g.linePath.startsWith('M')).toBe(true);
    expect(g.dashedPaths).toEqual([]);
  });
});

describe('tideChartGeometry, bords prolongés', () => {
  it('trace en pointillés avant la première et après la dernière marée connue, en plein entre les deux', () => {
    const g = geometry({
      tides: [
        { minutes: 470, height: 1.2, type: 'low' },
        { minutes: 835, height: 4.1, type: 'high', coefficient: 82 },
      ],
    })!;
    expect(g.dashedPaths).toHaveLength(2);
    expect(g.linePath).not.toBe('');
    // Le pointillé de gauche rejoint le tracé plein sans trou
    const lastDashed = g.dashedPaths[0].split(' L').at(-1);
    const firstSolid = g.linePath.slice(1).split(' L')[0];
    expect(lastDashed).toBe(firstSolid);
  });
});

describe('parseHHhMM', () => {
  it('lit les horaires des sessions', () => {
    expect(parseHHhMM('08h25')).toBe(505);
  });
});
