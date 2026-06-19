var CACHE = 'abalanina-v1';

var APP_SHELL = [
  '/usager/',
  '/usager/usager.css',
  '/shared/js/supabase.js',
  '/shared/js/store.js',
  '/shared/js/constants.js',
  '/shared/js/date-utils.js',
  '/usager/js/auth.js',
  '/usager/js/geoloc.js',
  '/usager/js/itinerary.js',
  '/usager/js/timetable.js',
  '/usager/js/reservation.js',
  '/usager/js/main.js'
];

self.addEventListener('install', function(event) {
  event.waitUntil(
    caches.open(CACHE).then(function(cache) {
      return cache.addAll(APP_SHELL);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', function(event) {
  event.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(
        keys.filter(function(k) { return k !== CACHE; })
            .map(function(k) { return caches.delete(k); })
      );
    })
  );
  self.clients.claim();
});

// Cache-first pour les fichiers statiques, network-first pour l'API Supabase
self.addEventListener('fetch', function(event) {
  if (event.request.method !== 'GET') return;

  var url = event.request.url;

  // Requêtes Supabase : toujours réseau d'abord
  if (url.indexOf('supabase.co') >= 0) {
    event.respondWith(
      fetch(event.request).catch(function() {
        return caches.match(event.request);
      })
    );
    return;
  }

  // Ressources statiques : cache d'abord
  event.respondWith(
    caches.match(event.request).then(function(cached) {
      return cached || fetch(event.request).then(function(response) {
        // Mettre en cache les nouvelles ressources statiques
        if (response.ok && response.type === 'basic') {
          var clone = response.clone();
          caches.open(CACHE).then(function(cache) { cache.put(event.request, clone); });
        }
        return response;
      });
    })
  );
});
