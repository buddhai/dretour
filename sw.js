/* 드투어 DRÉTOUR — 오프라인 껍데기 캐시 (네트워크 우선, 실패 시 캐시) */
var CACHE = 'dretour-v10';
var ASSETS = ['./', './index.html', './styles.css', './supabase-sync.js', './shops.js', './app.js', './manifest.json', './icon.svg',
  './assets/sketch_meta.json', './assets/veil_neutral.png'];
['aline','bell','mermaid','semimermaid','slim','empire'].forEach(function (k) {
  ASSETS.push('./assets/sketch_' + k + '.png');
  ASSETS.push('./assets/chip_' + k + '.png');
  ASSETS.push('./assets/card_' + k + '.png');
});

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).then(function (res) {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
      return res;
    }).catch(function () {
      return caches.match(e.request).then(function (hit) { return hit || caches.match('./index.html'); });
    })
  );
});
