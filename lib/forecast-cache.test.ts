import { describe, it, expect } from 'vitest';
import { saveForecast, loadForecast, formatUpdatedAt } from './forecast-cache';

// Stockage en mémoire, même interface que localStorage
function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => Array.from(data.keys())[i] ?? null,
    removeItem: (k) => void data.delete(k),
    setItem: (k, v) => void data.set(k, String(v)),
  };
}

const forecast = {
  scores: { '2026-12-02': { date: '2026-12-02', dateFormatted: 'Mercredi 2 décembre', sessions: [] } },
  bestTomorrow: null,
  tidesSource: 'maree.info' as const,
  updatedAt: '2026-12-01T13:05:00.000Z',
};

describe('cache de la dernière prévision', () => {
  it('relit la prévision enregistrée', () => {
    const storage = memoryStorage();
    saveForecast(storage, forecast);
    expect(loadForecast(storage)).toEqual(forecast);
  });

  it('renvoie null sans prévision enregistrée', () => {
    expect(loadForecast(memoryStorage())).toBeNull();
  });

  it('renvoie null pour un contenu illisible ou incomplet', () => {
    const storage = memoryStorage();
    storage.setItem('surf-last-forecast', '{pas du json');
    expect(loadForecast(storage)).toBeNull();
    storage.setItem('surf-last-forecast', JSON.stringify({ scores: {} }));
    expect(loadForecast(storage)).toBeNull();
  });

  it('ne plante pas si le stockage est indisponible', () => {
    const broken = {
      getItem: () => {
        throw new Error('bloqué');
      },
      setItem: () => {
        throw new Error('plein');
      },
    } as unknown as Storage;
    expect(() => saveForecast(broken, forecast)).not.toThrow();
    expect(loadForecast(broken)).toBeNull();
  });
});

describe('formatUpdatedAt', () => {
  it("donne la date et l'heure de Paris", () => {
    expect(formatUpdatedAt('2026-12-01T13:05:00.000Z')).toBe('mardi 1 décembre à 14h05');
  });

  it('suit l\'heure d\'été', () => {
    expect(formatUpdatedAt('2026-07-01T06:30:00.000Z')).toBe('mercredi 1 juillet à 08h30');
  });
});
