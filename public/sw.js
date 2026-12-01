// Service Worker pour Surf Capbreton PWA

const CACHE_NAME = 'surf-capbreton-v2';
const urlsToCache = [
  '/',
  '/settings',
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/badge-96.png',
];

// Installation
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(urlsToCache);
    })
  );
  self.skipWaiting();
});

// Activation
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// Fetch - Network first, fallback to cache
self.addEventListener('fetch', (event) => {
  // Ne pas intercepter les appels API
  if (event.request.url.includes('/api/')) {
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        // Mettre en cache la réponse
        if (response.status === 200) {
          const responseClone = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone);
          });
        }
        return response;
      })
      .catch(() => {
        // Fallback au cache
        return caches.match(event.request);
      })
  );
});

// Push notifications
self.addEventListener('push', (event) => {
  let data = {
    title: 'Surf Capbreton',
    body: 'Nouvelle notification',
    icon: '/icons/icon-192.png',
    badge: '/icons/badge-96.png',
  };

  if (event.data) {
    try {
      data = { ...data, ...event.data.json() };
    } catch {
      // Invalid push data, use defaults
    }
  }

  const options = {
    body: data.body,
    icon: data.icon || '/icons/icon-192.png',
    badge: data.badge || '/icons/badge-96.png',
    // Grande image (Android) ; absente : notification en texte seul
    ...(data.image ? { image: data.image } : {}),
    tag: data.tag || 'surf-notification',
    requireInteraction: data.requireInteraction === true,
    vibrate: [200, 100, 200],
    data: data.data || { url: '/' },
    actions: [
      {
        action: 'open',
        title: 'Voir les prévisions',
      },
    ],
  };

  event.waitUntil(self.registration.showNotification(data.title, options));
});

// Le navigateur a renouvelé l'abonnement : prévenir le serveur, qui reprend les
// préférences de l'ancien abonnement (le service worker n'a pas accès au localStorage)
self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil(
    (async () => {
      const oldSubscription = event.oldSubscription;
      let newSubscription = event.newSubscription;
      if (!newSubscription && oldSubscription && oldSubscription.options) {
        newSubscription = await self.registration.pushManager.subscribe(oldSubscription.options);
      }
      if (!newSubscription) return;

      await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subscription: newSubscription.toJSON(),
          oldEndpoint: oldSubscription ? oldSubscription.endpoint : undefined,
        }),
      });
    })()
  );
});

// Click sur notification
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const urlToOpen = event.notification.data?.url || '/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      // Chercher une fenêtre déjà ouverte
      for (const client of windowClients) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          client.navigate(urlToOpen);
          return client.focus();
        }
      }
      // Ouvrir une nouvelle fenêtre
      if (clients.openWindow) {
        return clients.openWindow(urlToOpen);
      }
    })
  );
});
