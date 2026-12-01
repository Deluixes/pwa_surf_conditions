import webpush from 'web-push';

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
    const err = error as { statusCode?: number };
    if (err.statusCode === 410) {
      // Subscription expirée, à supprimer
      return { success: false, expired: true };
    }
    return { success: false };
  }
}

// Envoyer à plusieurs subscriptions
export async function sendPushToAll(
  subscriptions: PushSubscription[],
  payload: NotificationPayload
): Promise<{ success: number; failed: number; expiredEndpoints: string[] }> {
  const results = await Promise.all(
    subscriptions.map(async (sub) => ({
      endpoint: sub.endpoint,
      result: await sendPushNotification(sub, payload),
    }))
  );

  return {
    success: results.filter((r) => r.result.success).length,
    failed: results.filter((r) => !r.result.success).length,
    expiredEndpoints: results
      .filter((r) => r.result.expired)
      .map((r) => r.endpoint),
  };
}

// Formater le message de notification surf
export function formatSurfNotification(
  bestSession: {
    startStr: string;
    endStr: string;
    globalScore: number;
    waveAvg: number;
    windComment: string;
  } | null
): NotificationPayload {
  if (!bestSession) {
    return {
      title: 'Surf Demain',
      body: 'Pas de session favorable demain',
      icon: '/icons/icon-192.svg',
      badge: '/icons/icon-192.svg',
      tag: 'surf-daily',
    };
  }

  const stars =
    bestSession.globalScore >= 9 ? '⭐⭐⭐⭐' :
    bestSession.globalScore >= 7 ? '⭐⭐⭐' :
    bestSession.globalScore >= 5 ? '⭐⭐' : '⭐';

  return {
    title: `Surf Demain: ${stars} ${bestSession.globalScore}/10`,
    body: `${bestSession.startStr}-${bestSession.endStr} | 🌊 ${bestSession.waveAvg}m | ${bestSession.windComment}`,
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: 'surf-daily',
    data: {
      url: '/',
    },
  };
}

// Formater l'alerte tempête (tag distinct : ne remplace pas la notification surf du jour)
export function formatStormNotification(storm: {
  dateFormatted: string;
  waveMax: number;
  windMax: number;
  maxCoef: number;
}): NotificationPayload {
  return {
    title: `⚠️ ALERTE TEMPÊTE - ${storm.dateFormatted}`,
    body:
      `Conditions dangereuses prévues ! ` +
      `🌊 ${storm.waveMax.toFixed(1)}m | ` +
      `💨 ${Math.round(storm.windMax)} km/h | ` +
      `🌙 coef ${storm.maxCoef}`,
    icon: '/icons/icon-192.svg',
    badge: '/icons/icon-192.svg',
    tag: 'storm-alert',
    requireInteraction: true,
    data: {
      url: '/',
    },
  };
}
