const cacheName = 'taxiapp-shell-v8';
const shell = ['./','./index.html','./pasajeros.html','./conductor.html','./manifest.webmanifest','./conductor.webmanifest','./icon192.png','./icon512.png','./live.js','./navigation.mjs','./shift.mjs','./trip.js','./rides.css'];
self.addEventListener('install', event => event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(shell))));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('taxiapp-') && key !== cacheName).map(key => caches.delete(key))))));
self.addEventListener('fetch', event => {
 if (event.request.method === 'GET' && shell.some(path => new URL(path,self.registration.scope).href === event.request.url)) {
  event.respondWith(fetch(event.request).catch(() => caches.match(event.request)));
 }
});
self.addEventListener('push', event => {
 const kind = event.data?.json()?.data?.kind;
 if (!['booking','status'].includes(kind)) return;
 const driver = kind === 'booking';
 event.waitUntil(self.registration.showNotification('TaxiApp Canelones', {
  body: driver ? 'Nueva reserva en la central.' : 'Tu reserva tiene una actualización.',
  icon:'./icon192.png',data:{page:driver ? 'conductor.html' : 'pasajeros.html'}
 }));
});
self.addEventListener('notificationclick', event => {
 event.notification.close();
 const page = event.notification.data?.page === 'conductor.html' ? 'conductor.html' : 'pasajeros.html';
 event.waitUntil(clients.openWindow(new URL(page,self.registration.scope).href));
});
