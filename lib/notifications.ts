import webpush from 'web-push';
import { isExpiredPushStatus } from './push-subscriptions';
import type { StormDay } from './storm';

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

// Formater le message de notification surf (appelé seulement si une session
// atteint les critères de l'abonné)
export function formatSurfNotification(bestSession: {
  startStr: string;
  endStr: string;
  globalScore: number;
  waveAvg: number;
  windComment: string;
}): NotificationPayload {
  const stars =
    bestSession.globalScore >= 9 ? '⭐⭐⭐⭐' :
    bestSession.globalScore >= 7 ? '⭐⭐⭐' :
    bestSession.globalScore >= 5 ? '⭐⭐' : '⭐';

  return {
    title: `Surf Demain: ${stars} ${bestSession.globalScore}/10`,
    body: `${bestSession.startStr}-${bestSession.endStr} | 🌊 ${bestSession.waveAvg}m | ${bestSession.windComment}`,
    icon: '/icons/icon-192.svg',
    badge: '/icons/icon-192.svg',
    tag: 'surf-daily',
    data: {
      url: '/',
    },
  };
}

type SurfSession = Parameters<typeof formatSurfNotification>[0];

// Formater l'alerte tempête (tag distinct : ne remplace pas la notification surf du jour)
export function formatStormNotification(storm: StormDay): NotificationPayload {
  const coef = storm.maxCoef === null ? 'coef inconnu' : `coef ${storm.maxCoef}`;
  return {
    title: `⚠️ ALERTE TEMPÊTE - ${storm.dateFormatted}`,
    body:
      `Conditions dangereuses prévues ! ` +
      `🌊 ${storm.waveMax.toFixed(1)}m | ` +
      `💨 ${Math.round(storm.windMax)} km/h (rafales ${Math.round(storm.gustMax)}) | ` +
      `🌙 ${coef}`,
    icon: '/icons/icon-192.svg',
    badge: '/icons/icon-192.svg',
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
}: {
  storm: StormDay | null;
  bestSession: SurfSession | null;
  tidesReliable: boolean;
}): NotificationPayload[] {
  const notifications: NotificationPayload[] = [];
  if (storm) notifications.push(formatStormNotification(storm));
  if (bestSession && tidesReliable) notifications.push(formatSurfNotification(bestSession));
  return notifications;
}
