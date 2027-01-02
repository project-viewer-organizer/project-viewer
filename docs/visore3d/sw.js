// Visore 3D: conserva i file del programma, così si apre anche senza rete. I modelli aperti non passano di qui.
const VERSIONE = 'visore3d-1.3.0';
const FILE = ['./', 'index.html', 'visore.js', 'lettore_ifc.js', 'recenti.js', 'sezioni.js', 'manifest.webmanifest', 'icona-180.png', 'icona-192.png', 'icona-512.png', 'esempi/palazzina.txt', 'lib/OrbitControls.js', 'lib/three.module.min.js', 'lib/web-ifc-api.js', 'lib/web-ifc.wasm'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSIONE).then((c) => c.addAll(FILE.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('visore3d-') && n !== VERSIONE).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSIONE).then((c) => c.match(e.request, { ignoreSearch: true })).then((m) => m || fetch(e.request)));
});
