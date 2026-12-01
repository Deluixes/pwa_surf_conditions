import { describe, it, expect } from 'vitest';
import { detectStorm } from './storm';
import type { WaveData, WindData, TideEvent } from './data-fetcher';

function wave(date: string, max: number): WaveData[string] {
  return { date, dateFormatted: date, heights: [max], periods: [12], times: [`${date}T12:00`], max, avg: max, periodAvg: 12 };
}
function wind(date: string, max: number): WindData[string] {
  return { date, speeds: [max], directions: [270], times: [`${date}T12:00`], max, avg: max, avgDirection: 270 };
}
function high(date: string, coefficient: number): TideEvent {
  return { time: new Date(`${date}T12:00`), height: 3.8, type: 'high', date, coefficient };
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
