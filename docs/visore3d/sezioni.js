// Sezioni del modello: un piano orizzontale e due verticali, usabili insieme, con le facce tagliate piene.
// Codice comune a Windows, iPhone, iPad e Android. Crea da sé i propri comandi dentro «dove».
//   creaSezioni({ dove, scena, disegna, guarda, modello })
//   intero(): rimette l'inquadratura iniziale quando si tolgono le sezioni dopo «Di fronte» (facoltativa)
//   modello() → { corpi, elementi, casa, raggio, zero, coloriFile }   (corpi: mesh con userData {g, k, kf, el, fine})
//   guarda(x, y, z, box): inquadra da quella direzione il modello, o solo l'ingombro box (THREE.Box3) se c'è
// Restituisce { piani, dentro(p), nuovo(), orizzontale(y|null), aggiorna(), tocca(raggio3D), togli(), chiudi() }.
import * as THREE from './lib/three.module.min.js';

const LONTANO = 1e6, NOMI = ['Orizzontale', 'Trasversale', 'Longitudinale'], PASSI = 10000;
const SPIEGA = ['Taglia il modello a una certa altezza, come una pianta', 'Taglia in verticale attraverso il lato corto', 'Taglia in verticale lungo il lato lungo'];
const STILE = `.sez{padding:8px 12px 0;font-size:14px}.sez-scelte{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center}.sez-scelte>span{padding:0 2px 0 4px}
.sez-scelte [aria-pressed=true]{background:#b4451f;border-color:#b4451f;color:#fff}
.sez-riga{display:grid;grid-template-columns:104px minmax(60px,1fr) 78px auto auto;align-items:center;gap:4px 10px;padding:4px 4px 0}
.sez .tondo{white-space:nowrap}.sez input{height:44px;margin:0;width:100%;accent-color:#b4451f}.sez-riga output{text-align:right;font-variant-numeric:tabular-nums;width:auto}
.sez-angolo{display:flex;align-items:center;gap:8px;margin-left:8px}.sez-angolo input{width:130px}.sez-angolo output{width:40px}
@media (max-width:600px){.sez{padding:6px 10px 0}.sez-scelte{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.sez-scelte::-webkit-scrollbar{display:none}.sez-scelte>*{flex:none}.sez-riga{grid-template-columns:1fr auto auto auto;gap:0 8px}.sez-riga label{grid-column:1}.sez-riga input{grid-column:1/-1;grid-row:2}}
@media (max-width:600px),(max-height:500px){.sez-riga:not(.ora),.sez-lungo,.sez-scelte:has(.sez-via:not([hidden]))>span{display:none}.sez-via{order:-1;position:sticky;left:0;z-index:1;box-shadow:0 0 0 4px #fff,-22px 0 0 4px #fff}}
@media (max-height:500px){footer:has(>.sez){flex-wrap:wrap}.sez{display:contents}.sez-righe{flex:1 1 100%;padding:0 12px}.sez-scelte{flex:1 1 45%;min-width:0;margin-left:12px;padding-right:12px;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.sez-scelte>*{flex:none}.sez-riga{grid-template-columns:auto minmax(60px,1fr) 70px auto auto;padding-top:0}.sez-riga label{grid-column:auto}.sez-riga input{grid-column:auto;grid-row:auto}}`;
const el = (t, p = {}, ...f) => { const e = Object.assign(document.createElement(t), p); e.append(...f); return e; };
const it = (n, d) => n.toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d });

export function creaSezioni({ dove, scena, disegna, guarda, modello, intero }) {
  if (!document.getElementById('sez-stile')) document.head.append(el('style', { id: 'sez-stile', textContent: STILE }));
  const S = NOMI.map((n, i) => ({ i, n, su: false, t: .5, inv: false, a: 0, z: 1, base: 0, v: new THREE.Vector3(0, 1, 0), p: new THREE.Plane(new THREE.Vector3(0, -1, 0), LONTANO), lento: 0 }));
  const piani = S.map((s) => s.p); let asse = 0, angolo = 0, lungoX = true, pronto = false, fronte = false;
  // le facce del taglio si vedono solo dove gli altri due piani non hanno già tolto il modello
  for (const s of S) {
    const altri = piani.filter((p) => p !== s.p);
    s.pieno = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, clippingPlanes: altri, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    s.bordo = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x10203a, clippingPlanes: altri }));
    s.pieno.userData = { el: [], fine: [] }; s.pieno.frustumCulled = s.bordo.frustumCulled = false; s.bordo.renderOrder = 2; s.pieno.visible = s.bordo.visible = false; scena.add(s.pieno, s.bordo);
  }

  // comandi
  const bottone = (t, titolo, f) => { const b = el('button', { className: 'tondo', textContent: t, title: titolo, type: 'button' }); b.onclick = f; return b; };
  const scelte = el('div', { className: 'sez-scelte' }, el('span', { textContent: 'Sezioni' })), righe = el('div', { className: 'sez-righe' });
  const unaRiga = matchMedia('(max-width:600px),(max-height:500px)');
  const ora = (s) => { for (const x of S) x.riga.classList.toggle('ora', x === s); };
  for (const s of S) {
    s.b = bottone(s.n, SPIEGA[s.i], () => { if (s.su && unaRiga.matches && !s.riga.classList.contains('ora')) return ora(s); s.su ? spegni(s) : accendi(s); }); scelte.append(s.b);
    s.r = el('input', { type: 'range', min: 0, max: PASSI, step: 1, id: 'sez-' + s.i }); s.o = el('output'); s.r.oninput = () => { s.t = s.r.value / PASSI; muovi(s); };
    s.riga = el('div', { className: 'sez-riga', hidden: true }, el('label', { textContent: s.n, htmlFor: s.r.id }), s.r, s.o,
      bottone('Inverti lato', 'Mostra l\'altra parte del modello', () => { s.inv = !s.inv; muovi(s); }), bottone('Di fronte', 'Guarda il taglio di fronte', () => { const n = s.p.normal; fronte = true; guarda(-n.x, -n.y, s.i ? -n.z : .001, ingombro(s)); }));
    righe.append(s.riga);
  }
  const ruota = el('input', { type: 'range', min: -90, max: 90, step: 1, value: 0, ariaLabel: 'Ruota le sezioni verticali' }), gradi = el('output', { textContent: '0°' });
  const giro = el('div', { className: 'sez-angolo', hidden: true }, el('span', { textContent: 'Ruota' }), ruota, gradi), via = bottone('Togli', 'Torna al modello intero', () => togli()); via.classList.add('sez-via'); via.append(el('span', { className: 'sez-lungo', textContent: '\u00a0sezioni' })); via.hidden = true;
  ruota.oninput = () => { angolo = +ruota.value; gradi.textContent = angolo + '°'; assi(); for (const s of S) if (s.i && s.su) muovi(s); };
  scelte.append(via, giro); const tutto = el('div', { className: 'sez' }, scelte, righe); dove.append(tutto);

  function comandi() { for (const s of S) { s.b.setAttribute('aria-pressed', s.su); s.riga.hidden = !s.su; } giro.hidden = !S[1].su && !S[2].su; via.hidden = !S.some((s) => s.su); if (!S.some((s) => s.su && s.riga.classList.contains('ora'))) ora(S.find((s) => s.su)); }
  function accendi(s, t = .5, inv = false) { if (!pronto) return; s.su = true; s.t = t; s.inv = inv; ora(s); comandi(); muovi(s); }
  function spegni(s) { s.su = false; comandi(); muovi(s); torna(); }
  function torna() { if (fronte && !S.some((s) => s.su)) { fronte = false; intero?.(); } }
  function togli() { angolo = 0; ruota.value = 0; gradi.textContent = '0°'; for (const s of S) s.su = false; assi(); comandi(); for (const s of S) muovi(s); torna(); }

  function muovi(s) {   // porta il piano dove dice il cursore e rifà la faccia tagliata
    const M = modello(), d = s.a + (s.z - s.a) * s.t, mm = M.raggio < 1;
    if (s.su) { s.p.normal.copy(s.v).multiplyScalar(s.inv ? 1 : -1); s.p.constant = s.inv ? -d : d; } else { s.p.normal.set(0, -1, 0); s.p.constant = LONTANO; }
    s.r.value = Math.round(s.t * PASSI); const q = d - (s.i ? s.base : M.zero); s.o.textContent = mm ? it(q * 1000, 0) + ' mm' : it(q, 2) + ' m'; s.r.setAttribute('aria-valuetext', s.o.textContent);
    clearTimeout(s.dopo);
    if (s.su && s.lento > 150) { vuota(s); s.dopo = setTimeout(() => { taglia(s); disegna(); }, 160); } else taglia(s);   // modelli enormi: la faccia piena arriva quando il cursore si ferma
    disegna();
  }
  function ingombro(s) {   // parte di taglio davvero visibile, dentro l'edificio
    const M = modello(), b = new THREE.Box3(), v = new THREE.Vector3(), p = s.bordo.visible ? s.bordo.geometry.attributes.position : null, largo = M.casa.clone().expandByScalar(M.raggio * .02); if (p) for (let i = 0; i < p.count; i++) if (largo.containsPoint(v.fromBufferAttribute(p, i)) && piani.every((q) => q === s.p || q.distanceToPoint(v) >= 0)) b.expandByPoint(v);
    return b.isEmpty() ? null : b;
  }
  function vuota(s) { s.pieno.visible = s.bordo.visible = false; }
  function taglia(s) {
    vuota(s); if (!s.su || !pronto) return; const inizio = performance.now(), M = modello(), r = calcola(M, s.p);
    for (const [o, pos] of [[s.pieno, r.pos], [s.bordo, r.linee]]) { o.geometry.dispose(); o.geometry = new THREE.BufferGeometry(); o.geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3)); o.visible = pos.length > 0; }
    const q = s.p.normal; const nor = new Float32Array(r.pos.length); for (let i = 0; i < nor.length; i += 3) { nor[i] = -q.x; nor[i + 1] = -q.y; nor[i + 2] = -q.z; }
    s.pieno.geometry.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); s.pieno.geometry.setAttribute('color', new THREE.BufferAttribute(r.col, 3)); s.pieno.userData = { el: r.el, fine: r.fine }; s.lento = performance.now() - inizio;
  }

  function assi() {   // direzioni e corsa dei due tagli verticali: seguono i muri dell'edificio, non gli assi del file
    const M = modello(), c = M.casa.getCenter(new THREE.Vector3()), a = asse + THREE.MathUtils.degToRad(angolo), x = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), z = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));
    const corsa = (v) => { let lo = Infinity, hi = -Infinity; for (const e of M.elementi) { if (e.g === 'ext' || e.g === 'loc') continue; const b = e.b, m = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2]; if (m[0] < M.casa.min.x || m[0] > M.casa.max.x || m[2] < M.casa.min.z || m[2] > M.casa.max.z) continue; const k = m[0] * v.x + m[2] * v.z, h = (b[3] - b[0]) / 2 * Math.abs(v.x) + (b[5] - b[2]) / 2 * Math.abs(v.z); lo = Math.min(lo, k - h); hi = Math.max(hi, k + h); } if (!(hi > lo)) { const k = c.dot(v); lo = k - M.raggio; hi = k + M.raggio; } return [lo, hi]; };
    const X = corsa(x), Z = corsa(z); if (!angolo) lungoX = X[1] - X[0] >= Z[1] - Z[0];
    // si toglie per prima la parte verso chi guarda nella vista iniziale (-.62, .62, 1)
    for (const [s, v, [lo, hi]] of [[S[1], lungoX ? x : z, lungoX ? X : Z], [S[2], lungoX ? z : x, lungoX ? Z : X]]) { const verso = -.62 * v.x + v.z < 0 ? -1 : 1; s.v.copy(v).multiplyScalar(verso); [s.a, s.z] = verso > 0 ? [lo, hi] : [-hi, -lo]; s.base = s.a; }
    S[0].v.set(0, 1, 0); S[0].a = M.casa.min.y; S[0].z = M.casa.max.y;
  }
  return {
    piani,
    dentro: (p) => S.every((s) => !s.su || s.p.distanceToPoint(p) >= -1e-4 * Math.max(1, modello().raggio)),
    nuovo() { pronto = true; asse = direzione(modello()); for (const s of S) s.lento = 0; togli(); },
    svuota() { pronto = fronte = false; for (const s of S) { s.su = false; clearTimeout(s.dopo); vuota(s); s.p.normal.set(0, -1, 0); s.p.constant = LONTANO; } comandi(); },
    orizzontale(y) { const s = S[0]; if (y == null) return s.su ? spegni(s) : undefined; accendi(s, THREE.MathUtils.clamp((y - s.a) / (s.z - s.a || 1), 0, 1)); },
    aggiorna() { for (const s of S) if (s.su) taglia(s); disegna(); },
    tocca: (r) => r.intersectObjects(S.filter((s) => s.su && s.pieno.visible).map((s) => s.pieno), false).find((h) => S.every((s) => !s.su || s.pieno === h.object || s.p.distanceToPoint(h.point) >= 0)),
    togli, chiudi() { const c = S.some((s) => s.su); if (c) togli(); return c; },
    stato: () => S.map((s) => ({ n: s.n, su: s.su, t: s.t, inv: s.inv, ms: Math.round(s.lento), facce: s.pieno.visible ? s.pieno.geometry.attributes.position.count / 3 : 0, normale: s.p.normal.toArray(), corsa: [s.a, s.z] })), asse: () => THREE.MathUtils.radToDeg(asse),
  };
}

// direzione prevalente delle pareti, fra -45° e 45°
function direzione({ corpi, raggio }) {
  for (const gr of [['par'], ['str', 'cop'], null]) {
    const isto = new Float64Array(180), L = corpi.filter((c) => c.isMesh && (gr ? gr.includes(c.userData.g) : c.userData.g !== 'ext')); let tot = 0; const n = L.reduce((s, c) => s + c.geometry.attributes.position.count / 3, 0), passo = Math.max(1, Math.floor(n / 150000)), V = [];
    for (const c of L) { const p = c.geometry.attributes.position.array; for (let i = 0; i + 8 < p.length; i += 9 * passo) {
      const ax = p[i + 3] - p[i], ay = p[i + 4] - p[i + 1], az = p[i + 5] - p[i + 2], bx = p[i + 6] - p[i], by = p[i + 7] - p[i + 1], bz = p[i + 8] - p[i + 2], nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, ar = Math.hypot(nx, ny, nz);
      if (!ar || Math.abs(ny) > .1 * ar) continue; let g = Math.atan2(nz, nx) * 180 / Math.PI; g = ((g % 90) + 90) % 90; isto[Math.floor(g * 2) % 180] += ar; tot += ar; V.push(g, ar); } }
    if (tot < raggio * raggio * 1e-4) continue;
    let m = 0; for (let i = 0; i < 180; i++) if (isto[i] + isto[(i + 1) % 180] > isto[m] + isto[(m + 1) % 180]) m = i;
    const cen = (m + 1) / 2; let s = 0, w = 0; for (let i = 0; i < V.length; i += 2) { const d = ((V[i] - cen + 135) % 90) - 45; if (Math.abs(d) < .75) { s += d * V[i + 1]; w += V[i + 1]; } }
    let g = cen + (w ? s / w : 0); if (g > 45) g -= 90; return Math.abs(g) < .05 ? 0 : g * Math.PI / 180;
  }
  return 0;
}

// Interseca gli elementi visibili col piano: contorni esatti e, dove il contorno si chiude, faccia piena.
function calcola({ corpi, elementi, casa, raggio, coloriFile }, piano) {
  const n = piano.normal, c = piano.constant, nx = n.x, ny = n.y, nz = n.z, T = Math.abs(ny) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), B = new THREE.Vector3().crossVectors(n, T), O = casa.getCenter(new THREE.Vector3()), u = Math.max(raggio * 2e-6, 1e-6), K = 2 ** 26;
  const pos = [], col = [], linee = [], el = [], fine = []; let tri = 0; const colore = new THREE.Color(), ROSSO = new THREE.Color(0xb02a12);   // rosso mattone, come nelle tavole di sezione, con un resto del colore dell'elemento
  for (const m of corpi) {
    if (!m.isMesh || !m.visible || m.userData.g === 'loc') continue; const P = m.geometry.attributes.position.array, U = m.userData; colore.setHex(coloriFile ? U.kf : U.k).lerp(ROSSO, .65);
    for (let j = 0; j < U.el.length; j++) {
      const b = elementi[U.el[j]].b, d = nx * (b[0] + b[3]) / 2 + ny * (b[1] + b[4]) / 2 + nz * (b[2] + b[5]) / 2 + c, r = (Math.abs(nx) * (b[3] - b[0]) + Math.abs(ny) * (b[4] - b[1]) + Math.abs(nz) * (b[5] - b[2])) / 2; if (Math.abs(d) > r + u) continue;
      const nodi = new Map(), XYZ = [], viste = new Set(), vicini = [];
      const taglio = (i, k, di, dk) => {   // stesso spigolo, stesso punto: si parte sempre dallo stesso estremo
        if (P[i] > P[k] || P[i] === P[k] && (P[i + 1] > P[k + 1] || P[i + 1] === P[k + 1] && P[i + 2] > P[k + 2])) { const a = i; i = k; k = a; const e = di; di = dk; dk = e; }
        const f = di / (di - dk), x = P[i] + (P[k] - P[i]) * f, y = P[i + 1] + (P[k + 1] - P[i + 1]) * f, z = P[i + 2] + (P[k + 2] - P[i + 2]) * f, X = x - O.x, Y = y - O.y, Z = z - O.z;
        const key = Math.round((X * T.x + Y * T.y + Z * T.z) / u) * K + Math.round((X * B.x + Y * B.y + Z * B.z) / u); let q = nodi.get(key); if (q === undefined) { q = vicini.length; nodi.set(key, q); XYZ.push(x, y, z); vicini.push([]); } return q;
      };
      for (let i = (j ? U.fine[j - 1] : 0) * 9, e = U.fine[j] * 9; i < e; i += 9) {
        const d0 = nx * P[i] + ny * P[i + 1] + nz * P[i + 2] + c, d1 = nx * P[i + 3] + ny * P[i + 4] + nz * P[i + 5] + c, d2 = nx * P[i + 6] + ny * P[i + 7] + nz * P[i + 8] + c, s0 = d0 >= 0, s1 = d1 >= 0, s2 = d2 >= 0; if (s0 === s1 && s1 === s2) continue;
        let p, q; if (s0 !== s1 && s0 !== s2) { p = taglio(i, i + 3, d0, d1); q = taglio(i, i + 6, d0, d2); } else if (s1 !== s0 && s1 !== s2) { p = taglio(i + 3, i, d1, d0); q = taglio(i + 3, i + 6, d1, d2); } else { p = taglio(i + 6, i, d2, d0); q = taglio(i + 6, i + 3, d2, d1); }
        if (p === q) continue; const k = Math.min(p, q) * K + Math.max(p, q); if (viste.has(k)) continue; viste.add(k); vicini[p].push(q); vicini[q].push(p); for (const w of [p, q]) linee.push(XYZ[w * 3], XYZ[w * 3 + 1], XYZ[w * 3 + 2]);
      }
      if (viste.size < 3) continue;
      // giri chiusi
      const giri = [], stacca = (a, b) => { const v = vicini[a]; v.splice(v.indexOf(b), 1); };
      for (let s = 0; s < vicini.length; s++) while (vicini[s].length) {
        const g = [s]; let a = s; for (;;) { if (!vicini[a].length) break; const b = vicini[a][0]; stacca(a, b); stacca(b, a); if (b === s) { a = s; break; } g.push(b); a = b; }
        if (a !== s || g.length < 3) continue; const pt = g.map((w) => { const X = XYZ[w * 3] - O.x, Y = XYZ[w * 3 + 1] - O.y, Z = XYZ[w * 3 + 2] - O.z; return new THREE.Vector2(X * T.x + Y * T.y + Z * T.z, X * B.x + Y * B.y + Z * B.z); });
        const area = THREE.ShapeUtils.area(pt); if (Math.abs(area) > u * u) giri.push({ g, pt, area: Math.abs(area), segno: area > 0, liv: 0, buchi: [] });
      }
      giri.sort((a, b) => b.area - a.area);
      giri.forEach((g, i) => { const mx = (g.pt[0].x + g.pt[1].x) / 2, my = (g.pt[0].y + g.pt[1].y) / 2; for (let k = i - 1; k >= 0; k--) if (contiene(giri[k].pt, mx, my)) { g.liv = giri[k].liv + 1; if (g.liv & 1) giri[k].buchi.push(g); break; } });
      const prima = tri;
      for (const g of giri) {
        if (g.liv & 1) continue; if (!g.segno) { g.g.reverse(); g.pt.reverse(); } for (const h of g.buchi) if (h.segno) { h.g.reverse(); h.pt.reverse(); }
        const ids = [g, ...g.buchi].flatMap((h) => h.g); for (const t of THREE.ShapeUtils.triangulateShape(g.pt, g.buchi.map((h) => h.pt))) { for (const q of t) { const w = ids[q] * 3; pos.push(XYZ[w], XYZ[w + 1], XYZ[w + 2]); col.push(colore.r, colore.g, colore.b); } tri++; }
      }
      if (tri > prima) { el.push(U.el[j]); fine.push(tri); }
    }
  }
  return { pos: new Float32Array(pos), col: new Float32Array(col), linee: new Float32Array(linee), el, fine };
}
function contiene(p, x, y) { let d = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i].y > y) !== (p[j].y > y) && x < (p[j].x - p[i].x) * (y - p[i].y) / (p[j].y - p[i].y) + p[i].x) d = !d; return d; }
