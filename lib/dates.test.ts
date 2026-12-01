import { describe, it, expect } from 'vitest';
import { parisDate, addDays, formatDateFr, formatDateShortFr, dayLabel } from './dates';

describe('parisDate', () => {
  it("donne la date de Paris, pas celle d'UTC, juste après minuit en hiver", () => {
    // 23h30 UTC = 00h30 à Paris (UTC+1)
    expect(parisDate(new Date('2026-12-01T23:30:00Z'))).toBe('2026-12-02');
  });

  it("donne la date de Paris juste après minuit en été (UTC+2)", () => {
    expect(parisDate(new Date('2026-07-01T22:30:00Z'))).toBe('2026-07-02');
  });

  it('donne la même date en journée', () => {
    expect(parisDate(new Date('2026-12-01T13:00:00Z'))).toBe('2026-12-01');
  });
});

describe('addDays', () => {
  it('passe au mois suivant', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
  });

  it("passe à l'année suivante", () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('traverse le changement d\'heure sans sauter de jour', () => {
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29');
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30');
  });

  it('accepte un décalage nul ou négatif', () => {
    expect(addDays('2026-12-01', 0)).toBe('2026-12-01');
    expect(addDays('2026-12-01', -1)).toBe('2026-11-30');
  });
});

describe('formatDateFr', () => {
  it('formate une date en français', () => {
    expect(formatDateFr('2026-12-01')).toBe('Mardi 1 décembre');
  });
});

describe('dayLabel', () => {
  it("nomme les jours d'après leur écart avec aujourd'hui", () => {
    expect(dayLabel('2026-12-01', '2026-12-01')).toBe("Aujourd'hui");
    expect(dayLabel('2026-12-02', '2026-12-01')).toBe('Demain');
    expect(dayLabel('2026-12-03', '2026-12-01')).toBe('J+2');
    expect(dayLabel('2026-12-04', '2026-12-01')).toBe('J+3');
  });

  it("ne dépend pas du rang du jour dans la liste", () => {
    // Si aujourd'hui n'a pas de session, le jour suivant reste « Demain »
    expect(dayLabel('2027-01-01', '2026-12-31')).toBe('Demain');
  });
});

describe('formatDateShortFr', () => {
  it('abrège le mois, jour en minuscules', () => {
    expect(formatDateShortFr('2026-12-03')).toBe('jeudi 3 déc.');
    expect(formatDateShortFr('2026-05-01')).toBe('vendredi 1 mai');
  });
});
