import type { SessionScore } from '../scoring';

// Mise en forme commune à l'écran et aux notifications

export type ScoreTone = 'good' | 'mid' | 'bad';

// Couleur d'un score, partout : jauge, pastille, créneau de la courbe, flèche de vent
export const TONE_COLORS: Record<ScoreTone, string> = {
  good: '#4ade80',
  mid: '#facc15',
  bad: '#f87171',
};

// Seuils appliqués au score brut (le même que celui comparé au seuil d'alerte)
export function scoreTone(score: number): ScoreTone {
  if (score >= 7) return 'good';
  if (score >= 5) return 'mid';
  return 'bad';
}

// 8 -> « 8 », 7.4 -> « 7,4 »
export function formatScore(score: number): string {
  return String(Math.round(score * 10) / 10).replace('.', ',');
}

// Minutes depuis minuit -> « 07h50 » (ramené dans la journée)
export function formatMinutes(minutes: number): string {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const hh = String(Math.floor(m / 60)).padStart(2, '0');
  const mm = String(m % 60).padStart(2, '0');
  return `${hh}h${mm}`;
}

// Index de la meilleure session (la première en cas d'égalité), -1 si aucune
export function bestSessionIndex(sessions: Pick<SessionScore, 'globalScore'>[]): number {
  let best = -1;
  sessions.forEach((s, i) => {
    if (best === -1 || s.globalScore > sessions[best].globalScore) best = i;
  });
  return best;
}

// Clé React d'un jour : change dès qu'un créneau ou un score change (« Actualiser »,
// nouvelles préférences). Les cartes dépliées, indexées par position, repartent alors
// de la meilleure session au lieu de garder des positions qui ne désignent plus rien.
export function daySessionsKey(day: {
  date: string;
  sessions: Pick<SessionScore, 'startStr' | 'endStr' | 'globalScore'>[];
}): string {
  return [day.date, ...day.sessions.map((s) => `${s.startStr}-${s.endStr}:${s.globalScore}`)].join('|');
}

// Sous-ligne de la case houle : le commentaire quand il explique un score plafonné
// (« Trop petit », « Trop gros », « Trop petit pour la marée haute »), l'énergie sinon
export function waveSubline(
  s: Pick<SessionScore, 'waveComment' | 'waveEnergy'>
): { text: string; alert: boolean } {
  if (s.waveComment.startsWith('Trop')) return { text: s.waveComment, alert: true };
  if (s.waveEnergy == null) return { text: 'houle', alert: false };
  return { text: `houle · ${formatScore(s.waveEnergy)} kW/m`, alert: false };
}

// « 10.1s - Bonne période » -> « bonne période » (la valeur est déjà affichée à côté)
export function periodLabel(comment: string): string {
  return comment.replace(/^[\d.]+s - /, '').toLowerCase();
}
