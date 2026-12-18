self.addEventListener('push', (event) => {
  let data = {
    title: 'แจ้งเตือนระบบฝึกงาน',
    body: '',
    url: '/',
    icon: '/ctc-logo.png',
    badge: '/ctc-logo.png',
    tag: 'ctc-internship',
    timestamp: Date.now(),
    actions: [
      { action: 'open', title: 'ดูรายละเอียด' },
      { action: 'dismiss', title: 'ปิด' },
    ],
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      data = { ...data, ...parsed };
    } catch (_err) {
      data.body = event.data.text();
    }
  }

  const showAndNotify = Promise.all([
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: data.icon || '/ctc-logo.png',
      badge: data.badge || '/ctc-logo.png',
      tag: data.tag || 'ctc-internship',
      renotify: true,
      timestamp: data.timestamp || Date.now(),
      vibrate: [100, 50, 100],
      actions: data.actions || [
        { action: 'open', title: 'ดูรายละเอียด' },
        { action: 'dismiss', title: 'ปิด' },
      ],
      requireInteraction: false,
      data: { url: data.url || '/' },
    }),
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.startsWith(self.location.origin)) {
          client.postMessage({ type: 'PUSH_RECEIVED', payload: data });
        }
      }
    }),
  ]);

  event.waitUntil(showAndNotify);
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.action === 'dismiss') {
    return;
  }

  const targetUrl = new URL(event.notification.data?.url || '/', self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
          if ('navigate' in client) {
            return client.navigate(targetUrl).then((c) => (c ? c.focus() : client.focus()));
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
