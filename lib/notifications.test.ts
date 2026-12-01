import { describe, it, expect } from 'vitest';
import { formatStormNotification, planNotifications } from './notifications';

const storm = {
  date: '2026-12-01',
  dateFormatted: 'Mardi 1 décembre',
  waveMax: 3.46,
  windMax: 35.2,
  gustMax: 72.4,
  maxCoef: 95 as number | null,
};
const best = { startStr: '10h00', endStr: '12h00', globalScore: 8.5, waveAvg: 1.4, windComment: 'Offshore 8km/h' };

describe('formatStormNotification', () => {
  it('donne vagues, vent, rafales et coefficient', () => {
    const n = formatStormNotification(storm);
    expect(n.title).toBe('⚠️ ALERTE TEMPÊTE - Mardi 1 décembre');
    expect(n.body).toContain('3.5m');
    expect(n.body).toContain('35 km/h');
    expect(n.body).toContain('rafales 72');
    expect(n.body).toContain('coef 95');
  });

  it('signale un coefficient inconnu', () => {
    expect(formatStormNotification({ ...storm, maxCoef: null }).body).toContain('coef inconnu');
  });
});

describe('planNotifications', () => {
  it("envoie l'alerte tempête puis la session de demain", () => {
    const tags = planNotifications({ storm, bestSession: best, tidesReliable: true }).map((n) => n.tag);
    expect(tags).toEqual(['storm-alert', 'surf-daily']);
  });

  it("n'envoie rien sans tempête ni session", () => {
    expect(planNotifications({ storm: null, bestSession: null, tidesReliable: true })).toEqual([]);
  });

  it('ne propose pas de session calculée sur des marées de secours', () => {
    const tags = planNotifications({ storm, bestSession: best, tidesReliable: false }).map((n) => n.tag);
    expect(tags).toEqual(['storm-alert']);
  });
});
