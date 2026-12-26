// PROJECT VIEWER - interfaccia per telefono e tablet - versione 1.0 (26/12/2026)
// Uno strato sopra l'interfaccia di sempre (app.js): i progetti conservati sul dispositivo, la barra in basso e i
// tasti grandi. Le funzioni restano quelle: i comandi della testata e della barra del file stanno nel menu ⋯.
'use strict';
const PVMOB = (() => {
  const leggi = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const scrivi = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { /* */ } };
  const sessione = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch (e) { /* */ } return null; };
  const DITO = matchMedia('(pointer:coarse)').matches, scelta = leggi('pv-interfaccia');
  const ATTIVO = scelta ? scelta === 'mobile' : DITO;
  const LARGO = () => matchMedia('(min-width:900px)').matches;
  const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const IC = {
    dietro: svg('<path d="M15 5l-7 7 7 7"/>'), cerca: svg('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>'),
    menu: svg('<circle cx="12" cy="5" r=".6"/><circle cx="12" cy="12" r=".6"/><circle cx="12" cy="19" r=".6"/>'),
    modello: svg('<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>'),
    tavole: svg('<path d="M3 5h18v14H3z"/><path d="M14 19v-5h7M7 9h6M7 12h4"/>'),
    file: svg('<path d="M3 6.5h6l2 2.5h10v10H3z"/>'), piu: svg('<path d="M12 5v14M5 12h14"/>'),
  };
  const daRiaprire = sessione('pv-progetto');
  let progetto = null, vista = 'progetti', invito = null, erroreApertura = '';

  // ---------------------------------------------------------------- passaggio fra le due interfacce
  function cambiaInterfaccia(quale) { scrivi('pv-interfaccia', quale); location.reload(); }
  if (!ATTIVO) {
    if (DITO || scelta) {
      const b = el('button', { class: 'b', id: 'b-mobile', text: '📱 Interfaccia a tasti grandi', title: 'Passa all\'interfaccia per telefono e tablet', onclick: () => cambiaInterfaccia('mobile') });
      $('b-cambia').before(b);
      ARCHIVIO.elenco().then((l) => {                                  // anche qui si ritrovano i progetti conservati
        if (!l.length) return;
        $('b-zip').parentElement.after(el('div', { class: 'm-archivio' }, el('div', { text: 'Progetti sul dispositivo:' }),
          ...l.map((p) => el('button', { class: 'b no-i18n', text: p.nome, onclick: () => apriDa(() => ARCHIVIO.apri(p.id), 'Apertura del progetto…') }))));
      }).catch(() => { /* archivio non disponibile */ });
      riapri((p) => apriDa(() => ARCHIVIO.apri(p), 'Apertura del progetto…'));
    }
    return { attivo: false };
  }
  // dopo un ricaricamento della pagina (cambio di lingua, configurazione, interfaccia) si torna nello stesso progetto
  function riapri(fn) { const id = daRiaprire; if (id) fn(id); }

  // ---------------------------------------------------------------- impalcatura
  document.body.classList.add('mob');
  const bIc = (id, ic, titolo, fn) => el('button', { class: 'm-ic', id, title: titolo, 'aria-label': titolo, html: IC[ic], onclick: fn });
  const tasto = (v, ic, testo) => el('button', { 'data-v': v, onclick: () => vai(v) }, el('span', { html: IC[ic], style: 'display:contents' }), el('span', { text: testo }));
  const sotto = el('nav', { class: 'm-sotto', 'aria-label': 'Sezioni del progetto' }, tasto('modello', 'modello', 'Modello'), tasto('tavole', 'tavole', 'Tavole'), tasto('file', 'file', document.documentElement.lang === 'en' ? 'Files' : 'File'));
  const tit = el('div', { class: 'm-tit' }), sopra = el('div', { class: 'm-sopra' }, bIc('m-dietro', 'dietro', 'Indietro', indietro), tit, $('disp'),
    bIc('m-cerca', 'cerca', 'Cerca', cerca), bIc('m-menu', 'menu', 'Altri comandi', menu));
  const pProg = el('div', { class: 'm-pag', id: 'm-progetti' }), pLista = el('div', { class: 'm-pag', id: 'm-lista' });
  const toastEl = el('div', { id: 'm-toast', role: 'status' }), attesaEl = el('div', { id: 'm-attesa' }, el('div', { class: 'rotella' }), el('div', { id: 'm-attesa-t' }));
  document.body.append(el('div', { id: 'mob' }, sopra, pProg, pLista, sotto, toastEl, attesaEl));
  let tToast = 0;
  function toast(t, err = false) { toastEl.textContent = t; toastEl.className = err ? 'err' : ''; toastEl.style.display = 'block'; clearTimeout(tToast); tToast = setTimeout(() => { toastEl.style.display = 'none'; }, err ? 9000 : 4500); }
  function occupato(t) { $('m-attesa-t').textContent = t || ''; attesaEl.style.display = t ? 'flex' : 'none'; }
  function titolo(a, b, proprio = true) { const c = proprio ? 'no-i18n' : ''; tit.replaceChildren(el('b', { class: c, text: a }), ...(b ? [el('small', { class: c, text: b })] : [])); }

  // ---------------------------------------------------------------- fogli dal basso
  let foglioAperto = null;
  function foglio(...figli) {
    chiudiFoglio();
    const v = el('div', { class: 'm-velo', onclick: (e) => { if (e.target === v) chiudiFoglio(); } }, el('div', { class: 'm-foglio', role: 'dialog' }, ...figli));
    foglioAperto = v; document.body.append(v); return v;
  }
  function chiudiFoglio() { if (!foglioAperto) return; const f = foglioAperto; foglioAperto = null; f.remove(); f.alChiudere?.(); }
  const voce = (testo, fn, icona) => el('button', { class: 'm-voce', onclick: () => { chiudiFoglio(); fn(); } }, icona || '', el('span', { class: 'tx' }, el('b', { text: testo })));
  function scegli(tit_, testo, opzioni) {        // [[etichetta, valore, classe]] -> valore scelto, null se si chiude
    return new Promise((ok) => {
      let r = null;
      const v = foglio(el('h3', { text: tit_ }), el('p', { text: testo }), ...opzioni.map(([t, val, c]) => el('button', { class: 'm-pr ' + (c || ''), text: t, onclick: () => { r = val; chiudiFoglio(); } })));
      v.alChiudere = () => ok(r);
    });
  }

  // ---------------------------------------------------------------- schermate
  function mostra(v) {
    vista = v; const c = document.body.classList;
    c.remove('mv-progetti', 'mv-lista', 'mv-file', 'mv-vista');
    c.add(v === 'progetti' ? 'mv-progetti' : v === 'file' ? 'mv-file' : v === 'vista' ? 'mv-vista' : 'mv-lista');
    const s = v === 'vista' ? sezioneDi(attiva?.f) : v;
    sotto.querySelectorAll('button').forEach((b) => (b.dataset.v === s ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
    $('schede').classList.toggle('piu', schede.length > 1);
    if (v === 'progetti') titolo('I miei progetti', '', false);
    else if (v === 'vista' && attiva) titolo(attiva.f.nome, A?.nome);
    else titolo(A?.nome || 'Project Viewer');
    dispatchEvent(new Event('resize'));
  }
  const RE_TAV = /(^|[^a-zà-ú])(tav|tavol[ae]|dis|disegn[oi]|piant[ae]|planimetri[ae]|prospett[oi]|sezion[ei]|schem[ai]|dettagl[io]|layout|drawings?|dwg|floor ?plans?|elevations?|sections?|p&id|pfd)([^a-zà-ú]|$)/i;
  const eModello = (f) => f.cat === 'IFC', eTavola = (f) => f.cat === 'CAD' || (f.cat === 'PDF' && RE_TAV.test(f.rel));
  const sezioneDi = (f) => !f ? '' : eModello(f) ? 'modello' : eTavola(f) ? 'tavole' : 'file';
  let vecchie = false;
  function vai(v) {
    if (v === 'file') { mostra('file'); return; }
    // se nella sezione c'è già un file aperto si torna a quello; toccando di nuovo il tasto si ha l'elenco
    const aperta = attiva && sezioneDi(attiva.f) === v ? attiva : [...schede].reverse().find((s) => sezioneDi(s.f) === v);
    if (aperta && !(vista === 'vista' && aperta === attiva)) { attiva_(aperta); mostra('vista'); return; }
    const l = FILES.filter(v === 'modello' ? eModello : eTavola);
    if (v === 'modello' && l.length === 1 && !aperta) { apriFile(l[0]); return; }
    elencoSezione(v, l); mostra(v);
  }
  function rigaFile(f) {
    return el('button', { class: 'm-voce' + (f.ultima === false ? ' vecchia' : ''), onclick: () => apriFile(f) }, iconaFile(f),
      el('span', { class: 'tx' }, el('b', { class: 'no-i18n', text: f.nome }), el('small', { class: 'no-i18n', text: `${kB(f.size)} · ${data(f.mtime).slice(0, 10)}` })), schede.some((s) => s.f === f) ? el('span', { class: 'segno', text: 'aperto' }) : '');
  }
  function elencoSezione(v, l) {
    const box = el('div'), q = el('input', { class: 'm-cercabox', type: 'search', placeholder: v === 'modello' ? 'Cerca un modello…' : 'Cerca una tavola…', 'aria-label': 'Cerca' });
    const superate = l.filter((f) => f.ultima === false).length;
    const disegna = () => {
      const t = q.value.trim().toLowerCase(), gruppi = new Map(); box.replaceChildren();
      for (const f of l) if ((vecchie || t || f.ultima !== false) && f.rel.toLowerCase().includes(t)) { if (!gruppi.has(f.dir)) gruppi.set(f.dir, []); gruppi.get(f.dir).push(f); }
      for (const [d, ff] of gruppi) box.append(el('div', { class: 'm-capo no-i18n', text: d || A.nome }), el('div', { class: 'm-voci' }, ...ff.map(rigaFile)));
      if (!gruppi.size) box.append(el('div', { class: 'm-vuoto', text: t ? 'Nessun file trovato.' : v === 'modello' ? 'Nel progetto non ci sono modelli IFC. Tutti i file sono nella sezione File.' : 'Nel progetto non ci sono tavole riconosciute (DWG, DXF o PDF con «tavola», «pianta», «sezione»… nel nome). Tutti i file sono nella sezione File.' }));
      if (superate && !t) box.append(el('button', { class: 'm-pr sec m-agg', text: vecchie ? 'Nascondi le versioni superate' : `Mostra anche le versioni superate (${superate})`, onclick: () => { vecchie = !vecchie; disegna(); } }));
    };
    q.oninput = disegna; disegna(); pLista.replaceChildren(q, box); pLista.scrollTop = 0;
  }
  function indietro() {
    if (foglioAperto) { chiudiFoglio(); return; }
    if (vista === 'vista' && FILES.length > 1) { const s = sezioneDi(attiva?.f); if (s !== 'file' && FILES.filter(s === 'modello' ? eModello : eTavola).length > 1) { elencoSezione(s, FILES.filter(s === 'modello' ? eModello : eTavola)); mostra(s); } else mostra('file'); return; }
    casa();
  }
  function cerca() {
    const w = vista === 'vista' && attiva && eModello(attiva.f) ? attiva.vista.querySelector('iframe')?.contentWindow : null;
    if (w?.PVMODELLO) { w.PVMODELLO.cerca(); return; }
    if (vista === 'modello' || vista === 'tavole') { pLista.querySelector('input').focus(); return; }
    mostra('file'); $('cerca').focus();
  }

  // ---------------------------------------------------------------- i miei progetti
  async function casa() {
    progetto = null; sessione('pv-progetto', null); mostra('progetti');
    let l = [], s = null, no = '';
    try { l = await ARCHIVIO.elenco(); s = await ARCHIVIO.spazio(); } catch (e) { no = e.message; }
    const quando = (t) => new Date(t).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const card = (p) => el('div', { class: 'm-card' },
      el('button', { class: 'apri', onclick: () => apriProgetto(p.id) },
        el('div', { class: 'mini', html: p.miniatura ? '' : IC.modello, style: p.miniatura ? `background-image:url(${p.miniatura})` : '' }),
        el('div', { class: 'dati' }, el('b', { class: 'no-i18n', text: p.nome }), el('small', { text: `${p.nFile} file · ${kB(p.byte)} · ${quando(p.aggiunto)}` }))),
      el('span', { class: 'm-tag', text: LARGO() ? 'Sul tablet' : 'Sul telefono' }),
      el('button', { class: 'm-ic', title: 'Comandi del progetto', 'aria-label': 'Comandi del progetto', html: IC.menu, onclick: () => comandiProgetto(p) }));
    const vuoto = el('div', { class: 'm-vuoto' }, el('div', { html: IC.modello }), el('b', { text: 'Nessun progetto, per ora' }), 'Aggiungine uno: resta sul dispositivo e si apre anche senza rete.');
    pProg.replaceChildren(...(A && FILES.length ? [el('div', { class: 'm-agg', style: 'margin:0 auto 14px' }, el('button', { class: 'm-pr sec', onclick: () => { sessione('pv-progetto', corrente); progetto = corrente; mostra(attiva ? 'vista' : 'file'); } }, el('span', { text: 'Torna a' }), el('span', { class: 'no-i18n', text: A.nome })))] : []),
      l.length ? el('div', { class: 'm-prog' }, ...l.map(card)) : vuoto,
      el('div', { class: 'm-agg' }, el('button', { class: 'm-pr', onclick: aggiungi }, el('span', { html: IC.piu, style: 'display:contents' }), el('span', { text: 'Aggiungi progetto' }))),
      installa(),
      el('div', { class: 'm-nota', text: no || 'I file restano su questo dispositivo: niente viene caricato in rete.' }),
      ...(l.length && s ? [el('div', { class: 'm-nota', style: 'margin-top:4px', text: `Spazio usato ${kB(l.reduce((t, p) => t + p.byte, 0))}, ancora disponibile ${s.libero > 1e9 ? (s.libero / 1e9).toFixed(0) + ' GB' : kB(s.libero)}.` })] : []));
  }
  let corrente = null;                             // progetto ancora in memoria, anche tornando all'elenco
  const APPLE = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  function installa() {
    if (navigator.standalone || matchMedia('(display-mode: standalone)').matches) return el('span');
    const b = el('div', { class: 'm-inst' });
    if (invito) b.append(el('div', { text: 'Installa Project Viewer: si apre dalla schermata Home, a tutto schermo e anche senza rete.' }),
      el('button', { class: 'm-pr', text: 'Installa', onclick: async () => { invito.prompt(); await invito.userChoice; invito = null; casa(); } }));
    else if (APPLE) b.append(el('div', { text: 'Prima di aggiungere i progetti installa l\'app: in Safari tocca Condividi e poi «Aggiungi alla schermata Home». Senza installazione Safari può cancellare i progetti dopo qualche giorno che non si usano.' }));
    else b.append(el('div', { text: 'Installa l\'app: in Chrome tocca ⋮ e poi «Installa app» o «Aggiungi a schermata Home». Si apre a tutto schermo e anche senza rete.' }));
    return b;
  }
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); invito = e; if (vista === 'progetti') casa(); });
  function aggiungi() {
    const guida = [...document.querySelectorAll('#benvenuto .passi')].map((o) => el('div', { 'data-solo': o.parentElement.dataset.solo, html: o.outerHTML }));
    foglio(el('h3', { text: 'Aggiungi progetto' }),
      el('button', { class: 'm-pr', text: 'Da uno ZIP', onclick: () => { chiudiFoglio(); $('in-zip').click(); } }),
      ...($('b-cartella').style.display === 'none' ? [] : [el('button', { class: 'm-pr sec', text: 'Da una cartella', onclick: () => { chiudiFoglio(); $('in-cartella').click(); } })]),
      el('button', { class: 'm-pr sec', text: 'Da uno o più file (IFC, PDF, DWG…)', onclick: () => { chiudiFoglio(); $('in-file').click(); } }),
      el('details', {}, el('summary', { text: 'Come preparare il progetto' }), ...guida));
  }
  function comandiProgetto(p) {
    foglio(el('h3', { class: 'no-i18n', text: p.nome }), el('div', { class: 'm-voci' },
      voce('Apri', () => apriProgetto(p.id)),
      voce('Cambia nome', () => {
        const i = el('input', { class: 'm-cercabox no-i18n', value: p.nome, 'aria-label': 'Nome del progetto' });
        foglio(el('h3', { text: 'Cambia nome' }), i, el('button', { class: 'm-pr', text: 'Salva', onclick: async () => { const n = i.value.trim(); chiudiFoglio(); if (n) { await ARCHIVIO.modifica(p.id, { nome: n }); casa(); } } }));
      }),
      voce('Togli dal dispositivo', async () => {
        if (await scegli('Togliere il progetto dal dispositivo?', 'I file originali, sul computer o nel cloud, non vengono toccati. Per rivederlo qui bisogna aggiungerlo di nuovo.', [['Togli dal dispositivo', true, 'rosso'], ['Annulla', null, 'sec']]))
          try { await ARCHIVIO.togli(p.id); if (corrente === p.id) { corrente = null; chiudiTutte(); A = null; FILES = []; } casa(); toast('Progetto tolto dal dispositivo.'); } catch (e) { toast(e.message, true); }
      })));
  }
  async function apriProgetto(id) {
    if (id === corrente && A && FILES.length) { progetto = id; sessione('pv-progetto', id); mostra(attiva ? 'vista' : 'file'); return; }
    occupato('Apertura del progetto…'); erroreApertura = '';
    await apriDaBase(async () => { const v = await ARCHIVIO.apri(id); FONTE.nome = v.nome; }, 'Apertura del progetto…');
    occupato(''); if (erroreApertura) { toast(erroreApertura, true); casa(); return; }
    corrente = progetto = id; entra();
  }
  function entra() {                               // progetto appena aperto: modello unico subito, altrimenti l'elenco
    sessione('pv-progetto', progetto);
    history.pushState({ pv: 1 }, '');
    const m = FILES.filter(eModello);
    if (FILES.length === 1) apriFile(FILES[0]);
    else if (m.length) { mostra('file'); vai('modello'); }
    else mostra('file');
  }

  // ---------------------------------------------------------------- aggancio ad app.js
  const apriDaBase = apriDa;
  window.apriDa = async (fn, etichetta) => {       // file scelti dall'utente: si aprono e si conservano
    occupato(etichetta); erroreApertura = '';
    await apriDaBase(fn, etichetta);
    if (erroreApertura) { occupato(''); toast(erroreApertura, true); casa(); return; }
    corrente = progetto = null;
    try {
      if (FONTE.tipo === 'file' && FONTE.nome === 'File scelti' && FILES.length)
        FONTE.nome = A.nome = FILES[0].nome.replace(/\.[^.]+$/, '') + (FILES.length > 1 ? ` + ${FILES.length - 1}` : '');
      const uguale = (await ARCHIVIO.elenco()).find((p) => p.nome === FONTE.nome); let id;
      if (uguale) {
        occupato('');
        id = await scegli('Progetto già presente', `«${FONTE.nome}» è già sul dispositivo. Vuoi aggiornarlo con i file appena scelti?`, [['Aggiorna', uguale.id], ['Conserva tutti e due', '', 'sec']]) || undefined;
      }
      occupato('Salvataggio sul dispositivo…');
      const v = await ARCHIVIO.salva(FONTE, id); corrente = progetto = v.id;
      toast('Progetto conservato: si apre anche senza rete.');
    } catch (e) { console.error(e); toast('Il progetto è aperto ma non è stato conservato: ' + (e.message || e), true); }
    occupato(''); entra();
  };
  window.benvenuto = (errore) => { if (errore) erroreApertura = errore; else casa(); };
  const apriFileBase = apriFile; window.apriFile = (f) => { apriFileBase(f); mostra('vista'); };
  const attivaBase = attiva_; window.attiva_ = (s) => { attivaBase(s); if (vista === 'vista') mostra('vista'); };
  const vuotaBase = vuota; window.vuota = () => { vuotaBase(); if (vista === 'vista') mostra('file'); };
  addEventListener('popstate', () => {             // tasto Indietro di Android
    if (vista === 'progetti' && !foglioAperto) return;
    indietro(); if (vista !== 'progetti') history.pushState({ pv: 1 }, '');
  });

  // ---------------------------------------------------------------- menu ⋯: i comandi della testata e del file
  function menu() {
    const dentro = vista !== 'progetti', f = [];
    const copia = (b) => voce(b.textContent, () => b.click());
    if (vista === 'vista' && attiva) {
      f.push(el('div', { class: 'm-capo no-i18n', text: attiva.f.nome }), el('div', { class: 'm-voci' }, voce('Condividi o stampa', () => $('b-stampa').click()),
        ...(attiva.immagine ? [voce('Condividi la vista come immagine', () => $('b-vista').click())] : []), ...attiva.azioni.map(copia), voce('Chiudi questo file', () => chiudi(attiva))));
    }
    if (dentro && schede.length > 1) f.push(el('div', { class: 'm-capo', text: 'File aperti' }), el('div', { class: 'm-voci' }, ...schede.map((s) => el('button', { class: 'm-voce', onclick: () => { chiudiFoglio(); attiva_(s); mostra('vista'); } },
      iconaFile(s.f), el('span', { class: 'tx' }, el('b', { class: 'no-i18n', text: s.f.nome })), s === attiva ? el('span', { class: 'segno', text: '✓' }) : ''))));
    if (dentro) f.push(el('div', { class: 'm-capo', text: 'Progetto' }), el('div', { class: 'm-voci' }, copia($('b-riassunto')), copia($('b-esame')), copia($('b-chiedi')), voce('I miei progetti', casa)));
    f.push(el('div', { class: 'm-capo', text: 'Project Viewer' }), el('div', { class: 'm-voci' }, voce('Configurazione', () => $('b-config').click()), voce('Manuale d\'uso', () => $('b-aiuto').click()),
      ...(typeof pvLingua === 'function' ? [voce(document.documentElement.lang === 'en' ? 'Italiano' : 'English', () => pvLingua(document.documentElement.lang === 'en' ? 'it' : 'en'))] : []),
      voce('Interfaccia completa, come sul computer', () => cambiaInterfaccia('completa'))),
      el('div', { class: 'm-nota', style: 'text-align:left', text: '🔒 I file si guardano e si condividono, non vengono mai modificati.' }), el('div', { class: 'm-nota', style: 'text-align:left;margin-top:4px', text: $('pie-ver').textContent }));
    foglio(...f);
  }

  casa(); riapri(apriProgetto);
  window.PVMOB_miniatura = async (url) => { if (progetto) try { await ARCHIVIO.modifica(progetto, { miniatura: url }); } catch (e) { /* solo un'anteprima */ } };   // chiamata da ifc/mobile.js
  return { attivo: true };
})();
