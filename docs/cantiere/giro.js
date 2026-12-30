// App di cantiere 0.6: giro del cantiere con foto agganciate alla pianta, anche a 360°, e confronto a occhio col modello. Proprietario: tutti i diritti riservati.
// La pianta e la vista del modello si disegnano qui, dal modello già sul telefono: vanno anche senza rete. Niente riconoscimento automatico e niente misure dalle foto.
const GIRO = {
  esiti: { come: 'Come da modello', diverso: 'Diverso', non_fatto: 'Non ancora fatto' }, ALTEZZA: 1.6,
  sotto() { const u = C.dati.giro?.ultimo; return u ? `ultimo giro il ${itData(u.data)}, ${quanti(u.punti.length, 'punto', 'punti')}` : 'foto agganciate alla pianta, anche a 360°'; },
  nomePiano: (p) => (/piano|copertura|fondaz/i.test(p) ? p : `Piano ${p}`),
  piani() { return V.piani.filter((p) => p.el.size); },
};
async function apriModelloPer(titolo) {                 // il modello serve in memoria: si apre una volta sola, a schermo
  if (telaio && V) return true; await modello('guarda'); $('titolo').textContent = titolo; return !!V && !!telaio;
}
// ---- disegni dal modello
const conModello = (fa) => {                            // lo schermo del viewer si usa per un disegno e poi torna com'era
  const w = telaio.contentWindow, { THREE, renderer, scene } = w.PVFX, pr = renderer.getPixelRatio(), s = renderer.getSize(new THREE.Vector2()), G = new Set(w.PVIFC.modelli.map((m) => m.gruppo)), via = [], bg = scene.background, ov = scene.overrideMaterial, om = renderer.shadowMap.autoUpdate;
  for (const o of scene.children) if (o.visible && !o.isLight && !G.has(o) && (o.isMesh || o.isLine || o.isLineSegments || o.isSprite || o.isGroup)) { o.visible = false; via.push(o); }
  try { return fa({ THREE, renderer, scene, w, foto(cam, l, h) { renderer.setPixelRatio(1); renderer.setSize(l, h, false); renderer.render(scene, cam); const c = document.createElement('canvas'); c.width = l; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(renderer.domElement, 0, 0, l, h); return { c, x }; } }); }
  finally { for (const o of via) o.visible = true; scene.background = bg; scene.overrideMaterial = ov; renderer.shadowMap.autoUpdate = om; renderer.setPixelRatio(pr); renderer.setSize(s.x, s.y, false); }
};
const jpeg = (c, q = 0.85) => new Promise((ok) => c.toBlob(ok, 'image/jpeg', q));
async function disegnaPianta(p) {                      // taglio a 1,20 m dal pavimento, visto dall'alto: scuro ciò che è tagliato
  const x = conModello(({ THREE, scene, foto }) => {
    scene.updateMatrixWorld(true); const b = new THREE.Box3(), t = new THREE.Box3(); for (const e of p.el) for (const m of e.mesh) { m.geometry.boundingBox || m.geometry.computeBoundingBox(); b.union(t.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld)); }
    if (b.isEmpty()) return null; b.expandByScalar(0.6); const dx = b.max.x - b.min.x, dz = b.max.z - b.min.z, k = 1500 / Math.max(dx, dz), w = Math.round(dx * k), h = Math.round(dz * k), y = p.base + 1.2;
    const cam = new THREE.OrthographicCamera(-dx / 2, dx / 2, dz / 2, -dz / 2, 0, 1.9); cam.position.set((b.min.x + b.max.x) / 2, y, (b.min.z + b.max.z) / 2); cam.up.set(0, 0, -1); cam.lookAt(cam.position.x, y - 1, cam.position.z);
    scene.overrideMaterial = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying vec3 n;void main(){n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 n;void main(){gl_FragColor=gl_FrontFacing?vec4(vec3(.93-.10*(1.-abs(normalize(n).y))),1.):vec4(.20,.25,.23,1.);}' });
    scene.background = new THREE.Color(0xffffff); const f = foto(cam, w, h); scene.overrideMaterial.dispose(); return { c: f.c, d: { piano: p.nome, x0: b.min.x, z0: b.min.z, dx, dz } };
  });
  return x && { ...x.d, blob: await jpeg(x.c, 0.88) };
}
function pavimento(p, x, z) {                          // quota su cui si sta in piedi in quel punto
  return conModello(({ THREE, scene, w }) => { const r = new THREE.Raycaster(new THREE.Vector3(x, p.base + 1.2, z), new THREE.Vector3(0, -1, 0), 0, 2.2), h = r.intersectObjects(w.PVIFC.modelli.map((m) => m.gruppo), true); return h.length ? h[0].point.y : p.base; });
}
async function vistaModello(P) {                       // sfera del modello dal punto della foto, ed elementi che si vedono da lì
  const N = 768, LW = 2048, LH = 1024;
  const { facce, visibili } = conModello(({ THREE, scene, foto, w }) => {
    const cam = new THREE.PerspectiveCamera(90, 1, 0.05, 2000); cam.position.set(P.x, P.y, P.z); scene.background = new THREE.Color(0xdfe9ee);
    const facce = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 1, 0], [0, -1, 0]].map(([x, y, z], i) => { cam.up.set(0, i < 4 ? 1 : 0, i === 4 ? 1 : i === 5 ? -1 : 0); cam.lookAt(P.x + x, P.y + y, P.z + z); return foto(cam, N, N).x.getImageData(0, 0, N, N).data; });
    const E = new Map(), r = new THREE.Raycaster(), gr = w.PVIFC.modelli.map((m) => m.gruppo), da = new THREE.Vector3(P.x, P.y, P.z); r.far = 25;
    for (let a = 0; a < 60; a++) for (let b = -7; b <= 9; b++) {
      const yaw = a * 6 - 180, pitch = b * 8, h = r.set(da, new THREE.Vector3(...GiroVista.dir(yaw, pitch))) || r.intersectObjects(gr, true).find((q) => q.object.visible); if (!h) continue;
      const e = h.object.userData.el; if (!e?.guid) continue; const x = E.get(e.guid) || { e, n: 0, L: [] }; x.n += Math.abs(pitch) > 20 ? 0.12 : Math.cos(pitch * Math.PI / 180);      // prima quello che si ha davanti, poi pavimento e soffitto
      x.L.push([yaw, pitch, h.distance]); E.set(e.guid, x);
    }
    const visibili = [...E.values()].sort((a, b) => b.n - a.n).slice(0, 40).map(({ e, L }) => {      // la direzione è quella del raggio più vicino al centro di ciò che si vede
      const m = L.reduce((s, q) => GiroVista.dir(q[0], q[1]).map((v, i) => v + s[i]), [0, 0, 0]), c = GiroVista.angoli(m), v = L.reduce((k, q) => { const d = GiroVista.distanza({ yaw: q[0], pitch: q[1] }, c); return d < k.d ? { d, q } : k; }, { d: 999, q: L[0] }).q;
      return { guid: e.guid, nome: nomeEl(e.guid), yaw: v[0], pitch: v[1], dist: +v[2].toFixed(1) };
    });
    return { facce, visibili };
  });
  const c = document.createElement('canvas'); c.width = LW; c.height = LH; const x = c.getContext('2d'), I = x.createImageData(LW, LH), O = I.data;
  for (let j = 0; j < LH; j++) {
    const p = (0.5 - (j + 0.5) / LH) * Math.PI, sp = Math.sin(p), cp = Math.cos(p);
    for (let i = 0; i < LW; i++) {
      const y = ((i + 0.5) / LW - 0.5) * 2 * Math.PI, dx = Math.sin(y) * cp, dz = -Math.cos(y) * cp, ax = Math.abs(dx), ay = Math.abs(sp), az = Math.abs(dz); let f, s, t;
      if (ay >= ax && ay >= az) { f = sp > 0 ? 4 : 5; s = dx / ay; t = (sp > 0 ? dz : -dz) / ay; } else if (az >= ax) { f = dz < 0 ? 0 : 2; s = (dz < 0 ? dx : -dx) / az; t = sp / az; } else { f = dx > 0 ? 1 : 3; s = (dx > 0 ? dz : -dz) / ax; t = sp / ax; }
      const u = Math.max(0, Math.min(N - 1.001, (s + 1) / 2 * N - 0.5)), v = Math.max(0, Math.min(N - 1.001, (1 - t) / 2 * N - 0.5)), u0 = u | 0, v0 = v | 0, a = u - u0, b = v - v0, k = (v0 * N + u0) * 4, D = facce[f], q = (j * LW + i) * 4;
      for (let z = 0; z < 3; z++) O[q + z] = (D[k + z] * (1 - a) + D[k + 4 + z] * a) * (1 - b) + (D[k + N * 4 + z] * (1 - a) + D[k + N * 4 + 4 + z] * a) * b; O[q + 3] = 255;
    }
  }
  x.putImageData(I, 0, 0); return { blob: await jpeg(c, 0.82), visibili };
}
// ---- fotografie
async function focale(f) {                              // lunghezza focale equivalente a 35 mm, dai dati della foto: dice quanto è largo il campo
  try {
    const v = new DataView(await f.slice(0, 131072).arrayBuffer()); if (v.getUint16(0) !== 0xffd8) return 0; let p = 2;
    while (p < v.byteLength - 12 && v.getUint8(p) === 0xff) {
      if (v.getUint16(p) === 0xffe1 && v.getUint32(p + 4) === 0x45786966) {
        const t = p + 10, le = v.getUint16(t) === 0x4949, s = (o) => v.getUint16(o, le), l = (o) => v.getUint32(o, le), trova = (d, tag) => { for (let i = 0; i < s(d); i++) { const e = d + 2 + i * 12; if (s(e) === tag) return e; } return 0; };
        const x = trova(t + l(t + 4), 0x8769); if (!x) return 0; const e = trova(t + l(x + 8), 0xa405); return e ? s(e + 8) : 0;
      } p += 2 + v.getUint16(p + 2);
    }
  } catch (e) { /* foto senza dati: si usa il valore comune */ } return 0;
}
async function leggiFoto(f) {                           // ridotta e riscritta: niente posizione GPS né altri dati nascosti nel file
  const im = await createImageBitmap(f, { imageOrientation: 'from-image' }), r = im.width / im.height, sfera = Math.abs(r - 2) < 0.02 && im.width >= 2000, m = sfera ? 4096 : 1920, k = Math.min(1, m / Math.max(im.width, im.height)), c = el('canvas', { width: Math.round(im.width * k), height: Math.round(im.height * k) });
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); im.close?.(); const mm = sfera ? 0 : await focale(f) || 26, lato = r >= 1 ? 36 : 24;
  return { blob: await jpeg(c, sfera ? 0.76 : 0.82), presa: iso(), tipo: sfera ? 'sfera' : 'piana', yaw: 0, pitch: 0, fov: sfera ? 360 : +(2 * Math.atan(lato / 2 / mm) * 180 / Math.PI).toFixed(1), asp: +(c.width / c.height).toFixed(4) };
}
const immagine = (blob) => new Promise((ok, no) => { const i = new Image(), u = URL.createObjectURL(blob); i.onload = () => { ok(i); setTimeout(() => URL.revokeObjectURL(u), 2000); }; i.onerror = () => no(new Error('Questa immagine non si può leggere.')); i.src = u; });

// ---- il giro
let vistaGiro = null; const chiudiVista = () => { vistaGiro?.chiudi(); vistaGiro = null; };
function schermoGiro(titolo, sotto, indietro, ...f) { chiudiVista(); schermata(titolo, sotto, ...f); $('indietro').onclick = () => { chiudiVista(); indietro(); }; }
async function giro(pianoVoluto) {
  if (!document.getElementById('gv-css')) document.head.append(el('style', { id: 'gv-css', text: GiroVista.CSS }));
  if (!await apriModelloPer('Giro con foto')) return;
  V.seleziona(null); colora(); const P = GIRO.piani(); if (!P.length) { await casa(); avvisa('Il modello non ha piani: qui il giro non si può fare.', 6000); return; }
  const d = structuredClone(await bozza('giro', { data: oggi(), piano: P[0].nome, piante: [], punti: [] })), salva = () => tieni('giro', d); if (pianoVoluto) d.piano = pianoVoluto;
  const p = P.find((x) => x.nome === d.piano) || P[0]; d.piano = p.nome;
  let t = d.piante.find((x) => x.piano === p.nome); if (!t) { avvisa('Disegno la pianta…', 0); await new Promise((r) => setTimeout(r, 30)); t = await disegnaPianta(p); avvisa(''); if (!t) { avvisa('Questo piano è vuoto.'); return; } d.piante.push(t); }
  let qui = null, z = 1; const prima = (C.dati.giro?.ultimo?.punti || []).filter((q) => q.piano === p.nome), miei = d.punti.filter((q) => q.piano === p.nome);
  const im = el('img', { src: URL.createObjectURL(t.blob), alt: `Pianta: ${GIRO.nomePiano(p.nome)}`, draggable: false }), seg = el('div', { class: 'pin' }), foglio = el('div', { class: 'pianta' }, im, seg), box = el('div', { class: 'pbox' }, foglio), azioni = el('div');
  const mett = (q, c, testo, fn, tit) => { const e = el(fn ? 'button' : 'i', { class: c, text: testo, style: `left:${(q.x - t.x0) / t.dx * 100}%;top:${(q.z - t.z0) / t.dz * 100}%`, 'aria-label': tit || null }); if (fn) e.onclick = (ev) => { ev.stopPropagation(); fn(); }; return e; };
  const disegna = () => {
    const linea = miei.length > 1 ? `<svg viewBox="0 0 1000 1000" preserveAspectRatio="none"><polyline points="${miei.map((q) => `${(q.x - t.x0) / t.dx * 1000},${(q.z - t.z0) / t.dz * 1000}`).join(' ')}"/></svg>` : '';
    seg.innerHTML = linea; seg.append(...prima.filter((q) => !miei.some((m) => m.stesso === q.n)).map((q) => mett(q, 'prec', q.n, () => { qui = { x: q.x, z: q.z, y: q.y, stesso: q.n }; disegna(); }, `Punto ${q.n} dell'ultimo giro`)), ...miei.map((q) => mett(q, 'mio', d.punti.indexOf(q) + 1, () => confronta(d, q, salva), `Apri il punto ${d.punti.indexOf(q) + 1}`)), qui ? mett(qui, 'qui', d.punti.length + 1) : '');
    const scatta = el('input', { type: 'file', accept: 'image/*', capture: 'environment', hidden: true, onchange: () => prendi(scatta) }), scegli = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: () => prendi(scegli) });
    azioni.replaceChildren(...(qui ? [el('p', { class: 'conta', text: qui.stesso ? `Stesso posto del punto ${qui.stesso} dell'ultimo giro` : 'Sei nel punto verde' }), el('div', { class: 'due' }, bottone('Scatta una foto', () => scatta.click(), 'vi'), bottone('Scegli una foto a 360°', () => scegli.click())), scatta, scegli]
      : [el('p', { class: 'conta', text: miei.length || d.punti.length ? 'Tocca il punto dove sei adesso' : 'Tocca la pianta dove sei' }), prima.length ? el('p', { text: 'I punti grigi sono dell\'ultimo giro: toccane uno per rifare la foto dallo stesso posto e confrontare le due date.' }) : null].filter(Boolean)),
      ...(d.punti.length && !qui ? [bottone(`Finisci il giro (${quanti(d.punti.length, 'foto', 'foto')})`, () => fineGiro(d), 'v')] : []));
  };
  const prendi = async (i) => {
    const f = i.files[0]; i.value = ''; if (!f) return; avvisa('Preparo la foto e la vista del modello…', 0); await new Promise((r) => setTimeout(r, 30));
    try {
      const foto = await leggiFoto(f), y = qui.y ?? pavimento(p, qui.x, qui.z) + GIRO.ALTEZZA, q = { id: crypto.randomUUID(), piano: p.nome, x: +qui.x.toFixed(3), y: +y.toFixed(3), z: +qui.z.toFixed(3), stesso: qui.stesso || 0, foto, esiti: {}, note: {}, nota: '' };
      const m = await vistaModello(q); q.modello = { blob: m.blob }; q.visibili = m.visibili; if (foto.tipo === 'piana') q.foto.yaw = d.punti.at(-1)?.foto.yaw || 0;
      d.punti.push(q); salva(); avvisa(''); allinea(d, q, salva);
    } catch (e) { avvisa(e.name === 'InvalidStateError' ? 'Questa immagine non si può leggere.' : e.message, 6000); }
  };
  foglio.onclick = (ev) => { const r = im.getBoundingClientRect(); qui = { x: t.x0 + (ev.clientX - r.left) / r.width * t.dx, z: t.z0 + (ev.clientY - r.top) / r.height * t.dz }; disegna(); };
  const ingrandisci = (k) => { const n = Math.max(1, Math.min(6, z * k)), cx = (box.scrollLeft + box.clientWidth / 2) / foglio.offsetWidth, cy = (box.scrollTop + box.clientHeight / 2) / foglio.offsetHeight; z = n; misura(); box.scrollLeft = cx * foglio.offsetWidth - box.clientWidth / 2; box.scrollTop = cy * foglio.offsetHeight - box.clientHeight / 2; };
  const misura = () => { const w = Math.min(box.clientWidth, box.clientHeight * t.dx / t.dz) * z; foglio.style.width = w + 'px'; foglio.style.height = w * t.dz / t.dx + 'px'; };
  schermoGiro(`Giro del ${itData(d.data).slice(0, 5)}`, `${GIRO.nomePiano(p.nome)} · ${quanti(d.punti.length, 'foto', 'foto')}`, casa,
    P.length > 1 ? el('select', { class: 'cerca', style: 'margin:0 0 10px', 'aria-label': 'Piano', onchange: (ev) => { d.piano = ev.target.value; salva(); giro(d.piano); } }, P.map((x) => { const n = d.punti.filter((q) => q.piano === x.nome).length; return el('option', { value: x.nome, selected: x === p, text: GIRO.nomePiano(x.nome) + (n ? ` · ${quanti(n, 'foto', 'foto')}` : '') }); })) : null,
    el('div', { style: 'position:relative' }, box, el('div', { class: 'zoom pz' }, el('button', { text: '+', 'aria-label': 'Ingrandisci', onclick: () => ingrandisci(1.6) }), el('button', { text: '−', 'aria-label': 'Rimpicciolisci', onclick: () => ingrandisci(1 / 1.6) }))), azioni);
  box.style.height = Math.round(Math.max(270, Math.min(innerHeight * 0.52, box.clientWidth * t.dz / t.dx))) + 'px'; misura(); disegna();
}
const togliPunto = (d, q, salva) => el('button', { class: 'b r', text: 'Togli questo punto', onclick: (ev) => { const b = ev.currentTarget; if (b.dataset.ok) { d.punti.splice(d.punti.indexOf(q), 1); salva(); giro(q.piano); } else { b.dataset.ok = 1; b.textContent = 'Tocca ancora per togliere'; } } });
async function sorgenti(q) { const [m, f] = await Promise.all([immagine(q.modello.blob), immagine(q.foto.blob)]); return { m: { img: m, tipo: 'sfera', yaw: 0, pitch: 0 }, f: { ...q.foto, img: f } }; }
const riquadro = (h) => el('div', { class: 'rvista', style: `height:${h}` });

// si tocca un oggetto nella foto e lo stesso oggetto nel modello: la foto si gira da sola
async function allinea(d, q, salva) {
  const box = riquadro('54vh'), t = el('p', { class: 'conta' }), s = el('p'), az = el('div'); let passo = 1, a = null;
  schermoGiro(`Punto ${d.punti.indexOf(q) + 1}`, 'Metti insieme foto e modello', () => giro(q.piano), box, t, s, az);
  const { m, f } = await sorgenti(q); if (!box.isConnected) return; const sfera = f.tipo === 'sfera';
  const v = vistaGiro = GiroVista.crea(box, { tocco(p) {
    if (passo === 1) { a = p; passo = 2; vai(); } else if (passo === 2) {
      f.yaw = GiroVista.giro(f.yaw + p.yaw - a.yaw); if (!sfera) f.pitch = Math.max(-80, Math.min(80, f.pitch + p.pitch - a.pitch)); passo = 3; v.guarda(p.yaw, sfera ? p.pitch : f.pitch); tieniPosa(); vai();
    } } });
  const tieniPosa = () => { Object.assign(q.foto, { yaw: +f.yaw.toFixed(2), pitch: +f.pitch.toFixed(2), fov: f.fov }); salva(); };
  const sposta = (dy, dp = 0, k = 1) => { f.yaw = GiroVista.giro(f.yaw + dy); f.pitch += dp; if (!sfera) f.fov = +Math.max(20, Math.min(120, f.fov * k)).toFixed(1); tieniPosa(); v.metti('b', f, 'Foto'); };
  const tasto = (x, tit, fn) => el('button', { text: x, 'aria-label': tit, title: tit, onclick: fn });
  const vai = () => {
    if (passo === 1) { v.metti('b', null); v.metti('a', f, 'Foto'); v.S.segni = []; v.guarda(f.yaw, f.pitch); t.textContent = '1. Nella foto, tocca un punto che riconosci'; s.textContent = 'Uno spigolo, una porta, un pilastro. Trascina per girarti.'; }
    if (passo === 2) { v.metti('b', null); v.metti('a', m, 'Modello'); v.S.segni = []; t.textContent = '2. Tocca lo stesso punto nel modello'; s.textContent = 'Trascina per girarti e trovarlo.'; }
    if (passo === 3) { v.metti('a', m, 'Modello'); v.metti('b', f, 'Foto'); v.S.segni = []; t.textContent = 'Combaciano?'; s.textContent = 'Trascina la riga per controllare. Le frecce spostano la foto di poco.'; }
    v.rifai();
    az.replaceChildren(...(passo === 3 ? [el('div', { class: 'pq' }, tasto('◀', 'Foto a sinistra', () => sposta(-1)), tasto('▶', 'Foto a destra', () => sposta(1)), ...(sfera ? [] : [tasto('▲', 'Foto in su', () => sposta(0, 1)), tasto('▼', 'Foto in giù', () => sposta(0, -1)), tasto('−', 'Foto più piccola', () => sposta(0, 0, 0.96)), tasto('+', 'Foto più grande', () => sposta(0, 0, 1.04))])), el('div', { class: 'due' }, bottone('Rifai', () => { passo = 1; vai(); }), bottone('Va bene', () => { q.allineata = true; salva(); confronta(d, q, salva); }, 'v'))]
      : [el('div', { class: 'due' }, passo === 2 ? bottone('Torna alla foto', () => { passo = 1; vai(); }) : bottone('Salta', () => { q.allineata = false; salva(); giro(q.piano); }), togliPunto(d, q, salva))]));
  };
  vai();
}
// il giudizio lo dà chi guarda: per ogni elemento che si vede da lì
async function confronta(d, q, salva) {
  const box = riquadro('46vh'), lista = el('div'), n = d.punti.indexOf(q) + 1; let tutti = false, scelto = null;
  schermoGiro(`Punto ${n}`, `${GIRO.nomePiano(q.piano)} · foto delle ${q.foto.presa.slice(11, 16)}`, () => giro(q.piano), q.allineata === false ? el('p', { class: 'avv', style: 'margin:0 0 10px', text: 'La foto non è ancora girata come il modello.' }) : null, box, el('p', { text: 'Trascina la riga. Tocca un elemento per dire com\'è.' }), lista,
    el('label', { class: 'c' }, 'Nota', el('textarea', { value: q.nota, placeholder: 'Facoltativa', oninput: (ev) => { q.nota = ev.target.value; salva(); } })), el('div', { class: 'due' }, bottone('Gira la foto', () => allinea(d, q, salva)), togliPunto(d, q, salva)), bottone('Torna alla pianta', () => giro(q.piano), 'v'));
  const mostra = () => {
    const L = q.visibili, X = tutti ? L : L.filter((x, i) => i < 5 || q.esiti[x.guid] || x === scelto); vistaGiro.S.segni = X.filter((x) => q.esiti[x.guid] || x === scelto).map((x) => ({ ...x, colore: { come: '#00804c', diverso: '#a3211b', non_fatto: '#b3530a' }[q.esiti[x.guid]] || '#5c3d8c', testo: { come: '✓', diverso: '!', non_fatto: '…' }[q.esiti[x.guid]] || '●' })); vistaGiro.rifai();
    lista.replaceChildren(...X.map((x) => { const e = q.esiti[x.guid]; return el('div', { class: 'box' + (x === scelto ? ' sc' : ''), id: 'ev-' + x.guid }, el('button', { class: 'nomeel', onclick: () => { scelto = x; vistaGiro.guarda(x.yaw, x.pitch); mostra(); } }, el('b', { text: x.nome }), el('small', { text: `a ${num(x.dist)} m` })),
      el('div', { class: 'pq e' }, Object.entries(GIRO.esiti).map(([k, t]) => el('button', { text: t, 'data-k': k, 'aria-pressed': String(e === k), onclick: () => { if (e === k) delete q.esiti[x.guid]; else q.esiti[x.guid] = k; scelto = x; salva(); mostra(); } }))),
      e === 'diverso' ? el('input', { class: 'cerca', style: 'margin:4px 0 0', value: q.note[x.guid] || '', placeholder: 'Che cosa è diverso', 'aria-label': 'Che cosa è diverso', oninput: (ev) => { q.note[x.guid] = ev.target.value; salva(); } }) : null); }),
      ...(L.length > X.length ? [bottone(`Vedi tutti gli elementi (${L.length})`, () => { tutti = true; mostra(); })] : []));
  };
  const { m, f } = await sorgenti(q); if (!box.isConnected) return;
  vistaGiro = GiroVista.crea(box, { tocco(p) { const x = q.visibili.reduce((k, y) => { const g = GiroVista.distanza(y, p); return g < k.g ? { g, y } : k; }, { g: 25 }).y; const preciso = elementoIn(q, p); const e = preciso ? q.visibili.find((y) => y.guid === preciso.guid) || (q.visibili.push(preciso), preciso) : x; if (!e) { avvisa('Qui il modello non ha elementi.'); return; } scelto = e; mostra(); document.getElementById('ev-' + e.guid)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } });
  vistaGiro.metti('a', m, 'Modello'); vistaGiro.metti('b', f, 'Foto'); vistaGiro.guarda(f.yaw, f.tipo === 'piana' ? f.pitch : 0); mostra();
}
function elementoIn(q, p) { return conModello(({ THREE, w }) => { const r = new THREE.Raycaster(new THREE.Vector3(q.x, q.y, q.z), new THREE.Vector3(...GiroVista.dir(p.yaw, p.pitch)), 0, 60), h = r.intersectObjects(w.PVIFC.modelli.map((m) => m.gruppo), true)[0], e = h?.object.userData.el; return e?.guid ? { guid: e.guid, nome: nomeEl(e.guid), yaw: +p.yaw.toFixed(1), pitch: +p.pitch.toFixed(1), dist: +h.distance.toFixed(1) } : null; }); }
function fineGiro(d) {
  const nome = campoNome(), E = d.punti.flatMap((q) => Object.values(q.esiti)), n = (k) => E.filter((x) => x === k).length, storte = d.punti.filter((q) => !q.allineata).length;
  schermoGiro('Finisci il giro', itData(d.data), () => giro(d.piano), el('div', { class: 'box' }, el('b', { text: quanti(d.punti.length, 'punto con la foto', 'punti con la foto') }), el('p', { text: E.length ? `${n('come')} come da modello, ${quanti(n('diverso'), 'diverso', 'diversi')}, ${quanti(n('non_fatto'), 'non ancora fatto', 'non ancora fatti')}` : 'Nessun giudizio sugli elementi: si può dare anche in ufficio.' }), n('diverso') ? el('p', { text: 'Gli elementi diversi in ufficio diventano segnalazioni.' }) : null),
    storte ? el('p', { class: 'avv', text: `${quanti(storte, 'foto non è girata', 'foto non sono girate')} come il modello: il confronto sarà storto.` }) : null, nome.riga,
    bottone('Salva il giro', async (ev) => {
      if (!nomeUtente() && !nome.prendi()) return; ev.target.disabled = true; const foto = [], metti = (blob, presa) => foto.push({ blob, presa }) - 1, usati = new Set(d.punti.map((q) => q.piano));
      const piante = d.piante.filter((t) => usati.has(t.piano)).map(({ blob, ...t }) => ({ ...t, foto: metti(blob, iso()) }));
      const punti = d.punti.map(({ foto: { blob, presa, ...posa }, modello: m, ...q }) => ({ ...q, posa: { ...posa, presa }, foto: metti(blob, presa), modello: metti(m.blob, presa) }));
      if (await salvaRilievo({ tipo: 'giro', guid: [], elemento: `Giro del ${itData(d.data)}`, piano: '', data: d.data, piante, punti, foto })) { await buttaBozza('giro'); await casa(); avvisa('Giro salvato: mandalo in ufficio', 5000); } else ev.target.disabled = false;
    }, 'v'));
}
