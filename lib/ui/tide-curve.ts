import type { DayTide } from '../day-details';
import { scoreTone, TONE_COLORS, formatScore, formatMinutes } from './format';

// Géométrie de la courbe de marée d'un jour, partagée par l'écran (SVG React) et
// l'image de notification. Les heures sont en minutes depuis minuit (heure de Paris).

// Demi-période type d'une marée (6 h 12) : sert à prolonger la courbe au-delà des
// marées connues, en pointillés
const HALF_PERIOD = 372;
const SAMPLE_STEP = 10; // Un point toutes les 10 minutes

// Fenêtre bornée de 21 h la veille à 3 h le lendemain : garde-fou contre des entrées
// aberrantes (le calcul prend un point toutes les 10 minutes)
const WINDOW_MIN = -180;
const WINDOW_MAX = 1620;

export function tideWindow(sunriseMin?: number, sunsetMin?: number): { start: number; end: number } {
  if (sunriseMin === undefined || sunsetMin === undefined) return { start: 360, end: 1320 };
  return {
    start: Math.max(WINDOW_MIN, Math.floor((sunriseMin - 60) / 60) * 60),
    end: Math.min(WINDOW_MAX, Math.ceil((sunsetMin + 60) / 60) * 60),
  };
}

const opposite = (type: DayTide['type']): DayTide['type'] => (type === 'high' ? 'low' : 'high');

// Marée virtuelle avant `edge` (ou après), du type opposé : hauteur de la marée de ce
// type la plus proche connue, sinon ±2 m
function virtualTide(edge: DayTide, known: DayTide[], direction: -1 | 1): DayTide {
  const type = opposite(edge.type);
  const ordered = direction === -1 ? known : [...known].reverse();
  const sameType = ordered.find((t) => t.type === type);
  const height = sameType?.height ?? edge.height + (edge.type === 'high' ? -2 : 2);
  return { minutes: edge.minutes + direction * HALF_PERIOD, height, type };
}

// Hauteur de la mer à `minutes`, interpolée en cosinus entre deux marées successives.
// `extrapolated` : au-delà des marées connues (tracé en pointillés).
export function tideHeightAt(
  minutes: number,
  tides: DayTide[]
): { height: number; extrapolated: boolean } | null {
  if (tides.length < 2) return null;
  const sorted = [...tides].sort((a, b) => a.minutes - b.minutes);
  const extended = [...sorted];
  while (extended[0].minutes > minutes) extended.unshift(virtualTide(extended[0], sorted, -1));
  while (extended[extended.length - 1].minutes < minutes) {
    extended.push(virtualTide(extended[extended.length - 1], sorted, 1));
  }

  const extrapolated = minutes < sorted[0].minutes || minutes > sorted[sorted.length - 1].minutes;
  for (let i = 1; i < extended.length; i++) {
    const a = extended[i - 1];
    const b = extended[i];
    if (minutes === b.minutes) return { height: b.height, extrapolated };
    if (minutes < b.minutes) {
      const span = b.minutes - a.minutes;
      const k = span > 0 ? (1 - Math.cos((Math.PI * (minutes - a.minutes)) / span)) / 2 : 1;
      return { height: a.height + (b.height - a.height) * k, extrapolated };
    }
  }
  return { height: extended[extended.length - 1].height, extrapolated };
}

// « 08h25 » -> 505
export function parseHHhMM(s: string): number {
  const [h, m] = s.split('h').map((n) => parseInt(n, 10));
  return h * 60 + (m || 0);
}

export interface TideChartInput {
  tides?: DayTide[];
  sunriseMin?: number;
  sunsetMin?: number;
  tidesReliable?: boolean;
  sessions: { startMin: number; endMin: number; score: number }[];
}

export interface TideChartGeometry {
  width: number;
  height: number;
  linePath: string; // Tracé plein (entre marées connues)
  waterPath: string; // Remplissage sous la courbe
  dashedPaths: string[]; // Prolongements (et tout le tracé sur marées de secours)
  nights: { x: number; width: number }[];
  bands: { x: number; width: number; color: string; label: string; labelX: number }[];
  marks: { x: number; y: number; label: string; above: boolean }[];
  ticks: { x: number; label: string }[];
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function tideChartGeometry(
  input: TideChartInput,
  size: { width: number; height: number } = { width: 300, height: 92 }
): TideChartGeometry | null {
  const { tides, sunriseMin, sunsetMin, sessions } = input;
  if (!tides || tides.length < 2) return null;
  const reliable = input.tidesReliable !== false;
  const { width, height } = size;

  // Zone de tracé : pleine mer vers le haut, basse mer vers le bas, graduations dessous
  const plotBottom = height - 18;
  const yHigh = Math.round(height * 0.2);
  const yLow = plotBottom - 12;
  const { start, end } = tideWindow(sunriseMin, sunsetMin);
  const x = (min: number) => round1(((min - start) / (end - start)) * width);

  // Échantillons
  const samples: { min: number; h: number; extrapolated: boolean }[] = [];
  for (let m = start; m <= end; m += SAMPLE_STEP) {
    const r = tideHeightAt(m, tides)!;
    samples.push({ min: m, h: r.height, extrapolated: r.extrapolated || !reliable });
  }
  const heights = samples.map((s) => s.h);
  const hMin = Math.min(...heights);
  const hMax = Math.max(...heights);
  const y = (h: number) => round1(hMax === hMin ? (yHigh + yLow) / 2 : yLow - ((h - hMin) / (hMax - hMin)) * (yLow - yHigh));
  const pt = (s: (typeof samples)[number]) => `${x(s.min)} ${y(s.h)}`;

  // Découpe en morceaux pleins / pointillés ; le point de jonction appartient aux deux
  const solid: string[] = [];
  const dashed: string[] = [];
  let run = [samples[0]];
  const flush = () => {
    if (run.length < 2) return;
    const d = 'M' + run.map(pt).join(' L');
    (run[0].extrapolated && run[run.length - 1].extrapolated ? dashed : solid).push(d);
  };
  for (let i = 1; i < samples.length; i++) {
    const s = samples[i];
    if (s.extrapolated !== run[run.length - 1].extrapolated) {
      // Jonction : le morceau pointillé reprend (ou finit) sur le dernier point plein
      if (s.extrapolated) {
        flush();
        run = [run[run.length - 1], s];
        run[0] = { ...run[0], extrapolated: true };
      } else {
        run.push({ ...s, extrapolated: true });
        flush();
        run = [s];
      }
      continue;
    }
    run.push(s);
  }
  flush();

  const waterPath =
    `M${pt(samples[0])} L` + samples.slice(1).map(pt).join(' L') +
    ` L${x(end)} ${plotBottom} L${x(start)} ${plotBottom} Z`;

  const nights: TideChartGeometry['nights'] = [];
  if (sunriseMin !== undefined && sunriseMin > start) nights.push({ x: 0, width: x(sunriseMin) });
  if (sunsetMin !== undefined && sunsetMin < end) {
    nights.push({ x: x(sunsetMin), width: round1(width - x(sunsetMin)) });
  }

  const bands = sessions.map((s) => {
    const a = x(Math.max(s.startMin, start));
    const b = x(Math.min(s.endMin, end));
    return {
      x: a,
      width: round1(b - a),
      color: TONE_COLORS[scoreTone(s.score)],
      label: formatScore(s.score),
      labelX: round1((a + b) / 2),
    };
  });

  const marks = reliable
    ? tides
        .filter((t) => t.minutes >= start && t.minutes <= end)
        .map((t) => ({
          x: x(t.minutes),
          y: y(t.height),
          above: t.type === 'high',
          label:
            t.type === 'high'
              ? `PM ${formatMinutes(t.minutes)}${t.coefficient !== undefined ? ` · coef ${t.coefficient}` : ''}`
              : `BM ${formatMinutes(t.minutes)}`,
        }))
    : [];

  const ticks: TideChartGeometry['ticks'] = [];
  for (let m = Math.ceil(start / 180) * 180; m <= end; m += 180) {
    ticks.push({ x: x(m), label: `${m / 60}h` });
  }

  return { width, height, linePath: solid.join(' '), waterPath, dashedPaths: dashed, nights, bands, marks, ticks };
}
