import webpush from 'web-push';
import { isExpiredPushStatus } from './push-subscriptions';
import type { StormDay } from './storm';
import { windSector, type SessionScore, type WeatherCondition } from './scoring';
import { formatScore } from './ui/format';
import { windArrowChar } from './ui/wind';
import { formatDateShortFr } from './dates';

// Configuration VAPID
// Ces clés doivent être générées une fois et stockées en variables d'environnement
// Génération: npx web-push generate-vapid-keys
const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '';
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || '';
const VAPID_SUBJECT = process.env.VAPID_SUBJECT || 'mailto:contact@example.com';

// Validation des variables d'environnement
function validateVapidConfig(): boolean {
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
    if (process.env.NODE_ENV === 'production') {
      console.error('[notifications] VAPID keys not configured - push notifications disabled');
    }
    return false;
  }
  return true;
}

const isVapidConfigured = validateVapidConfig();

// Configurer web-push seulement si les clés sont présentes
if (isVapidConfigured) {
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
}

export interface PushSubscription {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface NotificationPayload {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  tag?: string;
  requireInteraction?: boolean;
  image?: string; // Grande image (Android), cf. /api/notification-image
  data?: Record<string, unknown>;
}

// Envoyer une notification push
export async function sendPushNotification(
  subscription: PushSubscription,
  payload: NotificationPayload
): Promise<{ success: boolean; expired?: boolean }> {
  if (!isVapidConfigured) {
    return { success: false };
  }

  try {
    await webpush.sendNotification(
      subscription as webpush.PushSubscription,
      JSON.stringify(payload),
      {
        TTL: 60 * 60, // 1 heure
      }
    );
    return { success: true };
  } catch (error: unknown) {
    const statusCode = (error as { statusCode?: number }).statusCode;
    if (isExpiredPushStatus(statusCode)) {
      // Abonnement mort (404/410), à supprimer
      return { success: false, expired: true };
    }
    console.error('[notifications] Échec envoi push, statut', statusCode ?? 'inconnu');
    return { success: false };
  }
}

const ICON = '/icons/icon-192.png';
const BADGE = '/icons/badge-96.png'; // Silhouette blanche sur fond transparent (barre d'état Android)

const WEATHER_EMOJI: Record<WeatherCondition, string> = {
  sunny: '☀️',
  partly_cloudy: '⛅',
  cloudy: '☁️',
  rainy: '🌧️',
  stormy: '⛈️',
};

const decimal = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');

function qualifier(score: number): string {
  if (score >= 7) return 'belle session';
  if (score >= 5) return 'session correcte';
  return 'petite session';
}

// Vent : « ← offshore 8 km/h », « calme » ; sans direction (ancienne donnée), le commentaire tel quel
function windText(session: SessionScore): string {
  if (session.windAvg < 5) return 'calme';
  if (session.windDirection == null) return session.windComment;
  const dir = session.windDirection;
  return `${windArrowChar(dir)} ${windSector(dir).toLowerCase()} ${Math.round(session.windAvg)} km/h`;
}

// Notification de la meilleure session de demain (appelée seulement si elle atteint
// les critères de l'abonné)
export function formatSurfNotification(
  session: SessionScore,
  opts: { maxCoef: number | null; imageUrl?: string }
): NotificationPayload {
  const parts = [`${decimal(session.waveAvg)} m`, `${decimal(session.periodAvg)} s`, windText(session)];
  if (session.weatherCondition) parts.push(WEATHER_EMOJI[session.weatherCondition]);
  if (opts.maxCoef !== null) parts.push(`coef ${opts.maxCoef}`);

  return {
    title: `Demain ${session.startStr} · ${formatScore(session.globalScore)}/10 — ${qualifier(session.globalScore)}`,
    body: parts.join(' · '),
    icon: ICON,
    badge: BADGE,
    tag: 'surf-daily',
    ...(opts.imageUrl ? { image: opts.imageUrl } : {}),
    data: {
      url: '/',
    },
  };
}

// Alerte tempête (tag distinct : ne remplace pas la notification surf du jour)
export function formatStormNotification(storm: StormDay): NotificationPayload {
  const coef = storm.maxCoef === null ? 'coef inconnu' : `coef ${storm.maxCoef}`;
  return {
    title: `⚠️ Alerte tempête · ${formatDateShortFr(storm.date)}`,
    body:
      `Mer ${decimal(storm.waveMax)} m · ` +
      `vent ${Math.round(storm.windMax)} km/h, rafales ${Math.round(storm.gustMax)} · ` +
      coef,
    icon: ICON,
    badge: BADGE,
    tag: 'storm-alert',
    requireInteraction: true,
    data: {
      url: '/',
    },
  };
}

// Notifications d'un abonné : l'alerte tempête d'abord, puis la meilleure session de
// demain. Sur des marées de secours, les sessions sont fictives : pas de notification surf.
export function planNotifications({
  storm,
  bestSession,
  tidesReliable,
  maxCoef,
  imageUrl,
}: {
  storm: StormDay | null;
  bestSession: SessionScore | null;
  tidesReliable: boolean;
  maxCoef: number | null;
  imageUrl?: string;
}): NotificationPayload[] {
  const notifications: NotificationPayload[] = [];
  if (storm) notifications.push(formatStormNotification(storm));
  if (bestSession && tidesReliable) {
    notifications.push(formatSurfNotification(bestSession, { maxCoef, imageUrl }));
  }
  return notifications;
}
