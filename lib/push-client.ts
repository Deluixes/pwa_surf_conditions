// Abonnement push côté navigateur. À n'appeler que dans du code client.
import type { NotificationPrefs } from './preferences';

// Clé VAPID publique (base64url) -> octets, forme acceptée par tous les navigateurs
function vapidKeyToBuffer(base64Url: string): ArrayBuffer {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const raw = atob((base64Url + padding).replace(/-/g, '+').replace(/_/g, '/'));
  const buffer = new ArrayBuffer(raw.length);
  const view = new Uint8Array(buffer);
  for (let i = 0; i < raw.length; i++) view[i] = raw.charCodeAt(i);
  return buffer;
}

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

// Crée l'abonnement si besoin, puis l'envoie au serveur avec les préférences.
// Appelé à chaque ouverture de l'appli : le serveur a toujours l'endpoint courant.
export async function syncPushSubscription(prefs: NotificationPrefs): Promise<void> {
  if (!isPushSupported() || Notification.permission !== 'granted') return;

  const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!vapidKey) throw new Error('Clé VAPID publique non configurée');

  const registration = await navigator.serviceWorker.ready;
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: vapidKeyToBuffer(vapidKey),
    }));

  const res = await fetch('/api/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ subscription: subscription.toJSON(), prefs }),
  });
  if (!res.ok) throw new Error(`Abonnement refusé par le serveur (${res.status})`);
}

// Retire l'abonnement du serveur puis du navigateur
export async function removePushSubscription(): Promise<void> {
  if (!isPushSupported()) return;

  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription) return;

  const res = await fetch('/api/subscribe', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ endpoint: subscription.endpoint }),
  });
  if (!res.ok) throw new Error(`Désabonnement refusé par le serveur (${res.status})`);
  await subscription.unsubscribe();
}
