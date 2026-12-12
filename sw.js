/* Keep only this app's static shell. Supabase and OAuth requests never enter
   Cache Storage. A new worker takes over after the old app's tabs close. */
const CACHE = 'dretour-v21';
const root = self.registration.scope;
const paths = [
  'index.html','styles.css?v=21','app.js?v=21','shops.js?v=21','supabase-sync.js?v=21',
  'vendor/supabase-2.120.0.js','manifest.json','icon.svg','icon-192.png','icon-512.png',
  'assets/veil_neutral.png',
  ...['aline','bell','mermaid','semimermaid','slim','empire'].map(k=>'assets/card_'+k+'.png'),
  ...['bridge','dress-2d-refined','ink','studio','master-surfaces','pencil','skirt-geometry'].map(k=>'v050/'+k+'.mjs')
];
const assets = new Set(paths.map(p=>new URL(p,root).href));
const entry = new URL('index.html',root).href;

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache =>
    cache.addAll([...assets].map(url => new Request(url,{cache:'reload'})))));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(name => /^dretour-v\d+$/.test(name) && name !== CACHE)
    .map(name => caches.delete(name)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(root) || req.headers.has('authorization')) return;
  const url = new URL(req.url);
  const doc = req.mode === 'navigate' && [root,entry].includes(url.origin + url.pathname);
  const key = doc ? entry : req.url;
  if (!assets.has(key)) return;
  event.respondWith(caches.open(CACHE).then(async cache =>
    (await cache.match(key)) || fetch(req)));
});
