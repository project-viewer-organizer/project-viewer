// App di cantiere 0.11.0 (31/12/2026) - PVM-FEE-AI, programma privato.
// Il link contiene dove sta il pacchetto e la chiave (dopo il #, quindi il sito non li riceve mai). Il cantiere resta sul
// dispositivo e si lavora senza rete; misure e segnalazioni tornano in ufficio come proposte, in un file cifrato.
'use strict';
const $ = (id) => document.getElementById(id);
const el = (tag, attr = {}, ...figli) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attr)) { if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else if (k.startsWith('on') || k === 'value') e[k] = v; else if (v != null && v !== false) e.setAttribute(k, v); }
  e.append(...figli.flat().filter((f) => f != null && f !== false)); return e;
};
const grande = (classe, t, s, fn) => el('button', { class: 'grande ' + classe, onclick: fn }, t, el('small', { text: s }));
const bottone = (t, fn, classe = '') => el('button', { class: 'b ' + classe, text: t, onclick: fn });
const riga = (a, b) => el('div', { class: 'r' }, el('span', { text: a }), el('span', { text: b }));
const num = (x) => (+x).toLocaleString('it-IT', { maximumFractionDigits: 3 });
const quanti = (n, uno, molti) => `${n.toLocaleString('it-IT')} ${n === 1 ? uno : molti}`;
const itData = (d) => (d ? d.split('-').reverse().join('/') : '');
const iso = (d = new Date()) => { const p = (n) => String(Math.abs(n)).padStart(2, '0'), z = -d.getTimezoneOffset(); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}${z < 0 ? '-' : '+'}${p(Math.trunc(z / 60))}:${p(z % 60)}`; };
const oggi = () => iso().slice(0, 10);
let tMsg = 0;
function avvisa(t, durata = 4000) { const m = $('messaggio'); m.textContent = t; m.style.display = t ? 'block' : 'none'; clearTimeout(tMsg); if (durata) tMsg = setTimeout(() => { m.style.display = 'none'; }, durata); }

// ---------------------------------------------------------------- archivio sul dispositivo
const DB = (() => {
  let d = null;
  const apri = () => (d ??= new Promise((ok, no) => {
    const r = indexedDB.open('cantiere', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('cantieri', { keyPath: 'id' }); r.result.createObjectStore('rilievi', { keyPath: 'id' }).createIndex('cantiere', 'cantiere'); };
    r.onsuccess = () => ok(r.result); r.onerror = () => { d = null; no(r.error); };
  }));
  const fai = async (dove, modo, fn) => { const t = (await apri()).transaction(dove, modo), r = fn(t.objectStore(dove)); return new Promise((ok, no) => { t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(t.error || new Error('Scrittura interrotta')); }); };
  return { tutti: (s) => fai(s, 'readonly', (o) => o.getAll()), metti: (s, x) => fai(s, 'readwrite', (o) => { for (const y of [].concat(x)) o.put(y); }), togli: (s, id) => fai(s, 'readwrite', (o) => { o.delete(id); }),
    rilievi: (c) => fai('rilievi', 'readonly', (o) => o.index('cantiere').getAll(c)) };
})();

// ---------------------------------------------------------------- pacchetto cifrato
const b64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const testoB = (s) => new TextEncoder().encode(s);
const chiaveDi = (k) => crypto.subtle.importKey('raw', b64(k), 'AES-GCM', false, ['encrypt', 'decrypt']);
const esa = async (b) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map((x) => x.toString(16).padStart(2, '0')).join('');
async function decifra(buf, k) {
  const b = new Uint8Array(buf), sigla = new TextDecoder().decode(b.subarray(0, 4));
  if (sigla !== 'PVC1') throw new Error('Il file ricevuto non è un cantiere. Chiedi in ufficio di rimandare il link.');
  try { return await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(4, 16), additionalData: testoB('PVC1') }, await chiaveDi(k), b.subarray(16)); }
  catch (e) { throw new Error('Il link è incompleto o non corrisponde a questo cantiere. Chiedi in ufficio di rimandarlo.'); }
}
async function installa(buf, k, url, piu = {}) {
  const zip = await JSZip.loadAsync(await decifra(buf, k)), leggi = (f) => zip.file(f).async('string');
  const man = JSON.parse(await leggi('manifesto.json'));
  if (!/^pvm-cantiere\/0\./.test(man.formato)) throw new Error('Questo cantiere è stato preparato con una versione più recente: ricarica l\'app.');
  const c = { id: man.id, man, k, url, ...piu, dati: JSON.parse(await leggi('cantiere.json')), ifc: await zip.file('modello.ifc').async('blob'), tavole: [], ricevuto: iso() };
  for (const t of man.tavole || []) c.tavole.push({ nome: t.nome, blob: new Blob([await zip.file(t.file).async('arraybuffer')], { type: 'application/pdf' }) });
  await DB.metti('cantieri', c); try { await navigator.storage?.persist?.(); } catch (e) { /* facoltativo */ }
  return c;
}
// i link di Dropbox aprono una pagina: lo stesso indirizzo su dl.dropboxusercontent.com dà il file
function diretto(url) { const u = new URL(url); if (/^(www\.)?dropbox\.com$/.test(u.hostname)) { u.hostname = 'dl.dropboxusercontent.com'; u.searchParams.delete('dl'); u.searchParams.delete('raw'); } return u.href; }
function scaricabile(url) { const u = new URL(url); if (/^(www\.)?dropbox\.com$/.test(u.hostname)) u.searchParams.set('dl', '1'); return u.href; }
async function scarica(url) {
  let r; try { r = await fetch(diretto(url), { cache: 'no-store', credentials: 'omit' }); } catch (e) { throw new Error('Non riesco a scaricare il cantiere. Controlla la rete e riprova.'); }
  if (!r.ok) throw new Error('Il cantiere non è più a questo indirizzo. Chiedi in ufficio un nuovo link.');
  const tot = +r.headers.get('content-length') || 0, pezzi = []; let n = 0; const l = r.body.getReader();
  for (;;) { const { done, value } = await l.read(); if (done) break; pezzi.push(value); n += value.length; const s = $('stato'); if (s) s.textContent = tot ? `${Math.min(100, Math.round(100 * n / tot))} %` : `${num((n / 1e6).toFixed(1))} MB`; }
  return new Blob(pezzi).arrayBuffer();
}

// ---------------------------------------------------------------- stato
let C = null, R = [], V = null, telaio = null, modo = '', scelto = null;      // cantiere, rilievi, comandi del modello, schermata
const daMandare = () => R.filter((r) => r.stato === 'da_mandare');
const nomeUtente = () => localStorage.getItem('cantiere-nome') || '';
const tipoDi = { misura: 'a misura', corpo: 'a corpo', compreso: 'compreso in altra voce', senza: 'senza voce di computo' };
const nomeVoce = (n) => { const v = C.dati.voci[n]; return v ? `${v.codice || n}${v.descr ? ' · ' + v.descr.replace(/^(?:[A-Z]?[\d.]+\s*)?[^a-z–]{4,}–\s*/, '') : ''}` : 'Voce ' + n; };
const bello = (n) => n.replace(/^(?:(?:ARC|STR|COR|HVAC|ELE|GAS|IDR|ANT|EST|ACS|SPC|OC|RAF|CIV|STA|PE)-)+/, '');       // via le sigle di disciplina davanti al nome
const breve = (t, n = 110) => (t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '') + '…' : t);
const codiciCorpo = (e) => e.ac || [];
// quanto risulta eseguito: ciò che arriva dall'ufficio, superato dalle misure prese qui dopo il pacchetto
function eseguito(guid, voce) {
  const e = guid ? C.dati.elementi[guid] : null; let pct = (guid ? e?.pct : C.dati.voci[voce]?.pct) || 0, data = e?.data || '', qui = false;
  for (const r of R) if (r.tipo === 'misura' && Date.parse(r.creato) > Date.parse(C.man.creato) && (guid ? r.guid?.includes(guid) : r.voce === voce) && r.data >= data) { pct = r.pct; data = r.data; qui = true; }
  return { pct, data, qui };
}
function eseguitoDi(guid) { const e = C.dati.elementi[guid]; return e?.t === 'corpo' ? codiciCorpo(e).map((v) => eseguito(null, v)).sort((a, b) => b.pct - a.pct)[0] : eseguito(guid); }

// ---------------------------------------------------------------- schermate
function schermata(titolo, sotto, ...figli) {
  modo = ''; $('cerca').hidden = $('tavole').hidden = true; $('vista3d').hidden = true; $('corpo').hidden = false; $('titolo').textContent = titolo; $('sotto').textContent = sotto || ''; $('indietro').hidden = !C || titolo === C.man.nome; $('indietro').onclick = casa;
  $('corpo').replaceChildren(...figli.flat().filter(Boolean)); $('corpo').scrollTop = 0;
}
const quando = (x) => { const t = iso(new Date(x)), g = t.slice(0, 10); return `${g === oggi() ? 'oggi' : itData(g)} alle ${t.slice(11, 16)}`; };
async function casa() {
  SYNC.adotta();
  R = (await DB.rilievi(C.id)).filter((r) => r.stato !== 'bozza').sort((a, b) => (a.creato < b.creato ? -1 : 1));
  const m = daMandare(), mis = m.filter((r) => r.tipo === 'misura').length, seg = m.filter((r) => ['nota', 'difetto', 'non_conformita', 'riparata'].includes(r.tipo)).length, gio = m.filter((r) => r.tipo === 'giornale').length, lis = m.filter((r) => r.tipo === 'lista').length, gir = m.filter((r) => r.tipo === 'giro').length, sic = m.filter((r) => ['ispezione', 'pericolo', 'risolto', 'audit'].includes(r.tipo)).length, eve = m.filter((r) => r.tipo === 'evento').length, per = m.filter((r) => r.tipo.startsWith('permesso')).length;
  schermata(C.man.nome, sottoCasa(),
    SYNC.attivo() ? SYNC.riquadro() : null,
    guidaVista() ? null : invitoGuida(),
    HSE.promemoria(),
    HSE.si() ? grande('s sub', HSE.t('Segnala subito'), HSE.t('infortunio, pericolo, quasi infortunio: tre tocchi'), segnalaSubito) : null,
    grande('', 'Misura', 'tocca l\'elemento e segna quanto è fatto', () => modello('misura')),
    grande('a', 'Segnala', 'nota, difetto o non conformità, con foto', () => modello('segnala')),
    C.dati.liste?.length ? grande('c', 'Controlla', 'lista di spunta della lavorazione', () => modello('controlla')) : null,
    arrestiVivi().length ? grande('w', 'Ok della Direzione Lavori', sottoArresti(), elencoArresti) : null,
    C.dati.giro ? grande('vi', 'Giro con foto', GIRO.sotto(), () => giro()) : null,
    MAC.L().length ? grande('c', MAC.t('Macchine'), MAC.sotto(), macchine) : null,
    PER.X() ? grande('s', PER.t('Permessi di lavoro'), PER.sotto(), permessi) : null,
    C.dati.sicurezza ? grande('s', 'Sicurezza', SIC.sotto(), () => sicurezza()) : null,
    grande('w', 'Giornale', 'presenze, lavori, materiali', () => giornale()),
    grande('w', C.tavole.length ? 'Modello e tavole' : 'Modello', 'guarda, cerca, prendi le distanze', () => modello('guarda')),
    SYNC.attivo() ? (SYNC.tolto() && m.length ? bottone('Manda come file', manda, 'v') : null) : m.length ? el('div', { class: 'box' }, el('b', { text: `Da mandare: ${quanti(m.length, 'rilievo', 'rilievi')}` }), el('p', { text: [mis && quanti(mis, 'misura', 'misure'), seg && quanti(seg, 'segnalazione', 'segnalazioni'), lis && quanti(lis, 'lista', 'liste'), gir && quanti(gir, 'giro con foto', 'giri con foto'), eve && quanti(eve, 'segnalazione subito', 'segnalazioni subito'), per && quanti(per, 'permesso di lavoro', 'permessi di lavoro'), sic && quanti(sic, 'rilievo di sicurezza', 'rilievi di sicurezza'), gio && quanti(gio, 'giornata', 'giornate')].filter(Boolean).join(', ') }),
      el('div', { class: 'due' }, bottone('Rivedi', elencoRilievi), bottone('Manda in ufficio', manda, 'v')))
      : R.length ? grande('w', 'Rilievi mandati', quanti(R.length, 'rilievo', 'rilievi'), elencoRilievi) : null, guidaVista() ? invitoGuida() : null);
}
// «senza rete» si promette solo quando anche i file dell'app sono tutti sul telefono
let salvata = 'no';
const frase = () => ({ no: 'resta in rete ancora un momento', si: 'va anche senza rete', mai: 'serve la rete' })[salvata];
const sottoCasa = () => `${C.man.impresa ? C.man.impresa + ' · ' : ''}preparato ${quando(C.man.creato)} · ${frase()}`.replace(/^p/, 'P');
async function preparaSenzaRete() {
  try {
    const g = await navigator.serviceWorker.register('sw.js');
    if (!g.active) await new Promise((ok, no) => { const w = g.installing || g.waiting; w.addEventListener('statechange', () => { if (w.state === 'activated') ok(); if (w.state === 'redundant') no(new Error('Scaricamento interrotto')); }); });
    salvata = 'si';
  } catch (e) { salvata = (await navigator.serviceWorker?.getRegistration().catch(() => null))?.active?.scriptURL === new URL('sw.js', location.href).href ? 'si' : 'mai'; }
  if (C && $('titolo').textContent === C.man.nome) $('sotto').textContent = sottoCasa();
}
const nomi = { misura: 'Misura', nota: 'Nota', difetto: 'Difetto', non_conformita: 'Non conformità', riparata: 'Riparata', giornale: 'Giornale', lista: 'Lista di spunta', ispezione: 'Ispezione di sicurezza', pericolo: 'Problema di sicurezza', risolto: 'Problema risolto', giro: 'Giro con foto', evento: 'Segnalazione', audit: 'Audit', permesso: 'Permesso di lavoro', permesso_fine: 'Fine di un permesso' };
function elencoRilievi() {
  schermata('I miei rilievi', C.man.nome, R.length ? R.slice().reverse().map((r) => el('div', { class: 'box' }, el('b', { text: `${nomi[r.tipo]}${r.tipo === 'misura' ? ` · ${num(r.pct)} %` : ''}` }),
    el('p', { text: r.tipo === 'evento' ? HSE.nome(r.categoria) + (r.anonima ? ', senza nome' : '') : r.elemento }), r.testo ? el('p', { text: r.testo }) : null, el('p', { text: `${quando(r.creato)}${r.foto.length ? ` · ${quanti(r.punti?.length ?? r.foto.length, 'foto', 'foto')}` : ''} · ${r.stato === 'mandato' ? 'mandato' : 'da mandare'}` }),
    r.stato === 'da_mandare' ? el('button', { class: 'b r', text: 'Togli', onclick: async (ev) => { const b = ev.currentTarget; if (b.dataset.ok) { await DB.togli('rilievi', r.id); R = R.filter((x) => x !== r); elencoRilievi(); } else { b.dataset.ok = 1; b.textContent = 'Tocca ancora per togliere'; } } }) : null))
    : el('p', { text: 'Ancora nessun rilievo.' }), daMandare().length ? (SYNC.attivo() && !SYNC.tolto() ? bottone('Sincronizza ora', () => { SYNC.schermo(); SYNC.vai(true); }, 'v') : bottone('Manda in ufficio', manda, 'v')) : null);
}

// ---------------------------------------------------------------- come si usa: la guida resta sul telefono, il filmato si vede con la rete
// in cima finché non la si apre una volta, poi in fondo
const guidaVista = () => !!localStorage.getItem('cantiere-guida');
const invitoGuida = () => grande('w g', 'Come si usa', GUIDA.film ? 'filmato e guida, passo per passo' : 'la guida, passo per passo', guida);
const minuti = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const tornaDallaGuida = () => (C ? casa() : location.reload());
function guida(aperto) {
  localStorage.setItem('cantiere-guida', '1'); const F = GUIDA.film;
  schermata('Come si usa', C?.man.nome, F ? grande('', 'Guarda il filmato', `${Math.round(F.alto.durata / 60)} minuti, con voce e sottotitoli`, () => filmato(0)) : null,
    GUIDA.capitoli.map((c, i) => el('details', { class: 'gui', open: c.id === aperto || null }, el('summary', {}, `${i + 1}. ${c.titolo}`), el('img', { src: `guida/${c.img}.jpg`, alt: '', loading: 'lazy' }), el('ol', {}, c.passi.map((t) => el('li', { text: t }))), el('b', { text: 'Da sapere' }), el('ul', {}, c.note.map((t) => el('li', { text: t }))),
      F && !c.nofilm ? bottone('Guardalo nel filmato', () => filmato(nelFilm().indexOf(c), c.id)) : null)));
  $('indietro').hidden = false; $('indietro').onclick = tornaDallaGuida;
}
const nelFilm = () => GUIDA.capitoli.filter((c) => !c.nofilm);      // `nofilm` in guida.js toglie dal filmato un capitolo aggiunto dopo il montaggio
function filmato(i, da) {                          // da: capitolo della guida a cui tornare
  if (!navigator.onLine) { avvisa('Il filmato si vede quando c\'è la rete. La guida qui sotto c\'è sempre.', 5000); return; }
  const f = innerWidth < 760 ? GUIDA.film.alto : GUIDA.film.largo, v = el('video', { src: `guida/${f.file}`, controls: '', playsinline: '', preload: 'metadata' });
  const vai = (k) => { v.currentTime = f.capitoli[k]; v.play().catch(() => { /* parte dal tasto del lettore */ }); $('corpo').scrollTop = 0; };
  const cap = nelFilm().map((c, k) => el('button', { class: 'voce', onclick: () => vai(k) }, el('span', {}, el('b', { text: c.titolo })), el('i', { text: minuti(f.capitoli[k]) })));
  v.onerror = () => avvisa('Il filmato non si apre: controlla la rete e riprova. La guida c\'è sempre.', 6000);
  v.ontimeupdate = () => { const k = f.capitoli.findLastIndex((t) => v.currentTime >= t - 0.2); cap.forEach((b, j) => b.classList.toggle('ora', j === k)); };
  schermata('Filmato', C?.man.nome, el('div', { class: 'film' }, v), cap); $('indietro').hidden = false; $('indietro').onclick = () => guida(da);
  if (i || da) v.addEventListener('loadedmetadata', () => vai(i), { once: true }); else v.play().catch(() => {});
}

// ---------------------------------------------------------------- tavole
function tavole() { schermata('Tavole', C.man.nome, C.tavole.map((t) => el('button', { class: 'voce', onclick: () => tavola(t) }, el('span', {}, el('b', { text: t.nome.replace(/\.pdf$/i, '').replace(/^.*?(?=TAV)/, '').replace(/_/g, ' ') }), el('small', { text: `${num((t.blob.size / 1e6).toFixed(1))} MB` })), el('i', { text: '›' })))); $('indietro').onclick = () => modello('guarda'); }
async function tavola(t) {
  schermata('Tavola', t.nome.replace(/\.pdf$/i, '').replace(/^.*?(?=TAV)/, '').replace(/_/g, ' ')); $('indietro').onclick = tavole;
  if (!window.pdfjsLib) { await new Promise((ok, no) => document.head.append(el('script', { src: 'lib/pdfjs/pdf.min.js', onload: ok, onerror: no }))); pdfjsLib.GlobalWorkerOptions.workerSrc = 'lib/pdfjs/pdf.worker.min.js'; }
  const doc = await pdfjsLib.getDocument({ data: await t.blob.arrayBuffer(), isEvalSupported: false }).promise; if ($('titolo').textContent !== 'Tavola') return;
  const box = el('div', { id: 'pagine' }), area = el('section', { style: 'position:relative;height:100%' }, box); let z = 1, giro = 0;
  $('corpo').hidden = true; $('vista3d').after(area); const chiudi = () => { area.remove(); doc.destroy(); tavole(); }; $('indietro').onclick = chiudi; area.style.flex = '1';
  async function disegna() {
    const mio = ++giro, cx = (box.scrollLeft + box.clientWidth / 2) / box.scrollWidth, cy = (box.scrollTop + box.clientHeight / 2) / box.scrollHeight, nuovi = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const p = await doc.getPage(i), v1 = p.getViewport({ scale: 1 }), L = (box.clientWidth - 16) * z, dpr = Math.min(window.devicePixelRatio || 1, Math.sqrt(16e6 / (L * L * v1.height / v1.width)));   // limite di memoria dei telefoni
      const v = p.getViewport({ scale: L * dpr / v1.width }), c = el('canvas', { width: Math.floor(v.width), height: Math.floor(v.height), style: `width:${L}px` });
      await p.render({ canvasContext: c.getContext('2d'), viewport: v }).promise; if (mio !== giro) return; nuovi.push(c);
    }
    box.replaceChildren(...nuovi); if (z > 1 || cx) { box.scrollLeft = cx * box.scrollWidth - box.clientWidth / 2; box.scrollTop = cy * box.scrollHeight - box.clientHeight / 2; }
  }
  const cambia = (f) => { const n = Math.min(8, Math.max(1, z * f)); if (n !== z) { z = n; disegna(); } };
  area.append(el('div', { class: 'zoom' }, el('button', { text: '+', 'aria-label': 'Ingrandisci', onclick: () => cambia(1.6) }), el('button', { text: '−', 'aria-label': 'Rimpicciolisci', onclick: () => cambia(1 / 1.6) })));
  let d0 = 0, k = 1; const dist = (e) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
  box.addEventListener('touchstart', (e) => { if (e.touches.length === 2) { d0 = dist(e); k = 1; } }, { passive: true });
  box.addEventListener('touchmove', (e) => { if (e.touches.length === 2 && d0) { e.preventDefault(); k = dist(e) / d0; } }, { passive: false });
  box.addEventListener('touchend', () => { if (d0) { d0 = 0; if (Math.abs(k - 1) > 0.1) cambia(k); } });
  disegna();
}

// ---------------------------------------------------------------- modello
window.PV = {                                      // ciò che il visore IFC chiede a chi lo contiene
  leggi: async () => { await inAscolto; return C.ifc.arrayBuffer(); }, elencoIFC: () => [],
  async condividiPNG(url, nome) { const b = await (await fetch(url)).blob(); await consegna(new File([b], nome.replace(/\.ifc$/i, '') + '.png', { type: 'image/png' })); },
};
$('tavole').onclick = tavole;
$('cerca').onclick = () => telaio.contentWindow.PVMODELLO.cerca();
window.PVCANTIERE = async (m, guid) => { await modello(m); mostraElemento(guid); };      // dalla scheda del viewer a Misura e Segnala
window.apriQuantita = (righe) => {                 // «Quantità del modello», sugli elementi visibili
  schermata('Quantità del modello', 'elementi visibili, lunghezze stimate', el('div', { id: 'quantita' }, el('table', {}, el('tr', {}, el('th', { text: 'Elementi' }), el('th', { text: 'Numero' }), el('th', { text: 'Lunghezza' })), righe.map((r) => el('tr', {}, el('td', { text: `${r.nome} (${r.disc})` }), el('td', { text: num(r.n) }), el('td', { text: r.lung ? num(r.lung.toFixed(1)) + ' m' : '' }))))));
  $('indietro').onclick = () => modello('guarda');
};
const COL = { senza: '#c9d1ce', fare: '#f3f5f4', parte: '#f0a02c', fatto: '#17a05e', corpo: '#8fb7d3' };
const TITOLI = { misura: ['Misura', 'tocca un elemento o cercalo'], segnala: ['Segnala', 'tocca l\'elemento interessato'], controlla: ['Controlla', 'tocca l\'elemento da controllare'], sicurezza: ['Dove è il problema?', 'tocca l\'elemento'], guarda: ['Modello', ''] };
async function modello(m) {
  modo = m; scelto = null; $('cerca').hidden = $('tavole').hidden = true; $('titolo').textContent = TITOLI[m][0]; $('sotto').textContent = TITOLI[m][1] || C.man.nome; $('indietro').hidden = false; $('indietro').onclick = () => { V?.seleziona(null); if (riportaElemento && m === 'sicurezza') riportaElemento(null); else casa(); };
  $('corpo').hidden = true; $('vista3d').hidden = false; $('legenda').replaceChildren(); foglioIniziale();
  if (!telaio) { avvisa('Apro il modello…', 0); try { await caricaModello(); } catch (e) { telaio.remove(); telaio = null; avvisa(e.message, 7000); return; } avvisa(''); }
  if (modo !== m) return;
  telaio.contentDocument.body.classList.toggle('cantiere', m !== 'guarda'); V.impostaModo('orbita'); V.seleziona(null); colora(); $('cerca').hidden = m !== 'guarda'; $('tavole').hidden = m !== 'guarda' || !C.tavole.length;
}
let inAscolto = null;                               // il visore riceve il modello solo quando qui si aspetta già la sua risposta
async function caricaModello() {
  let via; inAscolto = new Promise((ok) => { via = ok; });
  telaio = el('iframe', { src: 'ifc/index.html?f=modello.ifc', title: 'Modello', style: 'visibility:hidden' }); $('telaio').append(telaio);      // si mostra a modello pronto
  await new Promise((ok) => { telaio.onload = ok; });
  const d = telaio.contentDocument; if (!d?.getElementById('app')) throw new Error('Il modello non è ancora tutto sul telefono: torna in rete e riapri il cantiere.');
  d.head.append(Object.assign(d.createElement('style'), { textContent: 'body.cantiere #v-elemento,#b-clash-ia,#b-ver-ia{display:none!important}body.cantiere #v-altro,body.cantiere #v-misura,body.cantiere.stretto .v-tasti{display:none!important}' }));
  d.addEventListener('pv-selezione', (ev) => { if (modo && modo !== 'guarda') tocca(ev.detail); });
  await new Promise((ok, no) => { d.addEventListener('pv-modello', ok, { once: true }); via(); setTimeout(() => no(new Error('Il modello non si apre su questo dispositivo.')), 180000); });
  V = telaio.contentWindow.PVAPP; telaio.style.visibility = '';
}
function colora() {
  const on = modo === 'misura';
  for (const e of V.tuttiEl()) {
    const x = C.dati.elementi[e.guid]; if (!on || !x) { e.colCantiere = null; continue; }
    const p = x.t === 'misura' || x.t === 'corpo' ? eseguitoDi(e.guid).pct : 0;
    e.colCantiere = p >= 99.995 ? COL.fatto : p > 0 ? COL.parte : x.t === 'misura' ? COL.fare : x.t === 'corpo' ? COL.corpo : COL.senza;
  }
  V.applicaStili();
  const l = (k, t) => el('div', {}, el('i', { style: `background:${COL[k]};border:1px solid #8a9792` }), t);
  $('legenda').replaceChildren(...(on ? [l('fare', 'da fare'), l('parte', 'in parte'), l('fatto', 'fatto'), l('corpo', 'a corpo')] : []));
}
function foglioIniziale() { $('foglio').replaceChildren(...(modo === 'guarda' ? [] : [el('div', { class: 'due' }, bottone('Cerca nell\'elenco', elenco), modo !== 'misura' ? bottone('Senza elemento', () => SCHEDA[modo](null)) : null), modo === 'segnala' && aperte().length ? bottone(`Da chiudere: ${aperte().length}`, elencoAperte) : null].filter(Boolean))); $('foglio').firstChild?.querySelectorAll('.b').forEach((b) => { b.style.marginTop = 0; }); }
function tocca(e) { if (!e) { if (scelto) { scelto = null; foglioIniziale(); } return; } scelto = e.guid; SCHEDA[modo]([e.guid]); }
const SCHEDA = { misura: (g) => misura(g), segnala: (g) => segnala(g), controlla: (g) => scegliLista(g), sicurezza: (g) => schedaSicurezza(g) };
const capo = (t, s) => el('div', { class: 'capo' }, el('div', {}, el('b', { text: t }), s ? el('small', { text: s }) : null), el('button', { class: 'x', text: '✕', 'aria-label': 'Chiudi', onclick: () => { V?.seleziona(null); scelto = null; foglioIniziale(); } }));
const nomeEl = (g) => bello(C.dati.elementi[g]?.n || V?.tuttiEl().find((e) => e.guid === g)?.nome || 'Elemento');

// il modello occupa lo spazio che il foglio lascia libero, così l'elemento scelto resta in vista
new ResizeObserver(() => {
  const f = $('foglio'), stretto = innerWidth < 760, su = !!scelto || !!f.querySelector('.capo'), h = stretto ? Math.max(0, f.offsetHeight - 18) : 0;
  $('telaio').style.bottom = h + 'px'; $('telaio').style.height = `calc(100% - ${h}px)`; $('legenda').style.visibility = su && stretto ? 'hidden' : '';
  telaio?.contentDocument?.body?.classList.toggle('stretto', su && stretto);
}).observe($('foglio'));
function mostraElemento(guid) { const e = V.tuttiEl().find((y) => y.guid === guid); if (!e) return false; V.seleziona(e); requestAnimationFrame(() => setTimeout(() => telaio.contentWindow.PVMODELLO.mostra(e), 120)); return true; }

// ---------------------------------------------------------------- foto
function campoFoto(foto, cambiato = () => {}) {
  const box = el('div', { class: 'foto' }), scatta = el('input', { type: 'file', accept: 'image/*', capture: 'environment', hidden: true }), b = bottone('Aggiungi una foto', () => scatta.click());
  const mostra = () => { box.replaceChildren(...foto.map((f, i) => el('div', {}, el('img', { src: URL.createObjectURL(f.blob), alt: `Foto ${i + 1}` }), el('button', { text: '✕', 'aria-label': `Togli la foto ${i + 1}`, onclick: () => { foto.splice(i, 1); mostra(); cambiato(); } })))); };
  scatta.onchange = async () => {
    const f = scatta.files[0]; scatta.value = ''; if (!f) return;
    try {                                          // ridotta e riscritta: niente posizione GPS né altri dati nascosti nel file
      const im = await createImageBitmap(f, { imageOrientation: 'from-image' }), k = Math.min(1, 1920 / Math.max(im.width, im.height)), c = el('canvas', { width: Math.round(im.width * k), height: Math.round(im.height * k) });
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); foto.push({ blob: await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.82)), presa: iso() }); mostra(); cambiato();
    } catch (e) { avvisa('Questa immagine non si può leggere.'); }
  };
  mostra(); return el('div', {}, b, scatta, box);
}
function campoNome() { const i = el('input', { autocomplete: 'name', value: nomeUtente(), placeholder: 'Nome e cognome' }); return { riga: nomeUtente() ? null : el('label', { class: 'c' }, 'Chi sei? (si chiede una volta sola)', i), prendi() { const n = i.value.trim(); if (!n) { avvisa('Scrivi il tuo nome: serve in ufficio per sapere chi ha fatto il rilievo.'); i.focus(); return null; } localStorage.setItem('cantiere-nome', n); return n; } }; }
async function salvaRilievo(r) {
  const x = { id: crypto.randomUUID(), cantiere: C.id, creato: iso(), autore: nomeUtente(), stato: 'da_mandare', testo: '', foto: [], ...r };
  try { await DB.metti('rilievi', x); } catch (e) { avvisa('Non salvato: manca spazio sul telefono. Libera spazio e riprova.', 7000); return false; }
  R = R.filter((y) => y.id !== x.id); R.push(x); return true;
}

// ---------------------------------------------------------------- misura
function misura(guid, voceScelta) {
  const E = guid.map((g) => C.dati.elementi[g]), e = E[0], uno = guid.length === 1, f = $('foglio');
  if (!e || !['misura', 'corpo'].includes(e.t)) {
    f.replaceChildren(capo(nomeEl(guid[0]), tipoDi[e?.t || 'senza']), el('p', { class: 'avv', text: e?.t === 'compreso' ? `Non si misura da solo: è pagato dentro un'altra voce (${e.co[0]}${e.co[1] ? ': ' + e.co[1] : ''}).` : 'Nel computo non c\'è una voce per questo elemento: qui non si può misurare. Puoi segnalarlo in ufficio.' }),
      bottone('Segnala', () => { modo = 'segnala'; $('titolo').textContent = TITOLI.segnala[0]; $('sotto').textContent = TITOLI.segnala[1]; colora(); segnala(guid); })); f.scrollTop = 0; return;
  }
  if (e.t === 'corpo' && codiciCorpo(e).length > 1 && !voceScelta) {              // la percentuale è della voce: prima si sceglie quale
    f.replaceChildren(capo(bello(e.n), 'Più voci a corpo: quale vuoi misurare?'), ...codiciCorpo(e).map((v) => el('button', { class: 'voce', onclick: () => misura(guid, v) }, el('span', {}, el('b', { text: C.dati.voci[v]?.codice || v }), el('small', { text: breve(nomeVoce(v).replace(/^\S+ · /, '')) })), el('i', { text: eseguito(null, v).pct ? num(eseguito(null, v).pct) + ' %' : '' })))); f.scrollTop = 0; return;
  }
  const corpo = e.t === 'corpo', voce = corpo ? voceScelta || codiciCorpo(e)[0] : null, st = uno ? (corpo ? eseguito(null, voce) : eseguito(guid[0])) : null, foto = [], nome = campoNome();
  const primaData = guid.map((g) => (corpo ? eseguito(null, voce) : eseguito(g)).data).sort().pop() || '';
  const salDopo = C.man.ultimo_sal ? (() => { const d = new Date(C.man.ultimo_sal + 'T12:00'); d.setDate(d.getDate() + 1); return iso(d).slice(0, 10); })() : '', min = primaData > salDopo ? primaData : salDopo;
  let pct = null;
  const altro = el('input', { type: 'number', inputmode: 'decimal', min: 0, max: 100, step: 'any', placeholder: 'altra %', 'aria-label': 'Altra percentuale', class: 'cerca', style: 'margin:0' }), avv = el('div', { class: 'avv', hidden: true });
  const data = el('input', { type: 'date', value: oggi(), min, max: oggi() });
  const scegli = (p, daCampo) => { pct = p; q.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.p === p && !daCampo))); if (!daCampo) altro.value = ''; const oltre = p == null || uno ? 0 : guid.filter((g) => eseguito(g).pct > p).length, giu = p != null && uno && p < st.pct; avv.hidden = !giu && !oltre; if (oltre) avv.textContent = `Per ${quanti(oltre, 'elemento risulta', 'elementi risulta')} già una percentuale più alta: con questa misura si toglie una parte.`; if (giu) avv.textContent = `Risulta già il ${num(st.pct)} %: con questa misura si toglie una parte. In ufficio verrà una detrazione.`; };
  const q = el('div', { class: 'pq' }, [25, 50, 75, 100].map((p) => el('button', { text: p + ' %', 'data-p': p, 'aria-pressed': 'false', onclick: () => scegli(p) })));
  altro.oninput = () => scegli(altro.value === '' ? null : +altro.value, true);
  f.replaceChildren(...[capo(uno ? bello(e.n) : quanti(guid.length, 'elemento', 'elementi'), corpo ? breve(nomeVoce(voce)) : uno ? breve(nomeVoce(e.v[0][0])) : 'la stessa percentuale per tutti'),
    ...(uno && !corpo ? e.v.slice(0, 4).map(([n, k], i) => riga(e.v.length > 1 ? `Quantità ${C.dati.voci[n]?.codice || n}` : 'Quantità dal modello', `${num(k)} ${C.dati.voci[n]?.um || ''}`)) : []),
    uno ? riga('Tipo', tipoDi[e.t]) : null, st ? riga('Risulta eseguito', st.pct ? `${num(st.pct)} %${st.data ? ' al ' + itData(st.data) : ''}` : 'niente') : null,
    ...(corpo ? [] : mancaOk(guid).map(([l, x]) => cartello(l, x))), uno ? dalProgetto(guid[0]) : null,
    corpo ? el('div', { class: 'avv', text: 'È una voce a corpo: la percentuale vale per tutta la voce, non solo per questo elemento.' }) : null,
    el('b', { style: 'display:block;margin-top:10px', text: 'Eseguito a oggi, in totale' }), q, altro, avv,
    el('label', { class: 'c' }, 'Data della misura', data), nome.riga, campoFoto(foto),
    bottone('Salva la misura', async (ev) => {
      if (pct == null || !(pct >= 0 && pct <= 100)) { avvisa('Scegli la percentuale, da 0 a 100.'); return; }
      const g = data.value; if (!g || g > oggi()) { avvisa('La data non può essere dopo oggi.'); return; }
      if (min && g < min) { avvisa(min === salDopo ? `La data è già compresa nell'ultimo stato di avanzamento: va dal ${itData(min)} in poi.` : `C'è già una misura del ${itData(min)}: questa va datata lo stesso giorno o dopo.`, 6500); return; }
      if (st && st.pct === pct) { avvisa('Risulta già questa percentuale: niente da salvare.'); return; }
      if (!nomeUtente() && !nome.prendi()) return; ev.target.disabled = true;
      if (await salvaRilievo({ tipo: 'misura', ...(corpo ? { voce } : { guid }), elemento: corpo ? breve(nomeVoce(voce)) : uno ? bello(e.n) : `${quanti(guid.length, 'elemento', 'elementi')}: ${E.slice(0, 3).map((x) => bello(x.n)).join(', ')}…`, piano: uno ? e.l : '', pct, data: g, foto })) { V.seleziona(null); scelto = null; colora(); foglioIniziale(); avvisa('Misura salvata sul telefono'); } else ev.target.disabled = false;
    }, 'v')].filter(Boolean)); f.scrollTop = 0;
}

// ---------------------------------------------------------------- segnalazione
function segnala(guid) {
  const f = $('foglio'), foto = [], nome = campoNome(); let tipo = 'nota'; const e = guid && C.dati.elementi[guid[0]];
  const testo = el('textarea', { placeholder: 'Che cosa hai visto', 'aria-label': 'Descrizione' }), entro = el('input', { type: 'date', min: oggi() }), chi = campoImpresa(C.dati.imprese?.[0] || 'Impresa'), piu = el('div', { hidden: true }, el('label', { class: 'c' }, 'Da chiudere entro', entro), el('label', { class: 'c' }, 'A carico di', chi));
  const q = el('div', { class: 'pq a' }, [['nota', 'Nota'], ['difetto', 'Difetto'], ['non_conformita', 'Non conformità']].map(([k, t]) => el('button', { text: t, 'aria-pressed': String(k === tipo), style: k === 'non_conformita' ? 'flex:1.6' : null, onclick: (ev) => { tipo = k; q.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === ev.currentTarget))); piu.hidden = k === 'nota'; } })));
  f.replaceChildren(...[capo(guid ? nomeEl(guid[0]) : 'Segnalazione generale', e?.l ? (/piano|copertura/i.test(e.l) ? e.l : `Piano ${e.l}`) : ''), ...(guid ? aperte(guid[0]).map(schedaAperta) : []), q, el('label', { class: 'c' }, 'Descrizione', testo), campoFoto(foto), piu, nome.riga,
    bottone('Salva la segnalazione', async (ev) => {
      if (!testo.value.trim() && !foto.length) { avvisa('Aggiungi una foto o scrivi due parole.'); return; }
      if (!nomeUtente() && !nome.prendi()) return; ev.target.disabled = true;
      if (await salvaRilievo({ tipo, guid: guid || [], elemento: guid ? nomeEl(guid[0]) : 'Segnalazione generale', piano: e?.l || '', testo: testo.value.trim(), data: oggi(), ...(tipo === 'nota' ? {} : { scadenza: entro.value, a_carico: chi.value.trim() }), foto })) { V?.seleziona(null); scelto = null; foglioIniziale(); avvisa('Segnalazione salvata sul telefono'); } else ev.target.disabled = false;
    }, 'v')].filter(Boolean)); f.scrollTop = 0;
}

// ---------------------------------------------------------------- segnalazioni ancora aperte, arrivate dall'ufficio
const campoImpresa = (v = '') => { const l = C.dati.imprese || []; if (!l.length) return el('input', { value: v, placeholder: 'Impresa' }); const s = el('select', {}, l.map((x) => el('option', { value: x, text: x }))); s.value = l.includes(v) ? v : l[0]; return s; };
const aperte = (guid) => (C.dati.segnalazioni || []).filter((s) => !R.some((r) => r.tipo === 'riparata' && r.n === s.n && Date.parse(r.creato) > Date.parse(C.man.creato)) && (!guid || [].concat(s.guid || []).includes(guid)));
function schedaAperta(s) {
  const g = [].concat(s.guid || [])[0];
  return el('div', { class: 'box', style: 'margin-top:12px' }, el('b', { text: `${nomi[s.tipo] || 'Segnalazione'} n. ${s.n}` }), el('p', { text: s.testo || '' }), el('p', { text: [g && nomeEl(g), s.a_carico && `a carico di ${s.a_carico}`, s.scadenza && `entro il ${itData(s.scadenza)}`].filter(Boolean).join(' · ') }), bottone('È stata riparata', () => riparata(s)));
}
function elencoAperte() { schermata('Da chiudere', C.man.nome, aperte().map(schedaAperta)); $('indietro').onclick = () => modello('segnala'); }
function riparata(s) {
  const foto = [], nome = campoNome(), t = el('textarea', { placeholder: 'Che cosa è stato fatto', 'aria-label': 'Descrizione' });
  schermata('Riparata', `${nomi[s.tipo] || 'Segnalazione'} n. ${s.n}`, el('p', { text: s.testo || '' }), el('label', { class: 'c' }, 'Che cosa è stato fatto', t), campoFoto(foto), nome.riga, el('p', { class: 'avv', text: 'Resta aperta finché in ufficio non la verificano.' }),
    bottone('Salva', async (ev) => { if (!t.value.trim() && !foto.length) { avvisa('Aggiungi una foto o scrivi due parole.'); return; } if (!nomeUtente() && !nome.prendi()) return; ev.target.disabled = true; const g = [].concat(s.guid || []); if (await salvaRilievo({ tipo: 'riparata', n: s.n, guid: g, elemento: g[0] ? nomeEl(g[0]) : 'Segnalazione generale', piano: C.dati.elementi[g[0]]?.l || '', data: oggi(), testo: t.value.trim(), foto })) { await casa(); avvisa('Salvata sul telefono'); } else ev.target.disabled = false; }, 'v'));
  $('indietro').onclick = elencoAperte;
}

// ---------------------------------------------------------------- bozze: giornale e liste si salvano da soli mentre si scrive
async function bozza(id, vuota) { const b = (await DB.rilievi(C.id)).find((r) => r.id === 'bozza:' + C.id + ':' + id); return b?.d || vuota; }
let codaBozza = Promise.resolve();
function tieni(id, d) { codaBozza = codaBozza.then(() => DB.metti('rilievi', { id: 'bozza:' + C.id + ':' + id, cantiere: C.id, stato: 'bozza', d })).catch(() => avvisa('Bozza non salvata: manca spazio sul telefono.', 6000)); }
function buttaBozza(id) { codaBozza = codaBozza.then(() => DB.togli('rilievi', 'bozza:' + C.id + ':' + id)).catch(() => {}); return codaBozza; }

// ---------------------------------------------------------------- giornale di cantiere
async function giornale(data = oggi()) {
  const chiave = 'giornale:' + data, ultimo = R.filter((r) => r.tipo === 'giornale').pop(), gia = R.filter((r) => r.tipo === 'giornale' && r.data === data).pop();
  const copia = (r) => ({ meteo: r.meteo, presenze: r.presenze, mezzi: r.mezzi, lavori: r.lavorazioni.map((x) => x.testo).join('\n'), materiali: r.materiali.map((m) => ({ ...m, foto: undefined })), eventi: r.eventi, foto: r.foto });
  const d = structuredClone(await bozza(chiave, gia ? copia(gia) : { meteo: '', presenze: (C.dati.imprese?.length ? C.dati.imprese : [...new Set((ultimo?.presenze || []).map((p) => p.impresa))]).map((impresa) => ({ impresa, specializzati: 0, qualificati: 0, comuni: 0 })), mezzi: [], lavori: '', materiali: [], eventi: '', foto: [] }));
  const salva = () => tieni(chiave, d), nome = campoNome();
  const testo = (o, k, tag, attr) => el(tag, { value: o[k] ?? '', oninput: (ev) => { o[k] = ev.target.value; salva(); }, ...attr });
  const numero = (o, k, attr = {}) => el('input', { type: 'number', inputmode: 'decimal', min: 0, value: o[k] || '', placeholder: '0', oninput: (ev) => { o[k] = Math.max(0, +ev.target.value || 0); salva(); }, ...attr });
  const impresa = (o) => { const c = campoImpresa(o.impresa); o.impresa = c.value; c.oninput = () => { o.impresa = c.value; salva(); }; return c; };
  const righe = (l, nuova, disegna, aggiungi) => { const box = el('div'), mostra = () => box.replaceChildren(...l.map((o, i) => el('div', { class: 'box gr' }, disegna(o), el('button', { class: 'b r', text: 'Togli', onclick: () => { l.splice(i, 1); salva(); mostra(); } }))), bottone(aggiungi, () => { l.push(nuova()); salva(); mostra(); })); mostra(); return box; };
  const cielo = el('div', { class: 'pq' }, ['Sereno', 'Nuvoloso', 'Pioggia', 'Vento'].map((m) => el('button', { text: m, 'aria-pressed': String(d.meteo === m), onclick: (ev) => { d.meteo = meteo.value = m; cielo.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === ev.currentTarget))); salva(); } })));
  const meteo = testo(d, 'meteo', 'input', { placeholder: 'oppure scrivi tu', 'aria-label': 'Meteo' }), tit = (t) => el('h2', { text: t }), foto = d.foto;
  schermata('Giornale', gia ? `${itData(data)} · correzione di una giornata già salvata` : itData(data),
    el('label', { class: 'c' }, 'Giorno', el('input', { type: 'date', value: data, max: oggi(), onchange: (ev) => { if (ev.target.value && ev.target.value <= oggi()) giornale(ev.target.value); } })),
    tit('Meteo'), cielo, el('div', { class: 'c' }, meteo),
    tit('Chi c\'era'), righe(d.presenze, () => ({ impresa: '', specializzati: 0, qualificati: 0, comuni: 0 }), (o) => [impresa(o), el('div', { class: 'tre' }, [['specializzati', 'Specializzati'], ['qualificati', 'Qualificati'], ['comuni', 'Comuni']].map(([k, t]) => el('label', { class: 'c' }, t, numero(o, k, { inputmode: 'numeric', step: 1 }))))], 'Aggiungi un\'impresa'),
    tit('Mezzi'), righe(d.mezzi, () => ({ impresa: '', mezzo: '', n: 1 }), (o) => [impresa(o), el('div', { class: 'tre' }, el('label', { class: 'c', style: 'flex:2.4' }, 'Mezzo', testo(o, 'mezzo', 'input', { placeholder: 'es. autogrù' })), el('label', { class: 'c' }, 'Quanti', numero(o, 'n', { inputmode: 'numeric', step: 1 })))], 'Aggiungi un mezzo'),
    tit('Che cosa si è fatto'), el('div', { class: 'c' }, testo(d, 'lavori', 'textarea', { placeholder: 'Una lavorazione per riga. Le misure si fanno da «Misura».', 'aria-label': 'Lavorazioni' })),
    tit('Materiali arrivati'), righe(d.materiali, () => ({ descr: '', q: 0, um: '', ddt: '', certificato: 'manca' }), (o) => [el('label', { class: 'c' }, 'Materiale', testo(o, 'descr', 'input')), el('div', { class: 'tre' }, el('label', { class: 'c' }, 'Quantità', numero(o, 'q', { step: 'any' })), el('label', { class: 'c' }, 'Unità', testo(o, 'um', 'input', { placeholder: 'm³' })), el('label', { class: 'c' }, 'N. bolla', testo(o, 'ddt', 'input'))), el('label', { class: 'c' }, 'Certificato', el('select', { onchange: (ev) => { o.certificato = ev.target.value; salva(); } }, ['presente', 'manca', 'non serve'].map((x) => el('option', { value: x, text: x, selected: x === o.certificato || null }))))], 'Aggiungi un materiale'),
    tit('Altri fatti'), el('div', { class: 'c' }, testo(d, 'eventi', 'textarea', { placeholder: 'Visite, ordini, sospensioni, infortuni (senza nomi né dati sulla salute)', 'aria-label': 'Altri fatti' })),
    campoFoto(foto, salva), nome.riga,
    bottone(gia ? 'Salva la correzione' : 'Salva la giornata', async (ev) => {
      const intero = (x) => Math.round(+x || 0), pres = d.presenze.map((p) => ({ impresa: (p.impresa || '').trim(), specializzati: intero(p.specializzati), qualificati: intero(p.qualificati), comuni: intero(p.comuni) })).filter((p) => p.specializzati + p.qualificati + p.comuni), mezzi = d.mezzi.filter((m) => m.mezzo?.trim()).map((m) => ({ impresa: (m.impresa || '').trim(), mezzo: m.mezzo.trim(), n: intero(m.n) || 1 }));
      const lav = d.lavori.split('\n').map((t) => t.trim()).filter(Boolean).map((t) => ({ testo: t, guid: [] })), mat = d.materiali.filter((m) => m.descr?.trim()).map((m) => ({ descr: m.descr.trim(), q: m.q || 0, um: m.um || '', ddt: m.ddt || '', guid: [], foto: [], certificato: m.certificato }));
      if (!pres.length && !mezzi.length && !lav.length && !mat.length && !d.eventi.trim() && !foto.length) { avvisa('La giornata è vuota: scrivi almeno che cosa si è fatto.'); return; }
      if (pres.some((p) => !p.impresa)) { avvisa('Manca il nome di un\'impresa.'); return; }
      if (!nomeUtente() && !nome.prendi()) return; ev.target.disabled = true;
      const r = { tipo: 'giornale', guid: [], elemento: `Giornata del ${itData(data)}`, piano: '', data, meteo: d.meteo.trim(), presenze: pres, mezzi, lavorazioni: lav, materiali: mat, eventi: d.eventi.trim(), foto };
      if (gia?.stato === 'da_mandare') r.id = gia.id; else if (gia) r.sostituisce = gia.id;      // non ancora mandata: si riscrive; già mandata: la sostituisce
      if (gia?.stato === 'da_mandare' && gia.sostituisce) r.sostituisce = gia.sostituisce;
      if (await salvaRilievo(r)) { await buttaBozza(chiave); await casa(); avvisa('Giornata salvata sul telefono'); } else ev.target.disabled = false;
    }, 'v'));
}

// ---------------------------------------------------------------- punti di arresto: getto, disarmo, montaggio e rinterro aspettano l'ok del Direttore dei Lavori
// L'ok si dà in ufficio e arriva col pacchetto. Una lista rifatta dopo l'ultimo pacchetto torna in attesa.
const maiuscola = (t) => t[0].toUpperCase() + t.slice(1), codiciDi = (e) => (e ? (e.v || []).map((x) => String(x[0])).concat(e.ac || []) : []);
const rifatta = (id, g) => R.some((r) => r.tipo === 'lista' && r.lista === id && (r.guid[0] || '') === (g || '') && Date.parse(r.creato) > Date.parse(C.man.creato));
const okDi = (id, g) => (rifatta(id, g) ? { stato: 'attesa', nuova: true } : (C.dati.arresti || []).find((x) => x.lista === id && (x.guid || '') === (g || '')) || null);
const inUso = (l) => (C.dati.arresti || []).some((x) => x.lista === l.id) || R.some((r) => r.tipo === 'lista' && r.lista === l.id);
function fraseOk(l, x) {
  if (!x) return `Prima di procedere con ${l.arresto} serve l'ok del Direttore dei Lavori.`;
  if (x.stato === 'ok') return `Ok del Direttore dei Lavori del ${itData(x.data)}: si può procedere con ${l.arresto}.${x.testo ? ' ' + x.testo : ''}`;
  if (x.stato === 'no') return `Fermo ${l.arresto}, deciso il ${itData(x.data)}: ${x.testo}`;
  return `${maiuscola(l.arresto)} aspetta l'ok del Direttore dei Lavori${x.nuova ? ': la lista va mandata in ufficio.' : '.'}`;
}
const cartello = (l, x) => el('div', { class: 'okdl ' + (x?.stato || 'attesa'), text: fraseOk(l, x) });
const mancaOk = (guid) => (C.dati.liste || []).filter((l) => l.ferma?.length && inUso(l)).flatMap((l) => { const g = guid.find((y) => codiciDi(C.dati.elementi[y]).some((v) => l.ferma.includes(v)) && okDi(l.id, y)?.stato !== 'ok'); return g ? [[l, okDi(l.id, g)]] : []; });
function dalProgetto(g) { const p = C.dati.elementi[g]?.prg; return p?.length ? el('details', { class: 'box prg' }, el('summary', { text: 'Dal progetto' }), ...p.map(([k, v]) => riga(k, v))) : null; }
const arrestiVivi = () => (C.dati.arresti || []).filter((x) => !rifatta(x.lista, x.guid)).concat([...new Map(R.filter((r) => r.tipo === 'lista' && rifatta(r.lista, r.guid[0]) && listaDi(r.lista)?.arresto).map((r) => [r.lista + (r.guid[0] || ''), { lista: r.lista, guid: r.guid[0] || '', elemento: r.guid[0] ? nomeEl(r.guid[0]) : '', stato: 'attesa', nuova: true }])).values()]);
const listaDi = (id) => (C.dati.liste || []).find((l) => l.id === id);
const sottoArresti = () => { const A = arrestiVivi(), n = (s) => A.filter((x) => x.stato === s).length; return [n('no') && quanti(n('no'), 'fermo', 'fermi'), n('attesa') && `${n('attesa')} in attesa`, n('ok') && `${n('ok')} con l'ok`].filter(Boolean).join(', '); };
function elencoArresti() {
  const peso = { no: 0, attesa: 1, ok: 2 }, A = arrestiVivi().filter((x) => listaDi(x.lista)?.arresto).sort((a, b) => peso[a.stato] - peso[b.stato]);
  schermata('Ok della Direzione Lavori', C.man.nome, ...A.map((x) => el('div', { class: 'box' }, el('b', { text: `${maiuscola(listaDi(x.lista).arresto)} · ${x.elemento ? bello(x.elemento) : 'generale'}` }), cartello(listaDi(x.lista), x), x.guid && C.dati.elementi[x.guid] ? bottone('Vedi nel modello', async () => { await modello('controlla'); if (!mostraElemento(x.guid)) scegliLista([x.guid]); }) : null)));
}

// ---------------------------------------------------------------- liste di spunta
function scegliLista(guid) {
  const L = C.dati.liste || [], g = guid?.[0], e = g && C.dati.elementi[g], classe = g && V.tuttiEl().find((x) => x.guid === g)?.classe.replace(/StandardCase$/, ''), voci = e ? (e.v || []).map((x) => x[0]).concat(e.ac || []) : [];
  const adatte = g ? L.filter((l) => (!l.classi?.length && !l.voci?.length) || l.classi?.includes(classe) || l.voci?.some((v) => voci.includes(String(v)))) : L;
  $('foglio').replaceChildren(capo(g ? nomeEl(g) : 'Senza elemento', adatte.length ? 'Quale lista?' : 'Nessuna lista per questo elemento'), ...adatte.map((l) => el('button', { class: 'voce', onclick: () => lista(l, g) }, el('span', {}, el('b', { text: l.titolo }), el('small', { text: quanti(l.punti.length, 'punto', 'punti') }), l.arresto ? cartello(l, okDi(l.id, g)) : null), el('i', { text: '›' })))); $('foglio').scrollTop = 0;
}
async function lista(l, g) {
  const chiave = `lista:${l.id}:${g || ''}`, d = structuredClone(await bozza(chiave, { r: {} })), salva = () => tieni(chiave, d), nome = campoNome(); V?.seleziona(null);
  const di = (p) => (d.r[p.id] ??= { esito: '', valore: '', testo: '', foto: [] }), stato = el('p', { class: 'conta' });
  const manca = (p) => { const x = di(p); return !x.esito || (x.esito !== 'non_applicabile' && ((p.foto_obbligatoria && !x.foto.length) || (p.tipo === 'valore' && x.valore === ''))); };
  const conta = () => { const n = l.punti.filter(manca).length; stato.textContent = n ? `${n === 1 ? 'Manca' : 'Mancano'} ${quanti(n, 'punto', 'punti')} su ${l.punti.length}` : 'Lista completa'; };
  const punti = l.punti.map((p, i) => {
    const x = di(p), note = el('div', { hidden: x.esito !== 'no' }, el('label', { class: 'c' }, 'Che cosa non va', el('textarea', { value: x.testo, oninput: (ev) => { x.testo = ev.target.value; salva(); } })));
    const q = el('div', { class: 'pq s' }, [['si', 'Sì'], ['no', 'No'], ['non_applicabile', 'Non serve']].map(([k, t]) => el('button', { text: t, 'data-k': k, 'aria-pressed': String(x.esito === k), onclick: () => segna(k) })));
    const segna = (k) => { x.esito = k; q.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === k))); note.hidden = k !== 'no'; salva(); conta(); };
    const lim = [p.min != null && `da ${num(p.min)}`, p.max != null && `${p.min != null ? 'a' : 'fino a'} ${num(p.max)}`].filter(Boolean).join(' ');
    const val = p.tipo === 'valore' ? el('label', { class: 'c' }, `Valore misurato${p.um ? ` (${p.um})` : ''}${lim ? `, accettato ${lim}` : ''}`, el('input', { type: 'number', inputmode: 'decimal', step: 'any', value: x.valore, oninput: (ev) => { x.valore = ev.target.value === '' ? '' : +ev.target.value; if (x.valore !== '' && (p.min != null || p.max != null)) segna((p.min != null && x.valore < p.min) || (p.max != null && x.valore > p.max) ? 'no' : 'si'); else { salva(); conta(); } } })) : null;
    return el('div', { class: 'box' }, el('b', { text: `${i + 1}. ${p.testo}` }), val, q, note, p.foto_obbligatoria ? el('p', { text: 'Qui serve una foto.' }) : null, campoFoto(x.foto, () => { salva(); conta(); }));
  });
  schermata(l.titolo, g ? nomeEl(g) : 'Senza elemento', l.arresto ? cartello(l, okDi(l.id, g)) : null, g ? dalProgetto(g) : null, punti, stato, nome.riga, bottone('Salva la lista', async (ev) => {
    const muti = l.punti.filter((p) => di(p).esito === 'no' && !di(p).testo.trim() && !di(p).foto.length); if (muti.length) { avvisa(`Punto ${l.punti.indexOf(muti[0]) + 1}: scrivi che cosa non va o aggiungi una foto.`); return; }
    if (l.punti.every((p) => !di(p).esito)) { avvisa('Rispondi almeno a un punto.'); return; }
    if (!nomeUtente() && !nome.prendi()) return; ev.target.disabled = true; const foto = [];
    const risposte = l.punti.filter((p) => di(p).esito).map((p) => { const x = di(p), n = x.foto.map((f) => foto.push(f) - 1); return { punto: p.id, esito: x.esito, ...(p.tipo === 'valore' ? { valore: x.valore === '' ? null : x.valore } : {}), testo: x.testo.trim(), foto: n }; }), no = risposte.filter((r) => r.esito === 'no').length;
    if (await salvaRilievo({ tipo: 'lista', lista: l.id, versione: l.versione, guid: g ? [g] : [], elemento: `${l.titolo}${g ? ' · ' + nomeEl(g) : ''}`, piano: C.dati.elementi[g]?.l || '', data: oggi(), risposte, completa: !l.punti.some(manca), foto })) { await buttaBozza(chiave); await casa(); avvisa(no ? `Lista salvata: ${quanti(no, 'punto non va', 'punti non vanno')}, in ufficio lo vedranno` : l.arresto ? `Lista salvata. ${maiuscola(l.arresto)} aspetta l'ok del Direttore dei Lavori` : 'Lista salvata sul telefono', 5000); } else ev.target.disabled = false;
  }, 'v')); conta(); $('indietro').onclick = () => modello('controlla');
}

// ---------------------------------------------------------------- elenco degli elementi
function elenco() {
  const m = modo, voci = C.dati.voci, capitoli = [...new Set(Object.values(voci).map((v) => v.cap).filter(Boolean))].sort(), piani = [...new Set(Object.values(C.dati.elementi).map((e) => e.l).filter(Boolean))].sort();
  const tutti = Object.entries(C.dati.elementi).filter(([, e]) => m !== 'misura' || e.t === 'misura' || e.t === 'corpo').map(([g, e]) => { const n = (e.v || []).map((x) => x[0]).concat(e.ac || []); return { g, e, cap: n.map((x) => voci[x]?.cap), t: `${e.n} ${n.map((x) => (voci[x] ? voci[x].codice + ' ' + voci[x].descr : '')).join(' ')}`.toLowerCase() }; }).sort((a, b) => a.e.n.localeCompare(b.e.n, 'it', { numeric: true }));
  const q = el('input', { type: 'search', class: 'cerca', placeholder: 'Nome, voce o codice', 'aria-label': 'Cerca' }), box = el('div', { style: 'margin-top:12px' });
  const menu = (t, l, mostra = (x) => x) => el('select', { class: 'cerca', 'aria-label': t, onchange: () => trova() }, el('option', { value: '', text: t }), l.map((x) => el('option', { value: x, text: mostra(x) })));
  const sc = menu('Tutti i capitoli', capitoli, (x) => (C.dati.capitoli?.[x] ? `${x} ${C.dati.capitoli[x]}` : 'Capitolo ' + x)), sp = piani.length > 1 ? menu('Tutti i piani', piani) : null, ss = m === 'misura' ? menu('Tutti gli stati', ['Da fare', 'In parte', 'Fatto']) : null;
  function trova() {
    const parole = q.value.toLowerCase().split(/\s+/).filter(Boolean), filtrato = parole.length || sc.value || sp?.value || ss?.value;
    const l = tutti.filter((x) => (!sc.value || x.cap.includes(sc.value)) && (!sp?.value || x.e.l === sp.value) && parole.every((p) => x.t.includes(p)) && (!ss?.value || (() => { const p = eseguitoDi(x.g).pct; return ss.value === (p >= 99.995 ? 'Fatto' : p > 0 ? 'In parte' : 'Da fare'); })()));
    const mis = l.filter((x) => x.e.t === 'misura');
    box.replaceChildren(el('p', { style: 'margin:4px 0 8px;color:#53635d', text: `${quanti(l.length, 'elemento', 'elementi')}${l.length > 100 ? ', qui i primi 100' : ''}` }),
      ...(m === 'misura' && filtrato && mis.length > 1 ? [bottone(`Misura insieme tutti i ${num(mis.length)} a misura`, async () => { await modello('misura'); misura(mis.map((x) => x.g)); })] : []),
      ...l.slice(0, 100).map((x) => { const p = m === 'misura' ? eseguitoDi(x.g).pct : 0; return el('button', { class: 'voce', onclick: async () => { await modello(m); if (!mostraElemento(x.g)) SCHEDA[m]([x.g]); } }, el('span', {}, el('b', { text: bello(x.e.n) }), el('small', { text: breve(x.e.v ? nomeVoce(x.e.v[0][0]) : x.e.ac ? nomeVoce(x.e.ac[0]) : tipoDi[x.e.t], 90) })), m === 'misura' ? el('i', { text: p ? num(p) + ' %' : '' }) : null); }));
  }
  let t = 0; q.oninput = () => { clearTimeout(t); t = setTimeout(trova, 200); };
  schermata('Elenco', C.man.nome, q, el('div', { class: 'due' }, sc, sp, ss), box); $('indietro').onclick = () => modello(m); trova();
}

// ---------------------------------------------------------------- ritorno in ufficio
// anonimo: chiave del canale unico di cantiere. Nel file di una segnalazione senza nome non ci sono nome, ora né giro degli altri rilievi
async function fileRilievi(l, c = C, chiave = c.k) {
  const senza = l.every((r) => r.anonima), data = (t) => (senza ? t.slice(0, 10) : t);
  const zip = new JSZip(), rilievi = [];
  for (const r of l) {
    const { cantiere, stato, foto, mandato, pesante, ...x } = r, F = []; if (senza) { x.autore = ''; x.creato = x.data; }
    for (const [i, f] of foto.entries()) { const b = await f.blob.arrayBuffer(), nome = `foto/${r.id}_${i + 1}.jpg`; zip.file(nome, b); F.push({ file: nome, sha256: await esa(b), presa: data(f.presa) }); }
    if (x.risposte) x.risposte = x.risposte.map((q) => ({ ...q, foto: (q.foto || []).map((i) => F[i].file) }));
    for (const k of ['punti', 'piante']) if (x[k]) x[k] = x[k].map((q) => ({ ...q, foto: F[q.foto].file, ...(q.modello != null ? { modello: F[q.modello].file } : {}) }));
    rilievi.push({ ...x, foto: F });
  }
  zip.file('rilievi.json', JSON.stringify({ formato: 'pvm-rilievi/0.8', cantiere: c.id, nome: c.man.nome, pacchetto: c.man.creato, modello: { nome: c.man.modello.origine, sha256: c.man.modello.origine_sha256 }, app: '0.11.0', scritto: data(iso()), rilievi }, null, 1));
  const iv = crypto.getRandomValues(new Uint8Array(12)), ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: testoB('PVR1') }, await chiaveDi(chiave), await zip.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' }));
  const t = iso(); return new File([testoB('PVR1'), iv, ct], senza ? `Segnalazione_${crypto.randomUUID().slice(0, 8)}.pvr` : `Rilievi_${c.man.nome.replace(/[^\p{L}\p{N}]+/gu, '_')}_${t.slice(0, 10)}_${t.slice(11, 16).replace(':', '')}.pvr`, { type: 'application/octet-stream' });
}
// menu Condividi del telefono; dove non c'è, il file si scarica. Vero se è partito qualcosa.
async function consegna(file) {
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: file.name }); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
  const a = el('a', { href: URL.createObjectURL(file), download: file.name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
}
// le segnalazioni senza nome vanno in un file a parte: insieme agli altri rilievi si capirebbe di chi sono
async function manda(senza) {
  const T = daMandare(), con = T.filter((r) => !r.anonima), an = T.filter((r) => r.anonima); senza = senza === true || !con.length;
  const l = senza ? an : con, dopo = senza ? con : an, file = await fileRilievi(l), condivide = !!navigator.canShare?.({ files: [file] });
  schermata('Manda in ufficio', C.man.nome, el('div', { class: 'box' }, el('b', { text: senza ? quanti(l.length, 'segnalazione senza nome', 'segnalazioni senza nome') : quanti(l.length, 'rilievo pronto', 'rilievi pronti') }), el('p', { text: `Un solo file, ${num(Math.max(0.1, file.size / 1e6).toFixed(1))} MB, cifrato: si apre solo con PVM, in ufficio. ${condivide ? 'Scegli e-mail o messaggio.' : 'Il file si salva fra i download: poi allegalo a un\'e-mail.'}` })),
    bottone(condivide ? 'Scegli come mandarlo' : 'Salva il file', async () => {
      if (!await consegna(file)) return;
      $('corpo').replaceChildren(el('div', { class: 'box' }, el('b', { text: 'È partito?' }), el('p', { text: 'Se l\'hai mandato, lo segno come fatto. I rilievi restano comunque sul telefono.' })),
        bottone('Sì, mandato', async () => { for (const r of l) r.stato = 'mandato'; await DB.metti('rilievi', l); if (dopo.length) { await manda(!senza); avvisa(senza ? 'Ora gli altri rilievi' : 'Ora le segnalazioni senza nome, in un file a parte', 5000); return; } await casa(); avvisa('In ufficio li confermeranno prima di metterli in contabilità', 5000); }, 'v'), bottone('No, riprovo dopo', casa));
    }, 'v'), dopo.length ? el('p', { class: 'avv', text: senza ? 'Gli altri rilievi vanno in un file a parte.' : `${quanti(dopo.length, 'segnalazione senza nome va', 'segnalazioni senza nome vanno')} in un file a parte, dopo questo.` }) : null, bottone('Rivedi prima', elencoRilievi));
}

// ---------------------------------------------------------------- avvio
// se il telefono non riesce a prendere il file da solo: si scarica a mano e si sceglie, la chiave è già nel link
function aMano(e, url, k) {
  const f = el('input', { type: 'file', hidden: true, onchange: async () => { if (!f.files[0]) return; try { C = await installa(await f.files[0].arrayBuffer(), k, url); await casa(); } catch (x) { avvisa(x.message, 7000); } f.value = ''; } });
  schermata('Cantiere', '', el('div', { class: 'box' }, el('b', { text: 'Non riesco ad aprire il cantiere' }), el('p', { text: e.message })), bottone('Riprova', () => location.reload(), 'v'),
    el('div', { class: 'box', style: 'margin-top:22px' }, el('b', { text: 'Oppure in due passi' }), el('p', { text: 'Scarica il file, poi torna qui e sceglilo.' }), el('a', { class: 'b link', href: scaricabile(url), target: '_blank', rel: 'noopener noreferrer', text: '1. Scarica il file' }), bottone('2. Scegli il file scaricato', () => f.click())), f);
}
function errore(e) { schermata('Cantiere', '', el('div', { class: 'box' }, el('b', { text: 'Non riesco ad aprire il cantiere' }), el('p', { text: e.message })), bottone('Riprova', () => location.reload(), 'v')); }
async function avvia() {
  preparaSenzaRete();
  const h = new URLSearchParams(location.hash.slice(1)), url = h.get('p') && new URL(h.get('p'), location.href).href, k = h.get('k'), t = (url && /\/v1\/[0-9a-f]{16}\/[0-9a-f]{8}\/pacchetto$/.test(url) ? h.get('t') : null);      // t: gettone dell'impresa, se il cantiere si sincronizza da solo
  const L = await DB.tutti('cantieri'); let c = url ? L.find((x) => x.url === url && x.k === k) : L.length === 1 ? L[0] : null;
  if (url && k) {                                  // cantiere già sul telefono: si apre subito, e se c'è rete si controlla se è cambiato
    if (!c) { schermata('Cantiere', 'preparo il cantiere sul telefono', el('div', { class: 'box' }, el('b', { text: 'Un momento…' }), el('p', { id: 'stato', text: 'scarico' }), el('p', { text: 'Si fa una volta sola: poi funziona anche senza rete.' }))); try { if (t) { const p = await SYNC.raccolta({ url, t }, 'GET', 'pacchetto'); c = await installa(await p.arrayBuffer(), k, url, { t, rev: p.headers.get('X-Rev') || '' }); } else c = await installa(await scarica(url), k, url); } catch (e) { if (t) errore(e); else aMano(e, url, k); return; } }
    else if (navigator.onLine && !c.t) aggiorna(c).catch(() => { /* resta la copia sul telefono */ });
  }
  const cod = h.get('c'), nt = +h.get('t'), nm = +h.get('m'), ns = h.get('s') === '1';           // codici QR stampati, senza chiave: tavola #c=<cantiere>&t=<n>, macchina &m=<n>, «Hai visto un pericolo?» &s=1
  if (cod) { c = L.find((x) => x.id === cod); if (!c) { schermata('Cantiere', '', el('div', { class: 'box' }, el('b', { text: nm || ns ? 'Questo cantiere non è sul telefono' : 'Questa tavola è di un cantiere che non hai' }), nm || ns ? el('p', { lang: 'en', text: 'This site is not on your phone. Ask the office for the link. In danger, tell the site foreman now; emergency number 112.' }) : null, el('p', { text: nm || ns ? 'Chiedi il link all\'ufficio, poi inquadra di nuovo il codice. Se c\'è un pericolo avvisa subito il capocantiere; per i soccorsi chiama il 112.' : 'Apri prima il link ricevuto dall\'ufficio, poi inquadra di nuovo il codice.' }), nm || ns ? el('a', { class: 'b link s112', href: 'tel:112', text: 'Chiama il 112 · Call 112' }) : null)); return; } }
  if (c) { C = c; document.title = c.man.nome; await casa(); SYNC.vai(); if (nt && c.tavole[nt - 1]) tavola(c.tavole[nt - 1]); else if (nm) macchina(nm); else if (ns && HSE.si()) segnalaSubito(); return; }
  if (L.length) { schermata('I miei cantieri', '', L.map((x) => grande('w', x.man.nome, `preparato ${quando(x.man.creato)}`, async () => { C = x; await casa(); SYNC.vai(); }))); return; }
  schermata('Cantiere', '', el('div', { class: 'box' }, el('b', { text: 'Apri il link ricevuto dall\'ufficio' }), el('p', { text: 'Tocca il link nel messaggio, o inquadra il codice con la fotocamera: il cantiere si apre da solo.' })), invitoGuida());
}
async function aggiorna(c) {
  const buf = await scarica(c.url), man = JSON.parse(await (await JSZip.loadAsync(await decifra(buf, c.k))).file('manifesto.json').async('string'));
  if (Date.parse(man.creato) <= Date.parse(c.man.creato)) return;
  const n = await installa(buf, c.k, c.url), b = grande('', 'C\'è un aggiornamento', `preparato ${quando(n.man.creato)}: tocca per usarlo`, async () => { C = n; telaio?.remove(); telaio = V = null; await casa(); });
  if (!modo && $('titolo').textContent === c.man.nome) $('corpo').prepend(b); else avvisa('È arrivato un aggiornamento del cantiere: si usa dalla prossima apertura', 5000);
}
addEventListener('hashchange', () => location.reload());
avvia().catch(errore);
