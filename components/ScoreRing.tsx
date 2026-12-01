import { scoreTone, TONE_COLORS, formatScore } from '@/lib/ui/format';

// Jauge circulaire du score, de la couleur du score
export default function ScoreRing({ score, size = 64 }: { score: number; size?: number }) {
  const r = 27;
  const circumference = 2 * Math.PI * r;
  const filled = (Math.max(0, Math.min(10, score)) / 10) * circumference;
  const text = formatScore(score);
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={`Score ${text} sur 10`} className="flex-none">
      <circle cx="32" cy="32" r={r} fill="none" stroke="rgba(255,255,255,.1)" strokeWidth="6" />
      <circle
        cx="32"
        cy="32"
        r={r}
        fill="none"
        stroke={TONE_COLORS[scoreTone(score)]}
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray={`${filled.toFixed(1)} ${circumference.toFixed(1)}`}
        transform="rotate(-90 32 32)"
      />
      <text
        x="32"
        y="38"
        textAnchor="middle"
        fill="#fff"
        fontSize={text.length > 2 ? 16 : 20}
        fontWeight="700"
        fontFamily="inherit"
      >
        {text}
      </text>
    </svg>
  );
}
