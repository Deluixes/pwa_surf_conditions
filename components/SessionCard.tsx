'use client';

import ScoreRing from './ScoreRing';
import ScorePill from './ScorePill';
import { WeatherIcon, WindArrow, WaveIcon, PeriodIcon } from './icons';
import { windSector, type SessionScore } from '@/lib/scoring';
import { scoreTone, TONE_COLORS, formatScore, waveSubline, periodLabel } from '@/lib/ui/format';
import { windCardinal } from '@/lib/ui/wind';

interface SessionCardProps {
  session: SessionScore;
  expanded: boolean;
  onToggle: () => void;
}

// Libellé du type de marée, avec le sens de la mer
const TYPE_LABELS: Record<string, { long: string; short: string }> = {
  montante: { long: '↗ Marée montante', short: '↗ Montante' },
  descendante: { long: '↘ Marée descendante', short: '↘ Descendante' },
  'marée haute': { long: '≈ Marée haute', short: '≈ Marée haute' },
};

function typeLabel(type: string, variant: 'long' | 'short'): string {
  return TYPE_LABELS[type]?.[variant] ?? type;
}

const decimal = (n: number) => String(n).replace('.', ',');
const windSpeed = (kmh: number) => (kmh < 5 ? 'Calme' : `${Math.round(kmh)} km/h`);

export default function SessionCard({ session, expanded, onToggle }: SessionCardProps) {
  const {
    globalScore,
    waveAvg,
    periodAvg,
    periodComment,
    windAvg,
    windDirection,
    windScore,
    sunComment,
    weatherCondition,
    weatherHourly,
    sessionType,
    startStr,
    endStr,
  } = session;
  const tone = TONE_COLORS[scoreTone(globalScore)];
  const windColor = windScore != null ? TONE_COLORS[scoreTone(windScore)] : '#e6f6ff';
  const wave = waveSubline(session);
  const hours = `${startStr} – ${endStr}`;

  if (!expanded) {
    return (
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={false}
        aria-label={`${typeLabel(sessionType, 'long')}, ${hours}, score ${formatScore(globalScore)} sur 10. Afficher le détail`}
        className="glass flex w-full items-center gap-3 px-3.5 py-3 text-left"
      >
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold" style={{ color: tone }}>
            {typeLabel(sessionType, 'short')}
          </div>
          <div className="whitespace-nowrap text-[15px] font-bold">{hours}</div>
          {wave.alert && <div className="text-[11px] text-[#fca5a5]">{wave.text}</div>}
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-white/85">
          {windDirection != null && <WindArrow fromDeg={windDirection} color={windColor} className="h-5 w-5" />}
          <span className="whitespace-nowrap">{windAvg < 5 ? 'Calme' : Math.round(windAvg)}</span>
          {weatherCondition && <WeatherIcon condition={weatherCondition} className="h-5 w-5" />}
        </div>
        <ScorePill score={globalScore} />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={true}
      className="glass block w-full p-3.5 text-left"
    >
      <div className="flex items-center gap-3.5">
        <ScoreRing score={globalScore} />
        <div>
          <div className="text-xs font-semibold text-ocean-soft">{typeLabel(sessionType, 'long')}</div>
          <div className="whitespace-nowrap text-[22px] font-bold tracking-tight">{hours}</div>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2">
        <Tile icon={<WaveIcon className="h-[30px] w-[30px] flex-none" />} value={`${decimal(waveAvg)} m`}>
          <span className={wave.alert ? 'text-[#fca5a5] opacity-100' : undefined}>{wave.text}</span>
        </Tile>
        <Tile icon={<PeriodIcon className="h-[30px] w-[30px] flex-none" />} value={`${decimal(periodAvg)} s`}>
          {periodLabel(periodComment)}
        </Tile>
        <Tile
          icon={
            windDirection != null ? (
              <WindArrow fromDeg={windDirection} color={windColor} className="h-[30px] w-[30px] flex-none rounded-full bg-white/[.06]" />
            ) : undefined
          }
          value={windSpeed(windAvg)}
        >
          {windDirection != null ? `${windSector(windDirection).toLowerCase()} · ${windCardinal(windDirection)}` : 'vent'}
        </Tile>
        <Tile
          icon={weatherCondition ? <WeatherIcon condition={weatherCondition} className="h-[30px] w-[30px] flex-none" /> : undefined}
          value={sunComment}
        >
          météo
        </Tile>
      </div>

      {weatherHourly && weatherHourly.length > 0 && (
        <div className="tile mt-2.5 flex justify-around bg-white/[.03] px-2.5 py-2">
          {weatherHourly.map((h) => (
            <div key={h.hour} className="text-center text-[10px] text-white/85">
              {h.hour}h
              <WeatherIcon condition={h.condition} className="mx-auto mt-0.5 block h-[22px] w-[22px]" />
            </div>
          ))}
        </div>
      )}
    </button>
  );
}

function Tile({ icon, value, children }: { icon?: React.ReactNode; value: string; children: React.ReactNode }) {
  return (
    <div className="tile flex min-w-0 items-center gap-2.5 px-2.5 py-2">
      {icon}
      <div className="min-w-0">
        <b className="block truncate text-[15px]">{value}</b>
        <span className="block truncate text-[10.5px] opacity-60">{children}</span>
      </div>
    </div>
  );
}
