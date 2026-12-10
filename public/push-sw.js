/* PortAlad Web Push & Notification Click Handler */

self.addEventListener('push', (event) => {
  let payload = {
    title: 'Nouvelle réalisation PortAlad',
    body: 'Une nouvelle réalisation vient d’être publiée sur la vitrine. Voulez-vous voir la nouvelle publication ?',
    url: '/#clients-servis',
    artworkId: null,
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === 'object') {
        payload = {
          title:
            typeof parsed.title === 'string' && parsed.title.trim()
              ? parsed.title.trim()
              : payload.title,
          body:
            typeof parsed.body === 'string' && parsed.body.trim()
              ? parsed.body.trim()
              : payload.body,
          url:
            typeof parsed.url === 'string' && parsed.url.trim()
              ? parsed.url.trim()
              : payload.url,
          artworkId: parsed.artworkId || null,
        };
      }
    } catch {
      try {
        const text = event.data.text();
        if (text && text.trim()) {
          payload.body = text.trim();
        }
      } catch {
        // Use default payload
      }
    }
  }

  const options = {
    body: payload.body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: payload.artworkId
      ? `portalad-artwork-${payload.artworkId}`
      : 'portalad-new-artwork',
    renotify: true,
    requireInteraction: true,
    vibrate: [120, 60, 120],
    data: {
      url: payload.url,
      artworkId: payload.artworkId,
    },
    actions: [
      { action: 'view', title: 'Voir la publication' },
      { action: 'dismiss', title: 'Plus tard' },
    ],
  };

  event.waitUntil(self.registration.showNotification(payload.title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'dismiss') {
    return;
  }

  const data = event.notification.data || {};
  const targetUrl =
    typeof data.url === 'string' && data.url ? data.url : '/#clients-servis';

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((windowClients) => {
        for (const client of windowClients) {
          if (client.url.startsWith(self.location.origin)) {
            if ('focus' in client) {
              client.focus();
            }
            client.postMessage({
              type: 'PORTALAD_OPEN_VITRINE',
              artworkId: data.artworkId || null,
            });
            return;
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      })
  );
});
