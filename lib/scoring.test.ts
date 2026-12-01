import { describe, it, expect } from 'vitest';
import {
  calculateWaveScore,
  calculatePeriodScore,
  calculateWindScore,
  calculateSessionScore,
  calculateAllSessionScores,
  circularMean,
  generateSessions,
  type Session,
} from './scoring';
import type { WaveData, WindData, WeatherData, SunTimes, TideEvent } from './data-fetcher';
import { DEFAULT_WEIGHTS } from './config';

// Date locale du jour (AAAA-MM-JJ), comme les heures « murales » d'Open-Meteo
function localToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Date locale décalée de n jours
function localDay(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Jeu de données horaire constant sur la journée, indexé par date
function dayData(opts: {
  height: number;
  period: number;
  windSpeed: number;
  windDirs: number | number[];
  condition?: string;
  date?: string;
}) {
  const date = opts.date ?? localToday();
  const times = Array.from({ length: 24 }, (_, i) => `${date}T${String(i).padStart(2, '0')}:00`);
  const dirs = times.map((_, i) =>
    Array.isArray(opts.windDirs) ? opts.windDirs[i % opts.windDirs.length] : opts.windDirs
  );
  const waveData: WaveData = {
    [date]: {
      date,
      dateFormatted: 'x',
      heights: times.map(() => opts.height),
      periods: times.map(() => opts.period),
      times,
      max: opts.height,
      avg: opts.height,
      periodAvg: opts.period,
      seaMax: opts.height,
    },
  };
  const windData: WindData = {
    [date]: {
      date,
      speeds: times.map(() => opts.windSpeed),
      directions: dirs,
      times,
      max: opts.windSpeed,
      avg: opts.windSpeed,
      avgDirection: 0,
      gustMax: opts.windSpeed,
    },
  };
  const weatherData: WeatherData = {
    [date]: { date, condition: opts.condition ?? 'partly_cloudy', weatherCode: 2 },
  };
  return { date, waveData, windData, weatherData };
}

function session(date: string, type = 'montante'): Session {
  return {
    start: new Date(`${date}T10:00`),
    end: new Date(`${date}T13:00`),
    type,
    date,
    startStr: '10h00',
    endStr: '13h00',
  };
}

function scoreOf(opts: Parameters<typeof dayData>[0], type = 'montante', coef = 70) {
  const d = dayData(opts);
  return calculateSessionScore(session(d.date, type), d.waveData, d.windData, d.weatherData, coef);
}

const GOOD = { height: 1.5, period: 12, windSpeed: 8, windDirs: 90 };

// ---------------------------------------------------------------------------
// Données indexées par date
// ---------------------------------------------------------------------------

describe('données indexées par date', () => {
  it('note une session de demain avec les données de demain', () => {
    const tomorrow = localDay(1);
    const d = dayData({ ...GOOD, date: tomorrow });
    const s = calculateSessionScore(session(tomorrow), d.waveData, d.windData, d.weatherData, 70);
    expect(s.waveAvg).toBe(1.5);
    expect(s.sunComment).toBe('Éclaircies');
  });

  it('regroupe les scores par date avec le libellé du jour', () => {
    const tomorrow = localDay(1);
    const d = dayData({ ...GOOD, date: tomorrow });
    d.waveData[tomorrow].dateFormatted = 'Demain formaté';
    const r = calculateAllSessionScores([session(tomorrow)], d.waveData, d.windData, d.weatherData, []);
    expect(r[tomorrow].dateFormatted).toBe('Demain formaté');
    expect(r[tomorrow].sessions[0].waveAvg).toBe(1.5);
  });
});

// ---------------------------------------------------------------------------
// Comportement conservé (caractérisation)
// ---------------------------------------------------------------------------

describe('comportement conservé', () => {
  it('normalise les poids : les doubler ne change pas le score', () => {
    const d = dayData({ height: 1.2, period: 9, windSpeed: 12, windDirs: 270 });
    const s = session(d.date);
    const double = Object.fromEntries(
      Object.entries(DEFAULT_WEIGHTS).map(([k, v]) => [k, v * 2])
    ) as typeof DEFAULT_WEIGHTS;
    const a = calculateSessionScore(s, d.waveData, d.windData, d.weatherData, 70);
    const b = calculateSessionScore(s, d.waveData, d.windData, d.weatherData, 70, double);
    expect(b.globalScore).toBe(a.globalScore);
  });

  it('pénalise la session marée haute', () => {
    const montante = scoreOf(GOOD, 'montante').globalScore;
    const haute = scoreOf(GOOD, 'marée haute').globalScore;
    expect(haute).toBeLessThan(montante);
  });

  it('borne le score entre 0 et 10', () => {
    const s = scoreOf({ height: 0.1, period: 2, windSpeed: 60, windDirs: 270, condition: 'stormy' }, 'marée haute');
    expect(s.globalScore).toBeGreaterThanOrEqual(0);
    expect(scoreOf(GOOD).globalScore).toBeLessThanOrEqual(10);
  });

  it('découpe les sessions entre marées et les borne au jour', () => {
    const date = localToday();
    const at = (h: number) => new Date(`${date}T${String(h).padStart(2, '0')}:00`);
    const tides: TideEvent[] = [
      { time: at(8), height: 1.2, type: 'low', date },
      { time: at(14), height: 4.0, type: 'high', date },
      { time: at(20), height: 1.1, type: 'low', date },
    ];
    const sun: SunTimes = { [date]: { sunrise: at(7), sunset: at(19) } };
    const sessions = generateSessions(tides, sun).map((s) => `${s.type} ${s.startStr}-${s.endStr}`);
    expect(sessions).toEqual([
      'montante 08h00-12h00',
      'marée haute 12h00-16h00',
      'descendante 16h00-19h00',
    ]);
  });
});

// ---------------------------------------------------------------------------
// Vagues : courbe continue, hors plage éliminatoire
// ---------------------------------------------------------------------------

describe('calculateWaveScore', () => {
  it('vaut 0 hors de la plage surfable', () => {
    expect(calculateWaveScore(0.3)).toEqual({ score: 0, comment: 'Trop petit' });
    expect(calculateWaveScore(2.8)).toEqual({ score: 0, comment: 'Trop gros' });
  });

  it('distingue une petite houle d\'une houle idéale', () => {
    expect(calculateWaveScore(0.5).score).toBeLessThan(calculateWaveScore(1.5).score);
  });

  it('vaut 10 sur la plage idéale de 1 à 2 m', () => {
    expect(calculateWaveScore(1.0).score).toBe(10);
    expect(calculateWaveScore(1.5).score).toBe(10);
    expect(calculateWaveScore(2.0).score).toBe(10);
  });

  it('monte de 3 à 10 entre 0,4 et 1 m', () => {
    expect(calculateWaveScore(0.4).score).toBeCloseTo(3);
    expect(calculateWaveScore(0.7).score).toBeCloseTo(6.5);
  });

  it('redescend vers 5 entre 2 et 2,7 m', () => {
    expect(calculateWaveScore(2.35).score).toBeCloseTo(7.5);
    expect(calculateWaveScore(2.7).score).toBeCloseTo(5);
  });

  it('garde les commentaires de taille', () => {
    expect(calculateWaveScore(0.8).comment).toBe('Petites vagues');
    expect(calculateWaveScore(1.2).comment).toBe('Moyennes vagues');
    expect(calculateWaveScore(1.7).comment).toBe('Grosses vagues');
    expect(calculateWaveScore(2.2).comment).toBe('Très grosses vagues');
  });
});

describe('vagues hors plage : éliminatoire', () => {
  it('un océan plat reste mauvais même avec tout le reste parfait', () => {
    expect(scoreOf({ ...GOOD, height: 0.3, condition: 'sunny' }).globalScore).toBeLessThanOrEqual(2);
  });

  it('une houle trop grosse reste mauvaise même avec tout le reste parfait', () => {
    expect(scoreOf({ ...GOOD, height: 3.5, condition: 'sunny' }).globalScore).toBeLessThanOrEqual(2);
  });

  it('une belle houle propre reste excellente', () => {
    expect(scoreOf(GOOD).globalScore).toBeGreaterThanOrEqual(9);
  });
});

// ---------------------------------------------------------------------------
// Période : progression continue
// ---------------------------------------------------------------------------

describe('calculatePeriodScore', () => {
  it('vaut 0 sous 4 s', () => {
    expect(calculatePeriodScore(3.5).score).toBe(0);
  });

  it('monte linéairement de 0 à 4 s jusqu\'à 10 à 12 s', () => {
    expect(calculatePeriodScore(4).score).toBeCloseTo(0);
    expect(calculatePeriodScore(8).score).toBeCloseTo(5);
    expect(calculatePeriodScore(12).score).toBeCloseTo(10);
    expect(calculatePeriodScore(16).score).toBe(10);
  });

  it('ne fait pas de saut entre 7,0 et 7,1 s', () => {
    expect(Math.abs(calculatePeriodScore(7.1).score - calculatePeriodScore(7.0).score)).toBeLessThan(0.5);
  });

  it('distingue 8 s de 14 s', () => {
    expect(calculatePeriodScore(8).score).toBeLessThan(calculatePeriodScore(14).score);
  });
});

// ---------------------------------------------------------------------------
// Vent : continuité en vitesse, libellés de direction, moyenne vectorielle
// ---------------------------------------------------------------------------

describe('calculateWindScore', () => {
  it('ne fait pas de saut autour de 5 km/h, quelle que soit la direction', () => {
    for (const dir of [90, 270, 0]) {
      const diff = calculateWindScore(4.9, dir).score - calculateWindScore(5.1, dir).score;
      expect(Math.abs(diff)).toBeLessThan(0.5);
    }
  });

  it('ne pénalise pas un vent quasi nul (eau lisse), quelle que soit la direction', () => {
    for (const dir of [90, 270, 0, 180]) {
      expect(calculateWindScore(3, dir).score).toBe(10);
    }
  });

  it('garde les repères : offshore modéré excellent, onshore fort nul', () => {
    expect(calculateWindScore(15, 90).score).toBe(10);
    expect(calculateWindScore(25, 270).score).toBe(0);
  });

  it('préfère un offshore à un onshore de même force', () => {
    expect(calculateWindScore(12, 90).score).toBeGreaterThan(calculateWindScore(12, 270).score);
  });

  it('baisse quand le vent onshore forcit', () => {
    expect(calculateWindScore(8, 270).score).toBeGreaterThan(calculateWindScore(12, 270).score);
  });

  it.each([
    [0, 'Nord'],
    [20, 'Nord'],
    [320, 'Nord'],
    [340, 'Nord'],
    [360, 'Nord'],
    [150, 'Sud'],
    [170, 'Sud'],
    [200, 'Sud'],
    [90, 'Offshore'],
    [270, 'Onshore'],
  ])('libelle %i° comme %s', (dir, label) => {
    expect(calculateWindScore(15, dir).comment).toBe(`${label} 15km/h`);
  });

  it('libelle un vent très faible « Calme »', () => {
    expect(calculateWindScore(3, 270).comment).toBe('Calme');
  });
});

describe('calculateWindScore : transitions entre secteurs', () => {
  const at = (dir: number, speed = 15) => calculateWindScore(speed, dir).score;

  it.each([
    [44, 46],
    [134, 136],
    [224, 226],
    [314, 316],
  ])('ne saute pas entre %i° et %i°', (a, b) => {
    for (const speed of [8, 15, 25]) {
      expect(Math.abs(at(a, speed) - at(b, speed))).toBeLessThan(0.5);
    }
  });

  it('garde les courbes pures au cœur des secteurs', () => {
    // Plein est (offshore), plein ouest (onshore), plein nord et plein sud (side-shore)
    expect(at(90)).toBe(10);
    expect(at(270)).toBeCloseTo(3);
    expect(at(0)).toBeCloseTo(5);
    expect(at(180)).toBeCloseTo(5);
  });

  it('progresse sans à-coup de l\'est vers l\'ouest', () => {
    const scores = [90, 120, 150, 180, 210, 240, 270].map((d) => at(d));
    for (let i = 1; i < scores.length; i++) {
      expect(scores[i]).toBeLessThanOrEqual(scores[i - 1]);
    }
  });
});

describe('circularMean', () => {
  it('fait la moyenne de 350° et 10° vers le nord, pas le sud', () => {
    expect(circularMean([350, 10])).toBeCloseTo(0);
  });

  it('renvoie un angle entre 0 et 360', () => {
    const m = circularMean([340, 350]);
    expect(m).toBeCloseTo(345);
  });

  it('pondère par la vitesse', () => {
    expect(circularMean([90, 270], [10, 1])).toBeCloseTo(90);
  });

  it('renvoie 0 sans donnée', () => {
    expect(circularMean([])).toBe(0);
  });
});

describe('moyenne du vent sur une session', () => {
  it('un vent de nord qui oscille autour de 0° reste un vent de nord', () => {
    const s = scoreOf({ ...GOOD, windSpeed: 15, windDirs: [350, 10] });
    expect(s.windComment).toBe('Nord 15km/h');
  });
});
