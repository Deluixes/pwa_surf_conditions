import { describe, it, expect } from 'vitest';
import { getBestSessionFor, type SessionScore } from './scoring';

const s = (over: Partial<SessionScore>): SessionScore => ({
  globalScore: 7,
  waveAvg: 1.2,
  waveComment: '',
  waveEnergy: 10,
  periodAvg: 10,
  periodComment: '',
  windAvg: 10,
  windComment: '',
  sunComment: '',
  sessionType: 'montante',
  startStr: '10h00',
  endStr: '12h00',
  ...over,
});

const all = {
  preferredSessions: ['montante', 'marée haute', 'descendante'],
  minWaveHeight: 0,
  maxWindSpeed: 50,
};

describe('getBestSessionFor', () => {
  it('prend la meilleure session quand tout est accepté', () => {
    const best = s({ globalScore: 9, startStr: '14h00' });
    expect(getBestSessionFor([s({}), best], all)).toBe(best);
  });

  it('écarte les types de session non choisis', () => {
    const haute = s({ globalScore: 9, sessionType: 'marée haute' });
    const montante = s({ globalScore: 6 });
    expect(getBestSessionFor([haute, montante], { ...all, preferredSessions: ['montante'] })).toBe(montante);
  });

  it('écarte les sessions sous la hauteur de vagues minimale', () => {
    const petite = s({ globalScore: 9, waveAvg: 0.5 });
    const ok = s({ globalScore: 6, waveAvg: 1.0 });
    expect(getBestSessionFor([petite, ok], { ...all, minWaveHeight: 0.8 })).toBe(ok);
  });

  it('écarte les sessions au-dessus du vent maximal', () => {
    const venteuse = s({ globalScore: 9, windAvg: 35 });
    const ok = s({ globalScore: 6, windAvg: 15 });
    expect(getBestSessionFor([venteuse, ok], { ...all, maxWindSpeed: 30 })).toBe(ok);
  });

  it('applique le score minimum quand il est fourni', () => {
    expect(getBestSessionFor([s({ globalScore: 4.9 })], { ...all, minScore: 5 })).toBeNull();
    const ok = s({ globalScore: 5 });
    expect(getBestSessionFor([ok], { ...all, minScore: 5 })).toBe(ok);
  });

  it('renvoie null quand aucune session ne correspond', () => {
    expect(getBestSessionFor([], all)).toBeNull();
    expect(getBestSessionFor([s({})], { ...all, preferredSessions: [] })).toBeNull();
  });
});
