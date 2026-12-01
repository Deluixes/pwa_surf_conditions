import type { WeatherCondition } from '@/lib/scoring';
import { windArrowRotation } from '@/lib/ui/wind';

// Icônes SVG de l'application (dessins de la maquette « Océan profond »)

interface IconProps {
  className?: string;
}

const WEATHER_LABELS: Record<WeatherCondition, string> = {
  sunny: 'Soleil',
  partly_cloudy: 'Éclaircies',
  cloudy: 'Couvert',
  rainy: 'Pluie',
  stormy: 'Orage',
};

const SUN_RAYS = 'M16 3v4M16 25v4M3 16h4M25 16h4M6.8 6.8l2.8 2.8M22.4 22.4l2.8 2.8M6.8 25.2l2.8-2.8M22.4 9.6l2.8-2.8';
const CLOUD = 'M9 24h15a6 6 0 0 0 0-12 8 8 0 0 0-15 3 4.5 4.5 0 0 0 0 9z';
const CLOUD_HIGH = 'M9 19h15a6 6 0 0 0 0-12 8 8 0 0 0-15 3 4.5 4.5 0 0 0 0 9z';

// `size` : taille explicite (image de notification, où aucune classe CSS ne s'applique)
export function WeatherIcon({ condition, className, size }: { condition: WeatherCondition; className?: string; size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} className={className} role="img" aria-label={WEATHER_LABELS[condition]}>
      {condition === 'sunny' && (
        <g>
          <circle cx="16" cy="16" r="6" fill="#fde047" />
          <path d={SUN_RAYS} stroke="#fde047" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}
      {condition === 'partly_cloudy' && (
        <g>
          <circle cx="12" cy="12" r="5.5" fill="#fde047" />
          <path
            d="M12 2.5v2.5M2.5 12H5M5.3 5.3l1.8 1.8M18.7 5.3l-1.8 1.8"
            stroke="#fde047"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path d="M11 26h13a5 5 0 0 0 0-10 7 7 0 0 0-13 2.5A3.8 3.8 0 0 0 11 26z" fill="#e2e8f0" />
        </g>
      )}
      {condition === 'cloudy' && <path d={CLOUD} fill="#cbd5e1" />}
      {condition === 'rainy' && (
        <g>
          <path d={CLOUD_HIGH} fill="#94a3b8" />
          <path
            d="M11 23l-1.5 4M17 23l-1.5 4M23 23l-1.5 4"
            stroke="#38bdf8"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </g>
      )}
      {condition === 'stormy' && (
        <g>
          <path d={CLOUD_HIGH} fill="#64748b" />
          <path d="M17 19l-4 6h4l-2 5 6-8h-4l2-3z" fill="#fde047" />
        </g>
      )}
    </svg>
  );
}

// Flèche de vent : pointe vers où va le vent (nord en haut, océan à gauche)
export function WindArrow({
  fromDeg,
  color,
  className,
  size,
}: {
  fromDeg: number;
  color: string;
  className?: string;
  size?: number;
}) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} className={className} role="img" aria-label={`vent venant de ${Math.round(fromDeg)}°`}>
      <path
        d="M16 4 L23 15 H18.5 V28 H13.5 V15 H9 Z"
        fill={color}
        transform={`rotate(${windArrowRotation(fromDeg)} 16 16)`}
      />
    </svg>
  );
}

export function WaveIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path d="M2 20 q5 -7 10 0 t10 0 t10 0" stroke="#22d3ee" strokeWidth="2.5" fill="none" />
      <path d="M2 26 q5 -5 10 0 t10 0 t10 0" stroke="#22d3ee" strokeWidth="2" fill="none" opacity=".5" />
    </svg>
  );
}

export function PeriodIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <circle cx="16" cy="16" r="12" stroke="#22d3ee" strokeWidth="2.5" fill="none" />
      <path d="M16 9v7l5 3" stroke="#22d3ee" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function GearIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" strokeLinecap="round" />
    </svg>
  );
}

export function RefreshIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
      />
    </svg>
  );
}

export function BackIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
    </svg>
  );
}
