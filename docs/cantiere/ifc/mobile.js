// PROJECT VIEWER - modello IFC su telefono e tablet - versione 1.0 (26/12/2026)
// Tasti grandi sopra il modello a tutto schermo e fogli dal basso (elemento, piani e discipline, ricerca). I comandi
// sono quelli di app.js; ciò che non sta nei tasti si trova in ⋯, che apre anche i due pannelli completi.
const V = window.PVAPP, $ = (id) => document.getElementById(id);
const el = (tag, attr = {}, ...figli) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attr)) { if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else if (k === 'html') e.innerHTML = v; else if (k.startsWith('on')) e[k] = v; else if (v != null && v !== false) e.setAttribute(k, v); }
  for (const f of figli) if (f != null) e.append(f);
  return e;
};
const madre = (() => { try { return parent !== window && parent.document.body.classList.contains('mob') ? parent : null; } catch (e) { return null; } })();
if (V && madre) avvia();

function avvia() {
  const corpo = document.body.classList; corpo.add('mob');
  corpo.remove('pann-auto', 'pann-flot', 'chiudi-sx', 'chiudi-dx');
  const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const tasto = (id, titolo, d, fn) => el('button', { id, title: titolo, 'aria-label': titolo, html: svg(d), onclick: fn });
  const numero = (x, n = 2) => { const t = x.toFixed(n); return (+t === 0 ? t.replace('-', '') : t).replace('.', ','); };
  const comando = (id) => $(id).click();
  const conta = (n) => n.toLocaleString('it-IT');

  // ---------------------------------------------------------------- tasti sopra il modello
  const tasti = el('div', { class: 'v-tasti' },
    tasto('v-tutto', 'Inquadra tutto', '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/><path d="M12 8.5l3.5 2v3.5L12 16l-3.5-2v-3.5z"/>', () => V.adatta()),
    tasto('v-piani', 'Piani e discipline', '<path d="M12 4l9 4.5-9 4.5-9-4.5z"/><path d="M3 12.5l9 4.5 9-4.5M3 16.5l9 4.5 9-4.5"/>', piani),
    tasto('v-sez', 'Taglia il modello', '<path d="M4 7l8-4 8 4v10l-8 4-8-4z"/><path d="M2 14l20-5" stroke-dasharray="3 2.6"/>', sezione),
    tasto('v-cammina', 'Cammina dentro il modello', '<circle cx="13" cy="4.6" r="1.8"/><path d="M9 21l2.5-6 -1-4 3-3 2.5 3.5 3 1M10.500 11l-3 1.500 -1 3M12 15l3 2.500 .8 3.500"/>', () => { const c = V.modo === 'cammina' || V.modo === 'vola'; chiudi(); V.impostaModo(c ? 'orbita' : 'cammina'); }),
    tasto('v-misura', 'Misura', '<path d="M3 16.500L16.500 3 21 7.500 7.500 21z"/><path d="M7 12.500l2 2M10 9.500l2.800 2.800M13 6.500l2 2"/>', () => { const m = V.modo === 'misura'; chiudi(); V.togliMisura(); V.impostaModo(m ? 'orbita' : 'misura'); }),
    tasto('v-altro', 'Altri comandi del modello', '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>', altro));

  // ---------------------------------------------------------------- fogli: uno alla volta
  const scheda = el('div', { class: 'v-foglio', id: 'v-elemento' }), foglio = el('div', { class: 'v-foglio alto', id: 'v-foglio' });
  const barra = el('div', { class: 'v-barra', role: 'status' }), avviso = el('div', { id: 'v-avviso', role: 'status' });
  document.body.append(el('div', { id: 'pvm' }, scheda, foglio));
  $('pvm').append(tasti, barra, avviso);
  function chiudi() { scheda.classList.remove('su', 'alto'); foglio.classList.remove('su'); corpo.remove('v-sx', 'v-dx'); }
  function capo(titolo, sotto, fn = chiudi, nomeFile = false) {
    return el('div', { class: 'v-capo' }, el('div', { class: 't' }, el('b', { class: nomeFile ? 'no-i18n' : '', text: titolo }), sotto || ''), el('button', { class: 'v-x', title: 'Chiudi', 'aria-label': 'Chiudi', text: '✕', onclick: fn }));
  }
  function apri(...figli) { chiudi(); togliSezione(); foglio.replaceChildren(...figli); foglio.classList.add('su'); foglio.scrollTop = 0; }

  // ---------------------------------------------------------------- scheda dell'elemento toccato
  const nomeClasse = (c) => { const b = c.replace(/^Ifc/, '').replace(/(StandardCase|ElementedCase)$/, ''); return V.NOMI_CL[b] || b; };
  const colore = (e) => V.DISC[e.disc]?.[0] || '#90a4ae';
  const dati = el('dl', { class: 'v-dati' }), tutti = el('div', { id: 'v-tutti' }), bTutti = el('button', { class: 'v-b' });
  const props = $('props');                        // la tabella completa è quella del pannello Proprietà, spostata qui
  bTutti.onclick = () => { const a = tutti.classList.toggle('aperti'); scheda.classList.toggle('alto', a); bTutti.textContent = a ? 'Solo i dati principali' : 'Tutti i dati'; };
  const PRINCIPALI = /^(materiale|material|diametro|dn|ø|portata|pressione|potenza|spessore|sezione|dimension|lunghezza|length|area|volume|voce|codice|tag|marca|modello|tipo|reference|flow|diameter|thickness)/i;
  let mostrato = null;
  function mostraElemento(e) {
    if (e !== mostrato) svela();
    mostrato = e; if (!e) { if (!window.PVSEL.selSet.size) scheda.classList.remove('su', 'alto'); return; }
    if ($('pan-sez').style.display !== 'none') $('pan-sez').style.display = 'none';   // il taglio resta, si chiude solo il pannello
    foglio.classList.remove('su'); corpo.remove('v-sx', 'v-dx');
    tutti.classList.remove('aperti'); scheda.classList.remove('alto'); bTutti.textContent = 'Tutti i dati'; dati.replaceChildren();
    const riga = el('small', {}, el('i', { style: `background:${colore(e)}` }), el('span', { text: nomeClasse(e.classe) }), '·', el('span', { text: V.DISC[e.disc]?.[1] || e.disc }));
    azioni([capo(e.nome || nomeClasse(e.classe), riga, () => V.seleziona(null), true)]);
  }
  function azioni(testa) {
    const b = (t, fn) => el('button', { text: t, onclick: fn });
    scheda.replaceChildren(); scheda.append(...[...testa, el('div', { class: 'v-az' },
      b('Inquadra', () => (mostrato ? mostraDavvero(mostrato) : comando('b-zoom-sel'))), b('Isola', () => comando('b-isola')), b('Nascondi', () => { comando('b-nascondi'); avvisaCon('Nascosto. In «Piani e discipline» c\'è «Mostra tutto».'); }), b('Trasparente', () => comando('b-trasp'))), mostrato && madre.PVCANTIERE ? el('div', { class: 'v-az', style: 'grid-template-columns:1fr 1fr;margin-top:10px' }, b('Misura', () => madre.PVCANTIERE('misura', mostrato.guid)), b('Segnala', () => madre.PVCANTIERE('segnala', mostrato.guid))) : null,
      dati, bTutti, tutti].filter(Boolean));
    tutti.append(props); scheda.classList.add('su'); scheda.scrollTop = 0;
  }
  function riempi() {                              // dati principali presi dalla tabella appena compilata
    const tab = props.querySelector('table'); if (!tab || !scheda.classList.contains('su')) return;
    const righe = [...tab.rows].filter((r) => r.cells.length === 2).map((r) => [r.cells[0].textContent.trim(), r.cells[1].textContent.trim().replace(/(^|\s)-0,00(?=\s)/g, '$10,00')]).filter(([, v]) => v && v !== '—');
    const fisse = righe.filter(([k, v]) => /^(Selezionati|Selected|Ingombro|Quote z|Elevations z)/.test(k) || /^[\d.,]+ × [\d.,]+ × [\d.,]+ m$/.test(v)), altre = [], visti = new Set();
    for (const [k, v] of righe) if (PRINCIPALI.test(k) && v.length < 60 && !visti.has(k)) { visti.add(k); altre.push([k, v]); }
    if (mostrato?.piano) fisse.unshift(['Piano', mostrato.piano.nome]);
    dati.replaceChildren(...[...altre.slice(0, 5), ...fisse].flatMap(([k, v]) => [el('dt', { text: k.replace(/_/g, ' ') }), el('dd', { class: 'no-i18n', text: v })]));
  }
  new MutationObserver(riempi).observe(props, { childList: true });
  document.addEventListener('pv-selezione', (ev) => {
    if (ev.detail || !window.PVSEL.selSet.size) { mostraElemento(ev.detail); return; }
    mostrato = null; dati.replaceChildren(); azioni([capo('Più elementi', '', () => V.seleziona(null))]);        // gruppo
  });

  // inquadra l'elemento e rende trasparente ciò che lo copre (pareti, coperture), finché resta selezionato
  let velati = [];
  function svela() { if (!velati.length) return; velati.forEach((x) => V.trasparenti.delete(x)); velati = []; V.applicaStili(); }
  function mostraDavvero(e) {
    svela(); const alto = innerWidth < 760 && getComputedStyle(scheda).display !== 'none' && scheda.classList.contains('su') ? scheda.offsetHeight / innerHeight : 0;
    V.inquadraEl(e, innerWidth < innerHeight ? 1.9 : 1.3, alto);
    const { THREE } = window.PVFX, { camera } = window.PVIFC, b = new THREE.Box3(), c = new THREE.Vector3(), raggio = new THREE.Raycaster(), davanti = new Set();
    e.mesh.forEach((m) => b.expandByObject(m)); b.getCenter(c); camera.updateMatrixWorld();
    const mesh = V.tuttiEl().flatMap((x) => (x === e ? [] : x.mesh)).filter((m) => m.visible);
    const punti = [c]; for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) punti.push(new THREE.Vector3(x, y, z).lerp(c, 0.15));
    for (const p of punti) {
      const d = p.clone().sub(camera.position); raggio.far = d.length(); raggio.set(camera.position, d.normalize());
      for (const h of raggio.intersectObjects(mesh, false)) davanti.add(h.object.userData.el);
    }
    velati = [...davanti].filter((x) => x && x !== e && !V.trasparenti.has(x)); velati.forEach((x) => V.trasparenti.add(x)); if (velati.length) V.applicaStili();
  }

  // ---------------------------------------------------------------- piani e discipline
  function interruttore(acceso, nome, fn) { const i = el('input', { type: 'checkbox', 'aria-label': nome, onchange: () => fn(i.checked) }); i.checked = acceso; return el('span', { class: 'v-int' }, i, el('span')); }
  const mini = (t, fn, premuto) => el('button', { class: 'v-mini', text: t, 'aria-pressed': premuto == null ? null : String(premuto), onclick: fn });
  function piani() {
    const giaSu = foglio.classList.contains('su') && foglio.dataset.f === 'piani', y = foglio.scrollTop;
    if (giaSu && !piani.ridisegna) { chiudi(); return; }
    piani.ridisegna = false;
    const ancora = () => { piani.ridisegna = true; piani(); }, els = V.tuttiEl(), per = {};
    for (const e of els) per[e.disc] = (per[e.disc] || 0) + 1;
    const sigle = Object.keys(V.DISC).filter((s) => per[s]);
    const vedi = (s, v) => { (V.statoDisc[s] ??= { vis: true, alfa: V.DISC[s][2] }).vis = v; };
    const dopo = () => { V.aggiornaPannelli(); V.applicaStili(); ancora(); };
    apri(capo('Piani e discipline'),
      el('button', { class: 'v-b v', style: 'margin-top:0', text: 'Mostra tutto', onclick: () => { sigle.forEach((s) => vedi(s, true)); Object.keys(V.statoClasse).forEach((k) => { V.statoClasse[k] = true; }); comando('b-tutto'); comando('piani-tutti'); dopo(); } }),
      el('div', { class: 'v-t2', text: 'Piani' }),
      ...(V.piani.length ? V.piani.slice().reverse().map((p) => el('div', { class: 'v-riga' }, interruttore(p.vis && (!V.pianoSolo || V.pianoSolo === p), p.nome, (v) => { if (V.pianoSolo) { for (const q of V.piani) q.vis = q === V.pianoSolo; V.pianoSolo = null; } p.vis = v; V.applicaStili(); V.aggiornaPiani(); ancora(); }),
        el('span', { class: 'no-i18n' }, p.nome, el('small', { text: `${p.base >= 0 ? '+' : ''}${numero(p.base)} m · ${conta(p.el.size)}` })),
        mini('Solo', () => { V.pianoSolo = V.pianoSolo === p ? null : p; V.applicaStili(); V.aggiornaPiani(); if (V.pianoSolo) V.inquadraPiano(p, false); ancora(); }, V.pianoSolo === p), mini('Pianta', () => { V.pianta(p); chiudi(); })))
        : [el('div', { class: 'nota', text: 'Il modello non contiene piani.' })]),
      el('div', { class: 'v-t2', text: 'Discipline' }),
      ...sigle.map((s) => { const solo = V.statoDisc[s]?.vis !== false && sigle.every((x) => x === s || V.statoDisc[x]?.vis === false); return el('div', { class: 'v-riga' }, interruttore(V.statoDisc[s]?.vis !== false, V.DISC[s][1], (v) => { vedi(s, v); dopo(); }), el('span', { class: 'dot', style: `background:${V.DISC[s][0]}` }),
        el('span', { class: 'nome' }, el('span', { text: V.DISC[s][1] }), el('small', { text: conta(per[s]) })), mini('Solo', () => { sigle.forEach((x) => vedi(x, solo || x === s)); dopo(); }, solo && sigle.length > 1)); }),
      el('button', { class: 'v-b', text: 'Categorie, opacità, vista esplosa…', onclick: () => pannelloIntero('sx', 'discipline') }));
    foglio.dataset.f = 'piani'; if (giaSu) foglio.scrollTop = y;
  }

  // ---------------------------------------------------------------- ricerca nel modello
  function cerca() {
    const box = el('div'), q = el('input', { type: 'search', placeholder: 'Nome, tipo, disciplina o GlobalId…', 'aria-label': 'Cerca nel modello' });
    const lista = V.tuttiEl().map((e) => ({ e, t: `${e.nome} ${e.lungo || ''} ${nomeClasse(e.classe)} ${e.classe} ${e.disc} ${V.DISC[e.disc]?.[1] || ''} ${e.guid || ''}`.toLowerCase() }));
    const trova = () => {
      const parole = q.value.toLowerCase().split(/\s+/).filter(Boolean); box.replaceChildren(); if (!parole.length) return;
      const r = lista.filter((x) => parole.every((p) => x.t.includes(p)));
      box.append(el('div', { class: 'v-t2', text: r.length ? `${conta(r.length)} elementi${r.length > 80 ? ', i primi 80' : ''}` : 'Nessun elemento trovato.' }));
      if (r.length > 1) box.append(el('button', { class: 'v-b', style: 'margin:0 0 10px', text: 'Isola tutti quelli trovati', onclick: () => { chiudi(); const s = window.PVSEL.selSet; V.seleziona(null); r.forEach((x) => s.add(x.e)); comando('b-isola'); V.seleziona(null); avvisaCon('Nascosto il resto. In «Piani e discipline» c\'è «Mostra tutto».'); } }));
      for (const { e } of r.slice(0, 80)) box.append(el('button', { class: 'v-ris', onclick: () => { chiudi(); V.seleziona(e); mostraDavvero(e); } }, el('span', { class: 'dot', style: `background:${colore(e)}` }),
        el('span', { class: 'nome' }, el('b', { class: 'no-i18n', text: e.nome || nomeClasse(e.classe) }), el('small', { text: nomeClasse(e.classe) }), el('small', { class: 'no-i18n', text: e.piano ? ' · ' + e.piano.nome : '' }))));
    };
    let t = 0; q.oninput = () => { clearTimeout(t); t = setTimeout(trova, 200); };
    apri(capo('Cerca nel modello'), q, box); foglio.dataset.f = 'cerca'; q.focus();
  }
  window.PVMODELLO = { cerca, mostra: mostraDavvero };

  // ---------------------------------------------------------------- taglio
  function togliSezione() { $('pan-sez').style.display = 'none'; }
  function sezione() {
    const p = $('pan-sez'), attivo = $('sez-asse').value !== 'off';
    if (attivo && p.style.display === 'none') { chiudi(); p.style.display = ''; return; }   // taglio attivo, pannello chiuso: si riapre
    chiudi(); comando('b-sez');
  }
  new MutationObserver(() => $('v-sez').setAttribute('aria-pressed', $('b-sez').getAttribute('aria-pressed'))).observe($('b-sez'), { attributes: true });

  // ---------------------------------------------------------------- altri comandi e pannelli completi
  function pannelloIntero(lato, id) {
    chiudi(); corpo.add('v-' + lato); const a = document.querySelector(lato === 'dx' ? '#app > aside.dx' : '#app > aside:not(.dx)');
    if (!a.querySelector('.v-capo')) a.prepend(capo(lato === 'dx' ? 'Viste e selezione' : 'Modelli e controlli'));
    a.scrollTop = 0; if (id) $(id).previousElementSibling.scrollIntoView();
  }
  function altro() {
    if (foglio.classList.contains('su') && foglio.dataset.f === 'altro') { chiudi(); return; }
    const copia = (id, testo) => el('button', { text: testo, 'aria-pressed': $(id).getAttribute('aria-pressed'), onclick: () => { chiudi(); comando(id); } });
    const q = $('qualita').cloneNode(true); q.id = 'v-qualita'; q.value = $('qualita').value; q.onchange = () => { $('qualita').value = q.value; $('qualita').onchange({ target: $('qualita') }); };
    apri(capo('Altri comandi'), el('div', { class: 'v-griglia' },
      el('button', { text: 'Modelli, interferenze e controlli', onclick: () => pannelloIntero('sx') }), el('button', { text: 'Locali e viste salvate', onclick: () => pannelloIntero('dx') }),
      copia('b-punto', 'Entra dove tocchi'), copia('m-vola', 'Vola'), copia('m-sposta', 'Sposta con un dito'), copia('m-reale', 'Aspetto realistico'),
      copia('b-zoom-tot', 'Zoom su tutto, anche lontano'), copia('b-zoom-fin', 'Zoom a riquadro'), copia('b-sel-piu', 'Seleziona più elementi'), copia('b-sel-fin', 'Seleziona a riquadro'),
      copia('b-quant', 'Quantità del modello'), copia('b-stampa', 'Condividi la vista'), copia('b-file', 'Aggiungi un IFC'), q));
    foglio.dataset.f = 'altro';
  }

  // ---------------------------------------------------------------- misura, cammina, avvisi
  function mostraBarra(...f) { avviso.style.display = 'none'; barra.replaceChildren(...f); barra.classList.toggle('su', !!f.length); }
  document.addEventListener('pv-modo', (ev) => {
    const m = ev.detail, passo = m === 'cammina' || m === 'vola';
    corpo.toggle('cammina', passo); $('v-cammina').setAttribute('aria-pressed', String(passo)); $('v-misura').setAttribute('aria-pressed', String(m === 'misura'));
    if (m === 'misura') { togliSezione(); mostraBarra(el('div', { class: 't', text: 'Misura: tocca due punti del modello.' })); }
    else { V.togliMisura(); mostraBarra(...(passo ? [el('div', { class: 't', text: 'Trascina per guardarti intorno, usa le frecce per muoverti.' })] : [])); if (passo) { togliSezione(); setTimeout(() => { if (V.modo === m) mostraBarra(); }, 5000); } }
  });
  document.addEventListener('pv-misura', (ev) => {
    const { distanza, a, b } = ev.detail;
    mostraBarra(el('div', { class: 't' }, el('b', { class: 'no-i18n', text: numero(distanza, 3) + ' m' }), el('small', { class: 'no-i18n', text: `x ${numero(Math.abs(b.x - a.x))} · y ${numero(Math.abs(b.z - a.z))} · z ${numero(Math.abs(b.y - a.y))} m` })));
  });
  let tAvv = 0;
  function avvisaCon(t) { if (barra.classList.contains('su')) return; avviso.textContent = t; avviso.style.display = t ? 'block' : 'none'; clearTimeout(tAvv); tAvv = setTimeout(() => { avviso.style.display = 'none'; }, 4500); }
  // i messaggi di app.js che servono anche qui (quelli su mouse e tastiera no)
  new MutationObserver(() => { const t = $('hud').dataset.msg || ''; if (t && !/mouse|rotella|sinistro|Misura:|^Distanza|^(Cammina|Vola|Apri un modello)|^Sezione tolta/i.test(t)) avvisaCon(t.replace(/\s*\(Esc[^)]*\)/, '').replace(/\bclic su\b/gi, 'tocca')); }).observe($('hud'), { attributes: true, attributeFilter: ['data-msg'] });

  // anteprima del progetto nella schermata iniziale: la prima vista del modello, ridotta
  document.addEventListener('pv-modello', () => setTimeout(() => {
    const c = $('c'), L = 640, H = 300, k = Math.max(L / c.width, H / c.height), t = el('canvas'); t.width = L; t.height = H;
    t.getContext('2d').drawImage(c, (L - c.width * k) / 2, (H - c.height * k) / 2, c.width * k, c.height * k);
    madre.PVMOB_miniatura?.(t.toDataURL('image/jpeg', 0.8));
  }, 1200), { once: true });
}
