const CACHE = 'asistencia-qr-v1';
const ARCHIVOS = ['./index.html', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', function(event){
  event.waitUntil(
    caches.open(CACHE).then(function(cache){ return cache.addAll(ARCHIVOS); })
  );
  self.skipWaiting();
});

self.addEventListener('activate', function(event){
  event.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.filter(function(k){ return k !== CACHE; }).map(function(k){ return caches.delete(k); }));
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', function(event){
  // Solo cachea el shell estático; las llamadas al Web App (POST) siempre van a la red
  if(event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then(function(resp){
      return resp || fetch(event.request);
    })
  );
});
