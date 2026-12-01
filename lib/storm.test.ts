import { describe, it, expect } from 'vitest';
import { detectStorm } from './storm';
import type { WaveData, WindData, TideEvent } from './data-fetcher';

// Houle `max` ; mer totale `seaMax` (houle + mer du vent), égale à la houle par défaut
function wave(date: string, max: number, seaMax: number = max): WaveData[string] {
  return { date, dateFormatted: date, heights: [max], periods: [12], times: [`${date}T12:00`], max, avg: max, periodAvg: 12, seaMax };
}
// Vent moyen `max` ; rafales `gustMax`, égales au vent moyen par défaut
function wind(date: string, max: number, gustMax: number = max): WindData[string] {
  return { date, speeds: [max], directions: [270], times: [`${date}T12:00`], max, avg: max, avgDirection: 270, gustMax };
}
function high(date: string, coefficient?: number): TideEvent {
  return { time: new Date(`${date}T12:00`), height: 3.8, type: 'high', date, ...(coefficient ? { coefficient } : {}) };
}

describe('detectStorm', () => {
  const waveData: WaveData = {
    '2026-12-01': wave('2026-12-01', 1.5),
    '2026-12-02': wave('2026-12-02', 3.5),
    '2026-12-03': wave('2026-12-03', 4.0),
  };
  const windData: WindData = {
    '2026-12-01': wind('2026-12-01', 20),
    '2026-12-02': wind('2026-12-02', 40),
    '2026-12-03': wind('2026-12-03', 45),
  };
  const tides = [high('2026-12-01', 95), high('2026-12-02', 92), high('2026-12-03', 98)];

  it('signale le premier jour où les trois seuils sont atteints', () => {
    expect(detectStorm(waveData, windData, tides, 3, '2026-12-01')?.date).toBe('2026-12-02');
  });

  it("ne regarde que les jours à partir d'aujourd'hui (date de Paris)", () => {
    expect(detectStorm(waveData, windData, tides, 1, '2026-12-03')?.date).toBe('2026-12-03');
  });

  it('ne signale rien au-delà de la fenêtre surveillée', () => {
    expect(detectStorm(waveData, windData, tides, 1, '2026-12-01')).toBeNull();
  });

  it('ne signale rien si le coefficient est trop faible', () => {
    const faibles = [high('2026-12-02', 60), high('2026-12-03', 60)];
    expect(detectStorm(waveData, windData, faibles, 3, '2026-12-01')).toBeNull();
  });
});

describe('detectStorm : mer totale et rafales', () => {
  const D = '2026-12-01';
  const tides = [high(D, 95)];

  it('se fonde sur la mer totale : une houle de 2 m sous une mer du vent de 3,5 m déclenche', () => {
    const storm = detectStorm({ [D]: wave(D, 2.0, 3.5) }, { [D]: wind(D, 40) }, tides, 1, D);
    expect(storm?.waveMax).toBe(3.5);
  });

  it('déclenche sur des rafales fortes même si le vent moyen reste sous 30 km/h', () => {
    const storm = detectStorm({ [D]: wave(D, 3.5) }, { [D]: wind(D, 25, 70) }, tides, 1, D);
    expect(storm?.gustMax).toBe(70);
  });

  it('ne déclenche pas sur des rafales modérées avec un vent moyen faible', () => {
    expect(detectStorm({ [D]: wave(D, 3.5) }, { [D]: wind(D, 25, 45) }, tides, 1, D)).toBeNull();
  });
});

describe('detectStorm : coefficient inconnu (marées de secours)', () => {
  const D = '2026-12-01';

  it('alerte quand même si vagues et vent dépassent les seuils, coefficient signalé inconnu', () => {
    const storm = detectStorm({ [D]: wave(D, 3.5) }, { [D]: wind(D, 40) }, [high(D)], 1, D);
    expect(storm).not.toBeNull();
    expect(storm?.maxCoef).toBeNull();
  });

  it("n'alerte pas si vagues ou vent restent sous les seuils", () => {
    expect(detectStorm({ [D]: wave(D, 2.0) }, { [D]: wind(D, 40) }, [high(D)], 1, D)).toBeNull();
  });
});
