import * as THREE from './lib/three.module.min.js';
import { OrbitControls } from './lib/OrbitControls.js';
import { creaSezioni } from './sezioni.js';
import { recenti } from './recenti.js';

const VERSIONE = '1.3.2', $ = (i) => document.getElementById(i); let tela = $('c');
// dentro l'app Android il programma parla con la pagina attraverso VISORE_APP (scelta del file, «Apri con», tasto Indietro)
const APP = window.VISORE_APP || null, MELA = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const SULLA_HOME = !!navigator.standalone || matchMedia('(display-mode: standalone)').matches;
const ricorda = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { /* navigazione privata */ } }, ricordato = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const RETI = ['cli', 'ele', 'anti', 'idr', 'gas'];
const avviso = (t) => { $('avviso').firstElementChild.textContent = t; $('avviso').hidden = false; };
const fase = (t, q) => { $('attesa').hidden = !t; $('fase').textContent = t || ''; $('barra').hidden = q == null; $('barra').firstElementChild.style.width = (q || 0) * 100 + '%'; };
const it = (n, d = 1) => n.toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d });

THREE.ColorManagement.enabled = false;   // colori come nella pagina: nessuna conversione
// La superficie 3D nasce col primo modello e si può rifare: mentre si sceglie un file in un'altra app, telefoni e tablet
// possono togliere la memoria grafica al programma e non ridarla. In quel caso il modello c'è ma lo schermo resta vuoto.
let R = null, orb = null, semplice = false;
function nuovaTela() {
  const t = tela.cloneNode(false); tela.replaceWith(t); tela = t; R?.dispose(); orb?.dispose(); const mira = orb?.target.clone(), lim = orb?.maxDistance;
  try { R = new THREE.WebGLRenderer({ canvas: tela, antialias: !semplice }); } catch (e) { R = null; console.error(e); throw new Error('Questo dispositivo non riesce a mostrare il 3D. Chiudi le altre app, poi chiudi il Visore e riaprilo.'); }
  R.setPixelRatio(semplice ? 1 : Math.min(devicePixelRatio, 2)); R.localClippingEnabled = true; R.setClearColor(0xdce8f3); R.outputColorSpace = THREE.LinearSRGBColorSpace;
  orb = new OrbitControls(cam, tela); orb.enableDamping = false; orb.screenSpacePanning = true; if (mira) { orb.target.copy(mira); orb.maxDistance = lim; } orb.addEventListener('change', disegna); ascolta(); misuraTela();
}
const persa = () => !R || R.getContext().isContextLost(), aspetta = (ms) => new Promise((r) => setTimeout(r, ms));
async function assicuraTela() { for (let i = 0; R && persa() && i < 5; i++) await aspetta(120); if (persa()) nuovaTela(); }
let perdite = 0;
function riprendi() { if (!gruppo || document.hidden || !persa() || occupato) return; if (++perdite > 4) return avviso('Il dispositivo toglie di continuo la memoria grafica al Visore. Chiudi le altre app o prova con un modello più leggero.'); try { nuovaTela(); disegna(); } catch (e) { avviso(e.message); } }
// vero se sullo schermo c'è qualcosa oltre allo sfondo
function siVede() {
  orb.update(); R.render(scena, cam); const g = R.getContext(), w = g.drawingBufferWidth, h = g.drawingBufferHeight; if (!w || !h) return true; if (g.isContextLost()) return false;
  const b = new Uint8Array(w * h * 4); g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, b); let n = 0; for (let i = 0; i < b.length; i += 44) if (Math.abs(b[i] - 0xdc) + Math.abs(b[i + 1] - 0xe8) + Math.abs(b[i + 2] - 0xf3) > 12 && ++n > 12) return true; return false;
}
async function controlla() {   // dopo ogni apertura: se non si vede nulla si rifà la superficie, poi in modo più semplice
  for (let i = 0; i < 3; i++) { await aspetta(i ? 250 : 120); if (document.hidden || siVede()) return; console.warn('schermo vuoto', i, persa()); if (i === 2) break; semplice = semplice || i === 1 || !persa(); nuovaTela(); posa(); }
  const g = R.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); avviso(`Il file è stato letto (${elementi.length} elementi) ma lo schermo resta vuoto. Mandami una foto di questo messaggio: Visore ${VERSIONE}, ${x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'grafica ignota'}, ${(navigator.userAgent.match(/(Chrome|CriOS|Version)\/[\d.]+/) || [''])[0]}, errore ${g.getError()}${persa() ? ', memoria grafica tolta' : ''}.`);
}
const scena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(42, 1, .1, 5000);
const sez = creaSezioni({ dove: $('piede'), scena, disegna: () => disegna(), guarda: (...a) => guarda(...a), intero: () => requestAnimationFrame(() => requestAnimationFrame(posa)), modello: () => ({ corpi, elementi, casa, raggio, zero: livelloZero, coloriFile }) }), tagli = sez.piani;
scena.add(new THREE.HemisphereLight(0xffffff, 0x8f9aa4, 2.2)); const sole = new THREE.DirectionalLight(0xffffff, 1.35); sole.position.set(-60, 120, 80); scena.add(sole);
const scelto = new THREE.MeshLambertMaterial({ color: 0xf0862b, side: THREE.DoubleSide, clippingPlanes: tagli, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });

// stato del modello aperto
let gruppo = null, corpi = [], elementi = [], viste = [], quale = 0, tipo = '', dall = false, coloriFile = false, raggio = 10, sel = null, attesaDati = -1;
const tutto = new THREE.Box3(), casa = new THREE.Box3(), cen = new THREE.Vector3(), dim = new THREE.Vector3();

let chiesto = false; const disegna = () => { if (!chiesto) { chiesto = true; requestAnimationFrame(() => { chiesto = false; if (!R) return; orb.update(); R.render(scena, cam); }); } };
const misuraTela = () => { if (!R) return; const w = tela.clientWidth, h = tela.clientHeight; if (!w || !h) return; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); orb.update(); R.render(scena, cam); };
new ResizeObserver(misuraTela).observe($('area'));

function guarda(x, y, z, box) {   // inquadra le otto cime dell'ingombro nella direzione data, su schermi alti e larghi
  const d = new THREE.Vector3(x, y, z).normalize(), su = new THREE.Vector3(0, 1, 0), des = new THREE.Vector3().crossVectors(su, d).normalize(), alto = new THREE.Vector3().crossVectors(d, des), ty = Math.tan(THREE.MathUtils.degToRad(21)), tx = ty * cam.aspect;
  let dist = 0; const p = new THREE.Vector3(), b = box || casa, c = box ? box.getCenter(new THREE.Vector3()) : cen;
  for (let i = 0; i < 8; i++) { p.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).sub(c); dist = Math.max(dist, Math.abs(p.dot(des)) / tx + p.dot(d), Math.abs(p.dot(alto)) / ty + p.dot(d)); }
  dist *= 1.06; orb.target.copy(c); cam.position.copy(c).addScaledVector(d, dist); orb.maxDistance = dist * 4 + tutto.getSize(p).length(); cam.near = Math.max(raggio / 2000, .001); cam.far = orb.maxDistance + raggio * 6; cam.updateProjectionMatrix(); disegna();
}
const posa = () => { $('alto').textContent = dall ? 'Di lato' : 'Dall\'alto'; dall ? guarda(0, 1, .001) : guarda(-.62, .62, 1); };
$('alto').onclick = () => { dall = !dall; posa(); };

let livelloZero = 0;
const taglia = (y) => sez.orizzontale(y);

function togli() { if (sel) { scena.remove(sel); if (sel.userData.mia) sel.geometry.dispose(); } sel = null; attesaDati = -1; $('scheda').hidden = true; disegna(); }
$('scheda').querySelector('.chiudi').onclick = togli; $('avviso').querySelector('.chiudi').onclick = () => { $('avviso').hidden = true; };

function pulisci() {
  togli(); sez.svuota(); if (gruppo) { scena.remove(gruppo); gruppo.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material].flat()) if (m) { m.map?.dispose(); m.dispose(); } }); }
  gruppo = new THREE.Group(); scena.add(gruppo); corpi = []; elementi = []; viste = []; tutto.makeEmpty(); casa.makeEmpty(); coloriFile = false;
}
function misure() { if (casa.isEmpty()) casa.copy(tutto); casa.getCenter(cen); casa.getSize(dim); raggio = dim.length() / 2 || 1; }

const linea = (k, o) => new THREE.LineBasicMaterial({ color: k, transparent: true, opacity: o, clippingPlanes: tagli });
function mostraIfc(M) {
  pulisci(); tipo = 'ifc'; elementi = M.elementi; const quote = new THREE.Box3(); let muri = 0; const presenti = new Set(elementi.map((e) => e.g));
  for (const e of elementi) { const b = new THREE.Box3(new THREE.Vector3(...e.b.slice(0, 3)), new THREE.Vector3(...e.b.slice(3))); tutto.union(b); if (e.g !== 'ext' && e.g !== 'loc') quote.union(b); if (e.g === 'par' || e.g === 'cop') { casa.union(b); muri++; } }
  // si inquadra l'edificio e non il lotto; senza un edificio riconoscibile, tutto ciò che non è terreno. Il taglio copre sempre ogni altezza
  if (muri < 4) casa.copy(quote); if (!quote.isEmpty()) { casa.min.y = quote.min.y; casa.max.y = quote.max.y; }
  for (const z of M.pezzi) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(z.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(z.nor, 3)); g.computeBoundingSphere(); g.computeBoundingBox();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: z.k, transparent: z.a < .99, opacity: z.a, depthWrite: z.a >= .99, side: THREE.DoubleSide, clippingPlanes: tagli, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 }));
    m.userData = { g: z.g, k: z.k, kf: z.kf, el: z.el, fine: z.fine }; gruppo.add(m); corpi.push(m);
  }
  for (const s of M.spigoli) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(s.pos, 3)); const rete = RETI.includes(s.g), o = new THREE.LineSegments(g, rete ? linea(new THREE.Color(s.k).multiplyScalar(.7), .8) : linea(0x24344f, .32)); o.userData = { g: s.g, o: o.material.opacity }; gruppo.add(o); corpi.push(o); }
  misure();
  // viste: solo quelle che nel modello hanno qualcosa da mostrare
  const c = [...presenti], reti = c.filter((g) => RETI.includes(g)), senza = c.filter((g) => g !== 'loc'), voci = [['Tutto', senza]];
  const P = piani(); for (const p of P) voci.push([p.n, senza.filter((g) => g !== 'cop'), p.y]);
  const agg = (n, g) => { g = g.filter((x) => presenti.has(x)); if (g.length && g.length < senza.length) voci.push([n, g]); };
  agg('Strutture', ['str']); if (reti.length > 1) agg('Impianti', RETI); agg('Climatizzazione', ['cli']); agg('Elettrico', ['ele']); agg('Antincendio', ['anti']); agg('Acqua', ['idr']); agg('Gas', ['gas']); if (presenti.has('loc')) voci.push(['Locali', ['loc', 'ext'].filter((x) => presenti.has(x))]);
  const colori = new Set(M.pezzi.map((z) => z.kf)); viste = voci; livelloZero = P.length ? P.zero : casa.min.y;
  const n = elementi.length; pronto(`${it(n, 0)} element${n === 1 ? 'o' : 'i'}`, colori.size > 2);
  if (M.saltati) avviso(`${M.saltati} elementi del file hanno una forma che non so disegnare: il modello è incompleto.`);
}
function piani() {   // quota di ogni piano dalle basi di pareti, porte, colonne e locali che contiene
  const per = new Map(); for (const e of elementi) if (e.p && /^(Wall|Door|Column|Space)/.test(e.cl)) (per.get(e.p) || per.set(e.p, []).get(e.p)).push(e.b[1]);
  let L = [...per].map(([n, v]) => ({ n, z: v.sort((a, b) => a - b)[v.length >> 1] })).sort((a, b) => a.z - b.z); L = L.filter((p, i) => !i || p.z - L[i - 1].z > 1);
  const zeroP = L.reduce((m, p) => Math.abs(p.z) < Math.abs(m) ? p.z : m, L[0]?.z ?? 0);
  if (L.length < 1) return L; L = L.map((p, i) => ({ n: p.n, y: Math.min(p.z + 2.2, i + 1 < L.length ? L[i + 1].z - .45 : 1e9) })).filter((p) => p.y > casa.min.y && p.y < casa.max.y); L.zero = zeroP; return L;
}
function pronto(testo, conColori) {
  $('sotto').textContent = testo; for (const i of ['piede', 'alto']) $(i).hidden = false; 
  const V = $('viste'); V.replaceChildren(...viste.map(([n], i) => { const b = document.createElement('button'); b.className = 'tondo'; b.textContent = n; b.onclick = () => { vista(i); }; return b; })); V.scrollLeft = 0;
  if (conColori) { const b = document.createElement('button'); b.className = 'tondo'; b.textContent = 'Colori del file'; b.setAttribute('aria-pressed', false); b.onclick = () => { coloriFile = !coloriFile; for (const c of corpi) if (c.isMesh) c.material.color.set(coloriFile ? c.userData.kf : c.userData.k); b.setAttribute('aria-pressed', coloriFile); sez.aggiorna(); }; V.append(b); }
  V.hidden = V.children.length < 2; dall = false; sez.nuovo(); vista(0); fase(''); requestAnimationFrame(posa); window.PRONTO = { elementi: elementi.length, corpi: corpi.length, viste: viste.map((v) => [v[0], v[2]]), cam, R, casa, tipo, sez };
}
function vista(i) {
  const [, g, y] = viste[i]; quale = i; togli(); const reti = tipo === 'ifc' && g.every((x) => RETI.includes(x));
  for (const c of corpi) { const filo = reti && c.isLineSegments && c.userData.g === 'par'; c.visible = !g || filo || g.includes(c.userData.g); if (c.isLineSegments) c.material.opacity = filo ? .1 : c.userData.o; }   // negli impianti restano i muri in filigrana
  taglia(y); sez.aggiorna(); viste.forEach((_, j) => $('viste').children[j]?.setAttribute('aria-pressed', j === i));
}

// un tocco breve sceglie; se il dito si sposta si sta girando la vista
let giu = null; const dita = new Set();
function ascolta() {
tela.addEventListener('pointerdown', (e) => { dita.add(e.pointerId); giu = dita.size === 1 ? [e.clientX, e.clientY, performance.now()] : null; });
tela.addEventListener('pointercancel', (e) => { dita.delete(e.pointerId); giu = null; });
const mia = tela; tela.addEventListener('webglcontextlost', (e) => { e.preventDefault(); setTimeout(() => { if (mia === tela) riprendi(); }, 900); }); tela.addEventListener('webglcontextrestored', disegna);
tela.addEventListener('pointerup', (e) => {
  dita.delete(e.pointerId); const g = giu; giu = null; if (!g || !gruppo || Math.hypot(e.clientX - g[0], e.clientY - g[1]) > 9 || performance.now() - g[2] > 600) return;
  const b = tela.getBoundingClientRect(), r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam);
  const x = r.intersectObjects(corpi.filter((m) => m.isMesh && m.visible), false).find((h) => sez.dentro(h.point)), f = sez.tocca(r); togli(); if (f && (!x || f.distance <= x.distance + raggio * 1e-4)) scegli(f); else if (x) scegli(x);
});
}
function scegli(x) {
  const u = x.object.userData; let i;
  if (tipo === 'ifc') { let a = 0, z = u.fine.length - 1; while (a < z) { const m = (a + z) >> 1; if (x.faceIndex < u.fine[m]) z = m; else a = m + 1; } i = u.el[a]; } else i = u.i;
  const e = elementi[i];
  if (tipo === 'ifc') {   // si ricompone l'elemento da tutti i corpi in cui è finito
    const parti = []; for (const c of corpi) if (c.isMesh) c.userData.el.forEach((k, j) => { if (k === i) parti.push([c, (j ? c.userData.fine[j - 1] : 0) * 9, c.userData.fine[j] * 9]); });
    const g = new THREE.BufferGeometry(); for (const n of ['position', 'normal']) { const o = new Float32Array(parti.reduce((s, p) => s + p[2] - p[1], 0)); let k = 0; for (const [c, a, z] of parti) { o.set(c.geometry.attributes[n].array.subarray(a, z), k); k += z - a; } g.setAttribute(n, new THREE.BufferAttribute(o, 3)); }
    sel = new THREE.Mesh(g, scelto); sel.userData.mia = true;
  } else { sel = new THREE.Mesh(e.mesh.geometry, scelto); sel.matrixAutoUpdate = false; sel.matrix.copy(e.mesh.matrixWorld); }
  sel.renderOrder = 1; scena.add(sel);
  const S = $('scheda'); S.querySelector('h2').textContent = e.n; S.querySelector('p').textContent = [e.c, e.p, e.file].filter(Boolean).join(', ');
  const d = new THREE.Box3().setFromObject(sel, true).getSize(new THREE.Vector3()), mm = raggio < 1, um = (v) => mm ? it(v * 1000, 1) : it(v, 2);
  const ing = ['Ingombro', `${um(d.x)} × ${um(d.z)} × ${um(d.y)} ${mm ? 'mm' : 'm'}`]; scrivi(tipo === 'ifc' ? [ing] : [ing, ['Triangoli', it(e.tri, 0)]]); S.hidden = false; S.scrollTop = 0; disegna();
  if (tipo === 'ifc') { attesaDati = i; S.dataset.ing = JSON.stringify(ing); lettore.postMessage({ op: 'dati', i }); }
}
const scrivi = (D) => $('scheda').querySelector('dl').replaceChildren(...D.flatMap(([k, v]) => { const a = document.createElement('dt'), c = document.createElement('dd'); a.textContent = k; c.textContent = v; return [a, c]; }));

// lettore IFC in un processo a parte; se si blocca per la memoria si riparte da zero
let lettore = null, esito = null;
function nuovoLettore() {
  lettore?.terminate(); lettore = new Worker(new URL('lettore_ifc.js', import.meta.url), { type: 'module' });
  lettore.onmessage = ({ data: q }) => { if (q.op === 'fase') fase(q.testo, q.quota); else if (q.op === 'modello') esito?.ok(q); else if (q.op === 'errore') esito?.no(new Error(q.memoria ? TROPPO : q.testo)); else if (q.op === 'dati' && q.i === attesaDati) scrivi([JSON.parse($('scheda').dataset.ing), ...q.d]); };
  lettore.onerror = (e) => { console.error(e.message); esito?.no(new Error(e.message ? TROPPO : 'Il lettore IFC non si è avviato. Chiudi il Visore e riaprilo.')); };
}
const TROPPO = 'La memoria di questo dispositivo non basta per il file. Prova con un modello più leggero, per esempio una sola disciplina.';

// si parte dalla scelta del file; i modelli aperti restano nell'elenco fino alla chiusura. L'esempio è un edificio inventato
const progetti = [], esempi = [{ n: 'Palazzina di esempio', url: 'esempi/palazzina.txt' }];
let attuale = -1, occupato = false;
function elenco() {
  $('modelli').replaceChildren(...progetti.map((p, i) => { const b = document.createElement('button'), s = document.createElement('span'); s.textContent = p.n; b.title = p.file?.name || p.n; b.setAttribute('aria-pressed', i === attuale); b.append(s); b.onclick = () => { if (i !== attuale) apri(i); }; return b; }));
  $('modelli').querySelector('[aria-pressed=true]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
}
async function leggi(p) {
  if (p.file) try { return await p.file.arrayBuffer(); } catch (e) { throw new Error(`Il file ${p.file.name} è stato spostato o modificato. Caricalo di nuovo.`); }
  const r = await fetch(p.url).catch(() => 0); if (!r.ok) throw new Error('Il modello non si è aperto. Chiudi il Visore e riaprilo.'); return r.arrayBuffer();
}
async function mostra(p) {
  fase('Leggo il file…'); await new Promise((r) => setTimeout(r, 40)); const dati = await leggi(p); if (!lettore) nuovoLettore();
  const M = await new Promise((ok, no) => { esito = { ok, no }; lettore.postMessage({ op: 'apri', file: [{ nome: p.file?.name || p.n, dati }] }, [dati]); });
  await assicuraTela(); mostraIfc(M); $('nome').textContent = M.progetto || p.n; document.title = `${M.progetto || p.n} - Visore 3D`; if (p.file) $('sotto').textContent = `${p.file.name}, ${$('sotto').textContent}`;
}
async function apri(i) {
  if (occupato) return; occupato = true; $('inizio').hidden = true; $('carica').disabled = true; $('avviso').hidden = true; window.PRONTO = null; const prima = attuale; ricorda('visore-apro', progetti[i].n);
  try { await mostra(progetti[i]); attuale = i; controlla().catch((e) => avviso(e.message)); const f = progetti[i].file; if (f) REC.ricorda(f, $('nome').textContent === progetti[i].n ? '' : $('nome').textContent).then(comandi); }
  catch (e) {
    console.error(e); if (e.message === TROPPO) { lettore?.terminate(); lettore = null; }
    progetti.splice(i, 1);
    // il progetto che si stava guardando si riapre, così la finestra non resta vuota
    if (prima >= 0) try { await mostra(progetti[prima]); } catch (x) { console.error(x); }
    else $('inizio').hidden = false;
    fase(''); avviso(/[a-z]{3} /i.test(e.message) && e.message.endsWith('.') ? e.message : 'Il file non si apre: sembra rovinato o incompleto.');
  } finally { ricorda('visore-apro'); occupato = false; $('carica').disabled = false; esito = null; elenco(); comandi(); }
}
async function carica(l) {
  if (!l.length || occupato) return; const f = l[0], est = f.name.split('.').pop().toLowerCase();
  if (l.length > 1) return avviso('Si carica un file IFC alla volta.');
  // conta il contenuto, non il nome: alcune app danno il file senza «.ifc» o con un altro finale
  const testa = await f.slice(0, 400).text().catch(() => null); if (testa == null || !f.size) return avviso(`${f.name || 'Il file'} è arrivato vuoto. Se sta in un archivio in rete, prima scaricalo sul dispositivo.`);
  if (!/ISO-10303-21/.test(testa) && (est !== 'ifc' || /^PK/.test(testa))) return avviso(/^image\/(?!vnd|x-d)/.test(f.type) || /^(png|jpe?g|heic|gif|webp)$/.test(est) ? `«${f.name}» è un'immagine, non un modello 3D. Scegli un file che finisce in .ifc.` : `«${f.name}» non è un modello IFC. Scegli un file che finisce in .ifc, oppure salva il progetto in formato IFC.`);
  const n = f.name.replace(/\.ifc$/i, ''), gia = progetti.findIndex((p) => p.file && p.file.name === f.name);
  if (gia >= 0) { progetti[gia].file = f; await apri(gia); } else { progetti.push({ n, file: f }); await apri(progetti.length - 1); }
}
// i modelli già aperti si richiamano dalla prima schermata, che col pulsante «Recenti» torna sopra il modello
const REC = recenti({ dove: $('recenti-qui'), avviso, apri: (f) => carica([f]) });
const comandi = () => { $('richiama').hidden = attuale < 0 || !REC.quanti; $('torna').hidden = attuale < 0; $('inizio').classList.toggle('sopra', attuale >= 0); };
const chiudiInizio = () => { if (attuale < 0 || $('inizio').hidden) return false; $('inizio').hidden = true; return true; };
$('richiama').onclick = () => { if (!occupato && !chiudiInizio()) { togli(); REC.mostra(); $('inizio').hidden = false; $('inizio').scrollTop = 0; } };
$('torna').onclick = chiudiInizio;
const campo = $('file'); if (MELA) campo.accept = 'application/octet-stream';   // su iPhone e iPad apre subito i file, senza foto e fotocamera; vale per ogni tipo di file
const scegliFile = () => { if (occupato) return; APP ? APP.scegli() : campo.click(); }; campo.onchange = () => { const l = [...campo.files]; campo.value = ''; carica(l); };
$('carica').onclick = $('scegli').onclick = scegliFile;
if (MELA) { $('aiuto').hidden = false; campo.addEventListener('cancel', () => { if (!$('inizio').hidden) $('aiuto').open = true; }); $('tutti').onclick = () => { campo.removeAttribute('accept'); scegliFile(); }; }
$('versione').textContent = `Visore 3D ${VERSIONE}`;
$('esempi').append(...esempi.map((p) => { const b = document.createElement('button'); b.className = 'tondo'; b.textContent = 'Guarda un esempio'; b.onclick = () => { if (occupato) return; const i = progetti.indexOf(p); apri(i >= 0 ? i : progetti.push(p) - 1); }; return b; }));
document.addEventListener('keydown', (e) => { if (e.ctrlKey && e.key.toLowerCase() === 'o') { e.preventDefault(); scegliFile(); } });
const area = $('area'); document.ondragover = (e) => { e.preventDefault(); area.classList.add('sopra'); }; document.ondragleave = (e) => { if (!e.relatedTarget) area.classList.remove('sopra'); }; document.ondrop = (e) => { e.preventDefault(); area.classList.remove('sopra'); carica([...e.dataTransfer.files]); };
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(riprendi, 500); });   // succede tornando da un'altra app

// file consegnato dall'app Android: scelto dall'elenco, aperto con «Apri con» o mandato con «Condividi»
window.visoreFile = async (stato, nome, n) => {
  if (stato === 'arrivo') { $('avviso').hidden = true; return fase('Ricevo il file…'); }
  if (stato === 'errore') { if (!occupato) fase(''); return avviso('Il file non è arrivato. Se sta in un archivio in rete, controlla la connessione e riprova.'); }
  while (occupato) await new Promise((r) => setTimeout(r, 200));
  try { const r = await fetch(`aperto/${n}`); if (!r.ok) throw 0; const b = await r.blob(); fase(''); await carica([new File([b], nome)]); }
  catch (e) { fase(''); avviso('Il file non si è aperto. Riprova.'); }
};
window.visoreIndietro = () => { if (!$('avviso').hidden) { $('avviso').hidden = true; return true; } if (!$('scheda').hidden) { togli(); return true; } return chiudiInizio() || sez.chiudi(); };

window.VISORE_VIVO = true; elenco(); REC.mostra();
// se l'ultima apertura si è interrotta a metà, il sistema ha chiuso la pagina per mancanza di memoria
const rotto = ricordato('visore-apro'); if (rotto) { ricorda('visore-apro'); avviso(`«${rotto}» non si è aperto: di solito è troppo grande per la memoria di questo dispositivo. Prova con un modello più leggero.`); }
if (!APP && !SULLA_HOME && MELA) {
  $('passi').innerHTML = 'Per averlo come app: tocca Condividi <svg viewBox="0 0 18 20" fill="none" stroke="#14418f" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 7H3v11h12V7h-3M9 12V2M5.800 5 9 1.800 12.200 5"/></svg> in Safari, poi «Aggiungi alla schermata Home».'; $('passi').hidden = false;
}
if (!APP && 'serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch((e) => console.warn(e));
APP?.pronto();
