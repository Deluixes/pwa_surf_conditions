import { describe, it, expect } from 'vitest';
import { formatStormNotification, formatSurfNotification, planNotifications } from './notifications';
import type { SessionScore } from './scoring';

const storm = {
  date: '2026-12-01',
  dateFormatted: 'Mardi 1 décembre',
  waveMax: 3.46,
  windMax: 35.2,
  gustMax: 72.4,
  maxCoef: 95 as number | null,
};

const best: SessionScore = {
  globalScore: 8,
  waveAvg: 1.4,
  waveComment: 'Idéal',
  waveEnergy: 10.6,
  periodAvg: 11,
  periodComment: '11s - Bonne période',
  windAvg: 8,
  windComment: 'Offshore 8km/h',
  sunComment: 'Éclaircies',
  sessionType: 'montante',
  startStr: '08h25',
  endStr: '11h10',
  windDirection: 90,
  windScore: 10,
  weatherCondition: 'partly_cloudy',
  weatherHourly: [],
};

describe('formatStormNotification', () => {
  it('donne la mer, le vent, les rafales et le coefficient', () => {
    const n = formatStormNotification(storm);
    expect(n.title).toBe('⚠️ Alerte tempête · mardi 1 déc.');
    expect(n.body).toContain('Mer 3,5 m');
    expect(n.body).toContain('vent 35 km/h, rafales 72');
    expect(n.body).toContain('coef 95');
    expect(n.requireInteraction).toBe(true);
  });

  it('signale un coefficient inconnu', () => {
    expect(formatStormNotification({ ...storm, maxCoef: null }).body).toContain('coef inconnu');
  });
});

describe('formatSurfNotification', () => {
  it('formate la session de demain', () => {
    const n = formatSurfNotification(best, { maxCoef: 82 });
    expect(n.title).toBe('Demain 08h25 · 8/10 — belle session');
    expect(n.body).toBe('1,4 m · 11 s · ← offshore 8 km/h · ⛅ · coef 82');
  });

  it('qualifie la session selon le score', () => {
    expect(formatSurfNotification({ ...best, globalScore: 5.5 }, { maxCoef: null }).title).toBe(
      'Demain 08h25 · 5,5/10 — session correcte'
    );
    expect(formatSurfNotification({ ...best, globalScore: 4 }, { maxCoef: null }).title).toBe(
      'Demain 08h25 · 4/10 — petite session'
    );
  });

  it('dit « calme » sous 5 km/h', () => {
    expect(formatSurfNotification({ ...best, windAvg: 3 }, { maxCoef: null }).body).toBe('1,4 m · 11 s · calme · ⛅');
  });

  it('reste lisible sans les nouveaux champs', () => {
    const old: SessionScore = { ...best };
    delete old.windDirection;
    delete old.weatherCondition;
    expect(formatSurfNotification(old, { maxCoef: null }).body).toBe('1,4 m · 11 s · Offshore 8km/h');
  });

  it("joint l'image seulement si une URL est fournie", () => {
    expect(formatSurfNotification(best, { maxCoef: 82, imageUrl: 'https://x.app/i.png' }).image).toBe('https://x.app/i.png');
    expect(formatSurfNotification(best, { maxCoef: 82 })).not.toHaveProperty('image');
  });

  it('affiche les nouvelles icônes', () => {
    const n = formatSurfNotification(best, { maxCoef: 82 });
    expect(n.icon).toBe('/icons/icon-192.png');
    expect(n.badge).toBe('/icons/badge-96.png');
    expect(formatStormNotification(storm).badge).toBe('/icons/badge-96.png');
  });
});

describe('planNotifications', () => {
  it("envoie l'alerte tempête puis la session de demain", () => {
    const tags = planNotifications({ storm, bestSession: best, tidesReliable: true, maxCoef: 82 }).map((n) => n.tag);
    expect(tags).toEqual(['storm-alert', 'surf-daily']);
  });

  it("n'envoie rien sans tempête ni session", () => {
    expect(planNotifications({ storm: null, bestSession: null, tidesReliable: true, maxCoef: null })).toEqual([]);
  });

  it('ne propose pas de session calculée sur des marées de secours', () => {
    const tags = planNotifications({ storm, bestSession: best, tidesReliable: false, maxCoef: null }).map((n) => n.tag);
    expect(tags).toEqual(['storm-alert']);
  });

  it("transmet l'image à la notification surf", () => {
    const [surf] = planNotifications({
      storm: null,
      bestSession: best,
      tidesReliable: true,
      maxCoef: 82,
      imageUrl: 'https://x.app/i.png',
    });
    expect(surf.image).toBe('https://x.app/i.png');
  });
});
