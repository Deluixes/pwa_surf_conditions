'use client';

import { useEffect } from 'react';
import { readStoredPreferences } from '@/hooks/usePreferences';
import { toNotificationPrefs } from '@/lib/preferences';
import { syncPushSubscription } from '@/lib/push-client';

export default function ServiceWorkerRegister() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    navigator.serviceWorker
      .register('/sw.js')
      .then(() => {
        // Renvoyer l'abonnement à chaque ouverture : le serveur garde l'endpoint
        // courant et les préférences à jour
        const prefs = readStoredPreferences();
        if (prefs.notificationsEnabled) {
          return syncPushSubscription(toNotificationPrefs(prefs));
        }
      })
      .catch((error) => {
        console.error('Service worker / abonnement push :', error);
      });
  }, []);

  return null;
}
