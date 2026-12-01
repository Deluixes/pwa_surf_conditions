import { tideChartGeometry, type TideChartInput } from '@/lib/ui/tide-curve';

// Ancrage d'une annotation pour qu'elle reste dans le cadre (≈ 5 px par caractère en 9 px)
function labelAnchor(x: number, label: string, width: number): 'start' | 'middle' | 'end' {
  const half = (label.length * 5) / 2;
  if (x - half < 2) return 'start';
  if (x + half > width - 2) return 'end';
  return 'middle';
}

// Courbe de marée du jour : la mer, BM/PM annotées, créneaux de session de la couleur
// de leur score, nuit ombrée. Rien si les marées manquent (ancienne prévision).
export default function TideChart(props: TideChartInput) {
  const g = tideChartGeometry(props);
  if (!g) return null;
  const plotBottom = g.height - 18;

  return (
    <div className="mb-2.5 rounded-2xl bg-white/[.04] px-1 pb-0.5 pt-1.5">
      <svg
        viewBox={`0 0 ${g.width} ${g.height}`}
        className="block w-full"
        role="img"
        aria-label={g.marks.length > 0 ? `Marée : ${g.marks.map((m) => m.label).join(', ')}` : 'Courbe de marée'}
      >
        {g.nights.map((n, i) => (
          <rect key={`n${i}`} x={n.x} y={0} width={n.width} height={plotBottom} fill="rgba(0,0,0,.35)" />
        ))}
        {g.bands.map((b, i) => (
          <g key={`b${i}`}>
            {/* 1 px de marge de chaque côté : deux créneaux voisins restent distincts */}
            <rect x={b.x + 1} y={0} width={Math.max(0, b.width - 2)} height={plotBottom} fill={b.color} opacity={0.12} />
            <rect x={b.x + 1} y={plotBottom - 4} width={Math.max(0, b.width - 2)} height={4} fill={b.color} />
            <text x={b.labelX} y={plotBottom * 0.55} textAnchor="middle" fill={b.color} fontSize="10" fontWeight="700">
              {b.label}
            </text>
          </g>
        ))}
        <path d={g.waterPath} fill="rgba(34,211,238,.14)" />
        {g.linePath && <path d={g.linePath} fill="none" stroke="#22d3ee" strokeWidth="2.5" />}
        {g.dashedPaths.map((d, i) => (
          <path key={`d${i}`} d={d} fill="none" stroke="#22d3ee" strokeWidth="2" strokeDasharray="4 4" opacity={0.6} />
        ))}
        {g.marks.map((m, i) => (
          <g key={`m${i}`}>
            <circle cx={m.x} cy={m.y} r="3.5" fill="#22d3ee" />
            <text
              x={m.x}
              y={m.above ? m.y - 7 : m.y - 6}
              textAnchor={labelAnchor(m.x, m.label, g.width)}
              fill="#a5f3fc"
              fontSize="9"
              fontWeight="600"
            >
              {m.label}
            </text>
          </g>
        ))}
        {g.ticks.map((t, i) => (
          <text key={`t${i}`} x={t.x} y={g.height - 6} textAnchor="middle" fill="rgba(255,255,255,.45)" fontSize="8.5">
            {t.label}
          </text>
        ))}
      </svg>
    </div>
  );
}
