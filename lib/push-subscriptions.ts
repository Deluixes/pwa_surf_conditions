import { createHash } from 'crypto';
import { sanitizePrefs, DEFAULT_NOTIFICATION_PREFS, type NotificationPrefs } from './preferences';
import type { PushSubscription } from './notifications';

export const SUBSCRIPTIONS_SET = 'push:subscriptions';

// Services push des navigateurs (Chrome/Android/Edge Chromium, Safari, Firefox, Edge/WNS)
const PUSH_HOSTS = ['googleapis.com', 'push.apple.com', 'push.services.mozilla.com', 'notify.windows.com'];
const MAX_ENDPOINT_LENGTH = 1024;
const MAX_KEY_LENGTH = 256;

export interface StoredRecord {
  subscription: PushSubscription;
  prefs: NotificationPrefs;
}

// Clé Redis d'un abonnement : SHA-256 de l'endpoint complet.
// (L'ancienne clé, base64 tronqué à 24 octets, était identique pour tous les
// abonnés d'un même service push.)
export function subscriptionKey(endpoint: string): string {
  return `push:${createHash('sha256').update(endpoint).digest('hex')}`;
}

function isPushHost(hostname: string): boolean {
  return PUSH_HOSTS.some((h) => hostname === h || hostname.endsWith(`.${h}`));
}

function isShortString(v: unknown, max: number): v is string {
  return typeof v === 'string' && v.length > 0 && v.length <= max;
}

// Valide un abonnement venu du navigateur ; ne garde que endpoint et keys.
// Refuse tout endpoint hors des services push connus : le cron y enverrait un POST.
export function validateSubscription(raw: unknown): PushSubscription | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { endpoint, keys } = raw as { endpoint?: unknown; keys?: unknown };

  if (!isShortString(endpoint, MAX_ENDPOINT_LENGTH)) return null;
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || !isPushHost(url.hostname)) return null;

  if (typeof keys !== 'object' || keys === null) return null;
  const { p256dh, auth } = keys as { p256dh?: unknown; auth?: unknown };
  if (!isShortString(p256dh, MAX_KEY_LENGTH) || !isShortString(auth, MAX_KEY_LENGTH)) return null;

  return { endpoint, keys: { p256dh, auth } };
}

// Lit un enregistrement Redis : nouveau format { subscription, prefs } ou
// ancien format (abonnement brut, sans préférences).
export function parseStoredRecord(
  raw: unknown
): (StoredRecord & { legacy: boolean }) | null {
  if (typeof raw !== 'object' || raw === null) return null;

  if ('subscription' in raw) {
    const r = raw as { subscription: unknown; prefs?: unknown };
    const subscription = validateSubscription(r.subscription);
    return subscription ? { subscription, prefs: sanitizePrefs(r.prefs), legacy: false } : null;
  }

  const subscription = validateSubscription(raw);
  return subscription ? { subscription, prefs: DEFAULT_NOTIFICATION_PREFS, legacy: true } : null;
}

// Statuts par lesquels un service push signale un abonnement définitivement mort
export function isExpiredPushStatus(statusCode: number | undefined): boolean {
  return statusCode === 404 || statusCode === 410;
}
