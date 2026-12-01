'use client';

import { useState } from 'react';
import SessionCard from './SessionCard';
import TideChart from './TideChart';
import type { DayScores } from '@/lib/scoring';
import { bestSessionIndex } from '@/lib/ui/format';
import { parseHHhMM } from '@/lib/ui/tide-curve';

interface DaySectionProps {
  day: DayScores;
  label?: string;
}

export default function DaySection({ day, label }: DaySectionProps) {
  // La meilleure session du jour est dépliée ; un appui déplie ou replie les autres.
  // Indexé par position : la page remonte le composant quand les sessions changent
  // (clé daySessionsKey), l'état repart alors de la meilleure session.
  const [expanded, setExpanded] = useState<Set<number>>(() => new Set([bestSessionIndex(day.sessions)]));
  const toggle = (i: number) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });

  const coef = typeof day.maxCoef === 'number' ? day.maxCoef : null;

  return (
    <section className="mb-6">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-semibold">
          {day.dateFormatted}
          {label && (
            <span className="rounded-full bg-ocean-accent/15 px-2 py-0.5 text-[11px] font-semibold text-ocean-soft">
              {label}
            </span>
          )}
        </h2>
        {coef !== null && (
          <div className="flex items-center gap-1 text-[11px] font-semibold opacity-90">
            coef
            <span
              className={`rounded-md px-1.5 py-0.5 ${coef >= 90 ? 'bg-orange-400/20 text-coef-high' : 'bg-white/10'}`}
            >
              {coef}
            </span>
          </div>
        )}
      </div>

      <TideChart
        tides={day.tides}
        sunriseMin={day.sunriseMin}
        sunsetMin={day.sunsetMin}
        tidesReliable={day.tidesReliable}
        sessions={day.sessions.map((s) => ({
          startMin: parseHHhMM(s.startStr),
          endMin: parseHHhMM(s.endStr),
          score: s.globalScore,
        }))}
      />

      {day.sessions.length > 0 ? (
        <div className="space-y-2.5">
          {day.sessions.map((session, idx) => (
            <SessionCard
              key={idx}
              session={session}
              expanded={expanded.has(idx)}
              onToggle={() => toggle(idx)}
            />
          ))}
        </div>
      ) : (
        <div className="glass py-4 text-center text-sm text-white/50">Aucune session disponible ce jour</div>
      )}
    </section>
  );
}
