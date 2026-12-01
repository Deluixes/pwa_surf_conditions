'use client';

import ScoreStars from './ScoreStars';
import type { SessionScore } from '@/lib/scoring';

interface SessionCardProps {
  session: SessionScore;
}

// Retourne l'emoji météo selon le commentaire
function getWeatherEmoji(comment: string): string {
  if (comment.includes('soleil')) return '☀️';
  if (comment.includes('Éclaircies')) return '⛅';
  if (comment.includes('couvert')) return '☁️';
  if (comment.includes('Pluie')) return '🌧️';
  if (comment.includes('Orage')) return '⛈️';
  return '🌤️';
}

export default function SessionCard({ session }: SessionCardProps) {
  const {
    globalScore,
    waveAvg,
    waveComment,
    waveEnergy,
    periodAvg,
    periodComment,
    windComment,
    sunComment,
    sessionType,
    startStr,
    endStr,
  } = session;

  // Couleur de fond selon le score
  const bgColor =
    globalScore >= 7 ? 'bg-green-900/30 border-green-500/30' :
    globalScore >= 5 ? 'bg-yellow-900/30 border-yellow-500/30' :
    'bg-red-900/30 border-red-500/30';

  // Icône selon le type de session
  const sessionIcon =
    sessionType === 'montante' ? '📈' :
    sessionType === 'marée haute' ? '🌊' :
    '📉';

  // Emoji météo dynamique
  const weatherEmoji = getWeatherEmoji(sunComment);

  return (
    <div className={`rounded-xl p-4 border ${bgColor} backdrop-blur-sm`}>
      {/* Header */}
      <div className="flex justify-between items-start mb-3">
        <div>
          <div className="text-white/60 text-sm flex items-center gap-1">
            <span>{sessionIcon}</span>
            <span className="capitalize">{sessionType}</span>
          </div>
          <div className="text-white font-semibold text-lg">
            {startStr} - {endStr}
          </div>
        </div>
        <ScoreStars score={globalScore} size="lg" />
      </div>

      {/* Conditions */}
      <div className="grid grid-cols-2 gap-3 text-sm">
        {/* Vagues */}
        <div className="flex items-center gap-2">
          <span className="text-xl">🌊</span>
          <div>
            <div className="text-white font-medium">
              {waveAvg}m
              {/* Absent des prévisions gardées hors ligne avant l'ajout de l'énergie */}
              {waveEnergy != null && (
                <span className="text-white/50 text-xs font-normal"> · {waveEnergy} kW/m</span>
              )}
            </div>
            <div className="text-white/50 text-xs">{waveComment}</div>
          </div>
        </div>

        {/* Période */}
        <div className="flex items-center gap-2">
          <span className="text-xl">📊</span>
          <div>
            <div className="text-white font-medium">{periodAvg}s</div>
            <div className="text-white/50 text-xs">{periodComment}</div>
          </div>
        </div>

        {/* Vent */}
        <div className="flex items-center gap-2">
          <span className="text-xl">💨</span>
          <div>
            <div className="text-white font-medium">{windComment}</div>
          </div>
        </div>

        {/* Météo */}
        <div className="flex items-center gap-2">
          <span className="text-xl">{weatherEmoji}</span>
          <div className="text-white/70 text-sm">{sunComment}</div>
        </div>
      </div>
    </div>
  );
}
