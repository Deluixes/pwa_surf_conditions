import { describe, it, expect } from 'vitest';
import { sanitizePrefs, DEFAULT_NOTIFICATION_PREFS } from './preferences';

describe('sanitizePrefs', () => {
  it('renvoie les valeurs par défaut pour une entrée illisible', () => {
    expect(sanitizePrefs(undefined)).toEqual(DEFAULT_NOTIFICATION_PREFS);
    expect(sanitizePrefs('x')).toEqual(DEFAULT_NOTIFICATION_PREFS);
  });

  it('garde des préférences valides', () => {
    const prefs = {
      minScore: 7,
      preferredSessions: ['montante'],
      minWaveHeight: 0.8,
      maxWindSpeed: 20,
      weights: { waves: 40, period: 20, wind: 30, sun: 5, coef: 5 },
    };
    expect(sanitizePrefs(prefs)).toEqual(prefs);
  });

  it('borne les valeurs numériques', () => {
    const r = sanitizePrefs({ minScore: 99, minWaveHeight: -3, maxWindSpeed: 1000 });
    expect(r.minScore).toBe(10);
    expect(r.minWaveHeight).toBe(0);
    expect(r.maxWindSpeed).toBe(50);
  });

  it('écarte les types de session inconnus', () => {
    expect(sanitizePrefs({ preferredSessions: ['montante', 'pirate', 42] }).preferredSessions).toEqual([
      'montante',
    ]);
  });

  it('remplace un poids invalide par sa valeur par défaut', () => {
    const r = sanitizePrefs({ weights: { waves: 'x', period: 200, wind: 10, sun: 0, coef: 0 } });
    expect(r.weights).toEqual({ waves: 30, period: 100, wind: 10, sun: 0, coef: 0 });
  });

  it('revient aux poids par défaut si leur total est nul', () => {
    const r = sanitizePrefs({ weights: { waves: 0, period: 0, wind: 0, sun: 0, coef: 0 } });
    expect(r.weights).toEqual(DEFAULT_NOTIFICATION_PREFS.weights);
  });

  it('ignore les champs inconnus', () => {
    expect(sanitizePrefs({ hack: true })).toEqual(DEFAULT_NOTIFICATION_PREFS);
  });
});
