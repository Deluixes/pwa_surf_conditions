import { scoreTone, formatScore, type ScoreTone } from '@/lib/ui/format';

const PILL_STYLES: Record<ScoreTone, string> = {
  good: 'bg-score-good/20 text-[#86efac]',
  mid: 'bg-score-mid/20 text-[#fde047]',
  bad: 'bg-score-bad/20 text-[#fca5a5]',
};

// Pastille de score (cartes repliées, bandeau)
export default function ScorePill({ score }: { score: number }) {
  return (
    <span
      className={`inline-block min-w-[2.25rem] rounded-full px-2.5 py-1 text-center text-sm font-bold ${PILL_STYLES[scoreTone(score)]}`}
      aria-label={`Score ${formatScore(score)} sur 10`}
    >
      {formatScore(score)}
    </span>
  );
}
