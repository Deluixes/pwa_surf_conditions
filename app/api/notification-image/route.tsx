import { ImageResponse } from 'next/og';
import type { NextRequest } from 'next/server';
import { parseNotificationImageParams } from '@/lib/notification-image';
import { tideChartGeometry } from '@/lib/ui/tide-curve';
import { scoreTone, TONE_COLORS, formatScore } from '@/lib/ui/format';
import { formatDateShortFr } from '@/lib/dates';
import { windSector, calculateSunScore } from '@/lib/scoring';
import { WeatherIcon, WindArrow } from '@/components/icons';

// Image des notifications surf (Android, 720 × 360), dans le style de l'application.
// Le texte est posé en HTML par-dessus les dessins SVG (le moteur d'image ne rend pas
// le texte à l'intérieur d'un SVG).

const WIDTH = 720;
const HEIGHT = 360;
const CHART = { width: 664, height: 150 };

const TYPE_LABELS: Record<string, string> = {
  montante: 'Marée montante',
  descendante: 'Marée descendante',
  'marée haute': 'Marée haute',
};

const decimal = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');

export async function GET(request: NextRequest) {
  const data = parseNotificationImageParams(request.nextUrl.searchParams);
  if (!data) {
    return new Response('Paramètres invalides', { status: 400 });
  }

  const tone = TONE_COLORS[scoreTone(data.score)];
  const windColor = TONE_COLORS[scoreTone(data.windScore)];
  const r = 44;
  const circumference = 2 * Math.PI * r;
  const filled = (Math.max(0, Math.min(10, data.score)) / 10) * circumference;
  const [startMin, endMin] = [data.start, data.end].map((s) => {
    const [h, m] = s.split('h').map((n) => parseInt(n, 10));
    return h * 60 + (m || 0);
  });
  const chart = tideChartGeometry(
    {
      tides: data.tides,
      sunriseMin: data.sunriseMin,
      sunsetMin: data.sunsetMin,
      tidesReliable: true,
      sessions: [{ startMin, endMin, score: data.score }],
    },
    CHART
  );
  const plotBottom = CHART.height - 18;

  return new ImageResponse(
    (
      <div
        style={{
          width: WIDTH,
          height: HEIGHT,
          display: 'flex',
          flexDirection: 'column',
          padding: '24px 28px 14px',
          color: '#e6f6ff',
          backgroundImage: 'linear-gradient(160deg, #0e7490 0%, #0b2540 45%, #050d1a 100%)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          {/* Score et créneau */}
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <div style={{ display: 'flex', position: 'relative', width: 104, height: 104 }}>
              <svg width="104" height="104" viewBox="0 0 104 104">
                <circle cx="52" cy="52" r={r} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="9" />
                <circle
                  cx="52"
                  cy="52"
                  r={r}
                  fill="none"
                  stroke={tone}
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeDasharray={`${filled.toFixed(1)} ${circumference.toFixed(1)}`}
                  transform="rotate(-90 52 52)"
                />
              </svg>
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: 104,
                  height: 104,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 34,
                  fontWeight: 700,
                }}
              >
                {formatScore(data.score)}
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', marginLeft: 20 }}>
              <div style={{ fontSize: 18, opacity: 0.7 }}>{`Demain · ${formatDateShortFr(data.date)}`}</div>
              <div style={{ fontSize: 19, color: '#67e8f9', fontWeight: 600, marginTop: 4 }}>
                {TYPE_LABELS[data.type] ?? data.type}
              </div>
              <div style={{ fontSize: 40, fontWeight: 700, letterSpacing: -1 }}>{`${data.start} – ${data.end}`}</div>
            </div>
          </div>

          {/* Conditions */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', fontSize: 22 }}>
            <div style={{ display: 'flex', fontWeight: 700 }}>{`${decimal(data.wave)} m · ${decimal(data.period)} s`}</div>
            <div style={{ display: 'flex', alignItems: 'center', marginTop: 8 }}>
              <WindArrow fromDeg={data.windDir} color={windColor} size={30} />
              <div style={{ display: 'flex', marginLeft: 6 }}>
                {data.wind < 5 ? 'Calme' : `${Math.round(data.wind)} km/h ${windSector(data.windDir).toLowerCase()}`}
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', marginTop: 6 }}>
              <WeatherIcon condition={data.weather} size={30} />
              <div style={{ display: 'flex', marginLeft: 6 }}>{calculateSunScore(data.weather).comment}</div>
            </div>
            {data.coef !== null && (
              <div style={{ display: 'flex', marginTop: 6, fontSize: 18, color: data.coef >= 90 ? '#fdba74' : 'rgba(230,246,255,0.75)' }}>
                {`coef ${data.coef}`}
              </div>
            )}
          </div>
        </div>

        {/* Courbe de marée */}
        {chart && (
          <div style={{ display: 'flex', position: 'relative', width: CHART.width, height: CHART.height, marginTop: 'auto' }}>
            <svg width={CHART.width} height={CHART.height} viewBox={`0 0 ${CHART.width} ${CHART.height}`}>
              {chart.nights.map((n, i) => (
                <rect key={`n${i}`} x={n.x} y={0} width={n.width} height={plotBottom} fill="rgba(0,0,0,0.35)" />
              ))}
              {chart.bands.map((b, i) => (
                <rect key={`b${i}`} x={b.x} y={0} width={b.width} height={plotBottom} fill={b.color} fillOpacity={0.16} />
              ))}
              {chart.bands.map((b, i) => (
                <rect key={`bb${i}`} x={b.x} y={plotBottom - 5} width={b.width} height={5} fill={b.color} />
              ))}
              <path d={chart.waterPath} fill="rgba(34,211,238,0.14)" />
              {chart.linePath ? <path d={chart.linePath} fill="none" stroke="#22d3ee" strokeWidth="3.5" /> : null}
              {chart.dashedPaths.map((d, i) => (
                <path key={`d${i}`} d={d} fill="none" stroke="#22d3ee" strokeWidth="3" strokeDasharray="6 6" strokeOpacity={0.6} />
              ))}
              {chart.marks.map((m, i) => (
                <circle key={`m${i}`} cx={m.x} cy={m.y} r="5" fill="#22d3ee" />
              ))}
            </svg>
            {chart.marks.map((m, i) => (
              <div
                key={`ml${i}`}
                style={{
                  position: 'absolute',
                  top: m.y - 26,
                  left: Math.min(Math.max(m.x - 80, 0), CHART.width - 160),
                  width: 160,
                  display: 'flex',
                  justifyContent: 'center',
                  fontSize: 15,
                  fontWeight: 600,
                  color: '#a5f3fc',
                }}
              >
                {m.label}
              </div>
            ))}
            {chart.ticks.map((t, i) => (
              <div
                key={`t${i}`}
                style={{
                  position: 'absolute',
                  top: CHART.height - 17,
                  left: t.x - 20,
                  width: 40,
                  display: 'flex',
                  justifyContent: 'center',
                  fontSize: 13,
                  color: 'rgba(255,255,255,0.5)',
                }}
              >
                {t.label}
              </div>
            ))}
          </div>
        )}
      </div>
    ),
    {
      width: WIDTH,
      height: HEIGHT,
      headers: { 'Cache-Control': 'public, max-age=604800, immutable' },
    }
  );
}
