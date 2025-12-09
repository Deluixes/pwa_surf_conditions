'use client';

import SessionCard from './SessionCard';
import type { DayScores } from '@/lib/scoring';

interface DaySectionProps {
  day: DayScores;
  label?: string;
}

export default function DaySection({ day, label }: DaySectionProps) {
  return (
    <section className="mb-6">
      {/* Header du jour */}
      <div className="flex items-center gap-3 mb-3">
        <h2 className="text-white font-bold text-lg">
          {day.dateFormatted}
        </h2>
        {label && (
          <span className="text-xs bg-surf-600/50 text-surf-200 px-2 py-0.5 rounded-full">
            {label}
          </span>
        )}
      </div>

      {/* Sessions */}
      {day.sessions.length > 0 ? (
        <div className="space-y-3">
          {day.sessions.map((session, idx) => (
            <SessionCard key={idx} session={session} />
          ))}
        </div>
      ) : (
        <div className="text-white/50 text-sm py-4 text-center bg-white/5 rounded-lg">
          Aucune session disponible ce jour
        </div>
      )}
    </section>
  );
}