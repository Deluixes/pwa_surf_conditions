import { describe, it, expect } from 'vitest';
import {
  scoreTone,
  formatScore,
  formatMinutes,
  bestSessionIndex,
  daySessionsKey,
  waveSubline,
  periodLabel,
  TONE_COLORS,
} from './format';
import type { SessionScore } from '../scoring';

describe('scoreTone', () => {
  it('suit les seuils 7 et 5 sur le score brut', () => {
    expect(scoreTone(7)).toBe('good');
    expect(scoreTone(6.9)).toBe('mid');
    expect(scoreTone(5)).toBe('mid');
    expect(scoreTone(4.9)).toBe('bad');
  });

  it('associe une couleur à chaque ton', () => {
    expect(TONE_COLORS).toEqual({ good: '#4ade80', mid: '#facc15', bad: '#f87171' });
  });
});

describe('formatScore', () => {
  it('garde la décimale, virgule française', () => {
    expect(formatScore(8)).toBe('8');
    expect(formatScore(7.4)).toBe('7,4');
    expect(formatScore(10)).toBe('10');
  });
});

describe('formatMinutes', () => {
  it('écrit les heures à la française, modulo 24 h', () => {
    expect(formatMinutes(470)).toBe('07h50');
    expect(formatMinutes(-235)).toBe('20h05');
    expect(formatMinutes(1580)).toBe('02h20');
  });
});

describe('bestSessionIndex', () => {
  const s = (globalScore: number) => ({ globalScore }) as SessionScore;
  it('donne -1 sans session', () => {
    expect(bestSessionIndex([])).toBe(-1);
  });
  it('prend la première en cas d\'égalité', () => {
    expect(bestSessionIndex([s(6), s(8), s(8)])).toBe(1);
  });
});

describe('daySessionsKey', () => {
  const s = (startStr: string, endStr: string, globalScore: number) =>
    ({ startStr, endStr, globalScore }) as SessionScore;
  const day = (sessions: SessionScore[]) => ({ date: '2026-12-02', sessions });

  it('reste la même tant que les sessions ne changent pas', () => {
    expect(daySessionsKey(day([s('08h25', '11h10', 8), s('14h00', '16h30', 6)]))).toBe(
      daySessionsKey(day([s('08h25', '11h10', 8), s('14h00', '16h30', 6)]))
    );
  });

  it('change avec un créneau, un score ou le nombre de sessions', () => {
    const base = daySessionsKey(day([s('08h25', '11h10', 8), s('14h00', '16h30', 6)]));
    expect(daySessionsKey(day([s('08h40', '11h10', 8), s('14h00', '16h30', 6)]))).not.toBe(base);
    expect(daySessionsKey(day([s('08h25', '11h10', 6), s('14h00', '16h30', 8)]))).not.toBe(base);
    expect(daySessionsKey(day([s('08h25', '11h10', 8)]))).not.toBe(base);
  });

  it('distingue les jours', () => {
    expect(daySessionsKey({ date: '2026-12-02', sessions: [] })).not.toBe(
      daySessionsKey({ date: '2026-12-03', sessions: [] })
    );
  });
});

describe('waveSubline', () => {
  it('montre le commentaire qui explique un score plafonné', () => {
    expect(waveSubline({ waveComment: 'Trop petit pour la marée haute', waveEnergy: 3 })).toEqual({
      text: 'Trop petit pour la marée haute',
      alert: true,
    });
  });
  it("montre l'énergie sinon", () => {
    expect(waveSubline({ waveComment: 'Idéal', waveEnergy: 10 })).toEqual({ text: 'houle · 10 kW/m', alert: false });
  });
  it("se contente de « houle » sans énergie (ancienne prévision)", () => {
    const old = { waveComment: 'Idéal' } as Pick<SessionScore, 'waveComment' | 'waveEnergy'>;
    expect(waveSubline(old)).toEqual({ text: 'houle', alert: false });
  });
});

describe('periodLabel', () => {
  it('retire la valeur répétée en tête du commentaire', () => {
    expect(periodLabel('10.1s - Bonne période')).toBe('bonne période');
    expect(periodLabel('Période trop courte')).toBe('période trop courte');
  });
});
