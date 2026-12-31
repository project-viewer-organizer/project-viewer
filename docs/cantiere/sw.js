// App di cantiere: conserva i file dell'app, così si apre anche senza rete. I dati del cantiere non passano di qui.
const VERSIONE = 'cantiere-0.9.0';
const FILE = ["./", "cantiere.css", "cantiere.js", "giro.js", "giro_vista.js", "guida.js", "guida/casa.jpg", "guida/misura.jpg", "guida/segnala.jpg", "guida/lista.jpg", "guida/giornale.jpg", "guida/modello.jpg", "guida/manda.jpg", "guida/sicurezza.jpg", "guida/giro.jpg", "guida/strutture.jpg", "guida/sincro.jpg", "guida/subito.jpg", "hseq.js", "i18n.js", "icona-180.png", "icona-192.png", "icona-512.png", "ifc/app.js", "ifc/index.html", "ifc/lib/OrbitControls.js", "ifc/lib/PointerLockControls.js", "ifc/lib/RoomEnvironment.js", "ifc/lib/bvh.js", "ifc/lib/postfx.js", "ifc/lib/three.module.min.js", "ifc/lib/web-ifc-api.js", "ifc/lib/web-ifc.wasm", "ifc/mobile.css", "ifc/mobile.js", "index.html", "lib/jszip.min.js", "lib/pdfjs/pdf.min.js", "lib/pdfjs/pdf.worker.min.js", "lib/xlsx.full.min.js", "manifest.webmanifest", "sicurezza.js", "sincro.js"];
self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSIONE).then((c) => c.addAll(FILE.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('cantiere-') && n !== VERSIONE).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || /\.(pvc|mp4)$/.test(u.pathname)) return;
  e.respondWith(caches.open(VERSIONE).then((c) => c.match(e.request, { ignoreSearch: true })).then((m) => m || fetch(e.request)));
});
