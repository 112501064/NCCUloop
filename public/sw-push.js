/* Service Worker notification click handler for LOOP NCCU PWA */
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const payload = (event.notification && event.notification.data) || {};

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      try {
        const channel = new BroadcastChannel('nccu_loop_push_nav');
        channel.postMessage(payload);
        channel.close();
      } catch {
        // Ignore BroadcastChannel unavailability
      }

      for (const client of clientList) {
        if ('focus' in client) {
          client.focus();
          client.postMessage({ type: 'NCCU_LOOP_PUSH_NAV', payload });
          return;
        }
      }

      const params = new URLSearchParams();
      if (payload.tab) params.set('pushTab', String(payload.tab));
      if (payload.orderId) params.set('pushOrderId', String(payload.orderId));
      if (payload.taskId) params.set('pushTaskId', String(payload.taskId));
      const targetUrl = params.toString() ? `/?${params.toString()}` : '/';
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
