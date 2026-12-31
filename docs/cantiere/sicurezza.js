// Ispezioni di sicurezza (0.5.0, 30/12/2026): punti da controllare secondo le lavorazioni in corso, problemi con un responsabile e una scadenza, soluzioni con foto.
// Come il resto, ciò che si salva qui è una proposta: il coordinatore per la sicurezza la conferma in ufficio, e solo lui chiude un problema.
'use strict';
const SIC = {
  d: () => C.dati.sicurezza,
  piu(iso_, n) { const d = new Date(iso_ + 'T12:00'); d.setDate(d.getDate() + n); return iso(d).slice(0, 10); },
  giorno(d) { const n = Math.round((Date.parse(d + 'T12:00') - Date.parse(oggi() + 'T12:00')) / 864e5); return n === 0 ? 'oggi' : n === 1 ? 'domani' : n > 1 && n < 7 ? ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'][new Date(d + 'T12:00').getDay()] : itData(d); },
  entro: (d) => `entro ${/\d/.test(SIC.giorno(d)) ? 'il ' : ''}${SIC.giorno(d)}`,
  dopo: (r) => Date.parse(r.creato) > Date.parse(C.man.creato),                      // scritto qui dopo l'ultimo pacchetto: in ufficio non c'è ancora, o non è ancora tornato
  prossima() { const u = [this.d().ultima || '', ...R.filter((r) => r.tipo === 'ispezione').map((r) => r.data)].sort().pop(); return u ? this.piu(u, this.d().cadenza || 7) : ''; },
  risolto: (n) => R.find((r) => r.tipo === 'risolto' && r.n === n && SIC.dopo(r)),
  // problemi arrivati dall'ufficio, più quelli scritti su questo telefono e non ancora tornati con un numero
  problemi() {
    const L = (this.d().problemi || []).map((x) => { const r = this.risolto(x.n); return { ...x, stato: r && x.stato === 'aperto' ? 'risolto' : x.stato, mandata: r }; });
    for (const r of R.filter((y) => SIC.dopo(y))) {
      if (r.tipo === 'pericolo') L.push({ ...r, n: 0, stato: 'aperto', guid: r.guid[0] || '' });
      if (r.tipo === 'ispezione') for (const q of r.risposte) if (q.esito === 'no') L.push({ ...q.problema, n: 0, stato: 'aperto', guid: q.problema.guid[0] || '' });
    }
    return L;
  },
  aperti() { return this.problemi().filter((x) => x.stato === 'aperto'); },
  mio(x) { const n = nomeUtente().toLowerCase(); return !!n && (x.responsabile || '').trim().toLowerCase() === n; },
  sotto() {
    const p = this.prossima(), a = this.aperti().length, t = !p ? 'ispezione da fare' : p < oggi() ? `ispezione in ritardo, era per ${/\d/.test(this.giorno(p)) ? 'il ' : ''}${this.giorno(p)}` : `ispezione da fare ${this.entro(p)}`;
    return a ? `${t} · ${quanti(a, 'problema aperto', 'problemi aperti')}` : t;
  },
  // un gruppo serve se è sempre valido o se oggi cade in uno dei suoi periodi del programma dei lavori
  serve: (g) => g.sempre || (g.periodi || []).some(([a, b]) => a <= oggi() && oggi() <= b),
};

function sicurezza(tutti) {
  const io = SIC.problemi().filter((x) => SIC.mio(x)), solo = tutti === undefined ? io.length > 0 : !tutti, L = (solo ? io : SIC.problemi()).sort((a, b) => ORDINE[a.stato] - ORDINE[b.stato] || (b.gravita === 'grave') - (a.gravita === 'grave') || (a.scadenza || '9').localeCompare(b.scadenza || '9'));
  const scelta = nomeUtente() ? el('div', { class: 'pq' }, [['Assegnati a me', true], ['Tutti', false]].map(([t, v]) => el('button', { text: t, 'aria-pressed': String(v === solo), onclick: () => sicurezza(!v) }))) : null;
  schermata('Sicurezza', SIC.sotto().split(' · ')[0], grande('s', 'Fai l\'ispezione', 'solo i punti che servono oggi', () => ispezione()), grande('w', 'Segnala un problema', 'qualcosa di pericoloso visto adesso', () => pericolo()), AUD.D().length ? grande('w', MAC.t('Audit alle imprese'), AUD.sotto(), auditi) : null,
    el('h2', { text: 'Problemi' }), scelta, L.length ? L.map(schedaProblema) : el('p', { text: solo ? 'Nessun problema assegnato a te.' : 'Nessun problema aperto.' }));
}
const ORDINE = { aperto: 0, risolto: 1, chiuso: 2 };
function schedaProblema(x) {
  const tardi = x.stato === 'aperto' && x.scadenza && x.scadenza < oggi(), et = x.stato === 'chiuso' ? ['ok', 'chiuso'] : x.stato === 'risolto' ? ['at', 'da verificare'] : tardi ? ['no', `scaduto, era per ${/\d/.test(SIC.giorno(x.scadenza)) ? 'il ' : ''}${SIC.giorno(x.scadenza)}`] : [x.gravita === 'grave' || (x.scadenza && x.scadenza <= SIC.piu(oggi(), 1)) ? 'no' : 'at', x.scadenza ? SIC.entro(x.scadenza) : 'aperto'];
  const dove = [x.guid && nomeEl(x.guid), x.piano].filter(Boolean).join(' · '), chi = [x.responsabile, x.a_carico].filter(Boolean).join(', ');
  return el('div', { class: 'box' }, el('div', { class: 'et' }, el('i', { class: et[0], text: et[1] }), x.gravita === 'grave' && x.stato !== 'chiuso' ? el('i', { class: 'no', text: 'pericolo grave' }) : null, x.azione ? el('i', { class: 'az', text: x.azione === 'preventiva' ? 'azione preventiva' : 'azione correttiva' }) : null, x.n ? el('span', { text: `n. ${x.n}` }) : null),
    el('b', { text: x.testo || 'Vedi la foto' }), dove ? el('p', { text: dove }) : null, chi ? el('p', { text: `Lo risolve: ${chi}` }) : null,
    x.stato === 'chiuso' ? el('p', { text: `Verificato${x.chiuso ? ' il ' + itData(x.chiuso) : ''}` }) : x.stato === 'risolto' ? el('p', { text: x.mandata ? `Detto risolto ${quando(x.mandata.creato)}, ${x.mandata.stato === 'mandato' ? 'mandato in ufficio' : 'da mandare in ufficio'}. Lo chiude il coordinatore.` : 'Detto risolto. Lo chiude il coordinatore.' }) : null,
    x.guid && C.dati.elementi[x.guid] ? bottone('Vedi nel modello', async () => { await modello('guarda'); mostraElemento(x.guid); $('indietro').onclick = () => { V?.seleziona(null); sicurezza(); }; }) : null,
    x.stato === 'aperto' ? (x.n ? bottone('È stato risolto', () => risolto(x), 'v') : el('p', { class: 'avv', text: 'Scritto qui: prende il numero quando l\'ufficio lo riceve e rimanda il cantiere.' })) : null);
}

function risolto(x) {
  const foto = [], nome = campoNome(), t = el('textarea', { placeholder: 'Che cosa è stato fatto', 'aria-label': 'Che cosa è stato fatto' });
  schermata('Problema risolto', `n. ${x.n}`, el('div', { class: 'box' }, el('b', { text: x.testo || 'Vedi la foto' }), x.piano ? el('p', { text: x.piano }) : null), campoFoto(foto), el('label', { class: 'c' }, 'Che cosa è stato fatto', t), nome.riga, el('p', { class: 'avv', text: 'Resta aperto finché il coordinatore non lo verifica sul posto.' }),
    bottone('Salva', async (ev) => {
      if (!foto.length && !t.value.trim()) { avvisa('Fai una foto o scrivi due parole.'); return; }
      if (!nomeUtente() && !nome.prendi()) return; ev.target.disabled = true;
      if (await salvaRilievo({ tipo: 'risolto', n: x.n, guid: x.guid ? [x.guid] : [], elemento: x.guid ? nomeEl(x.guid) : 'Problema di sicurezza n. ' + x.n, piano: x.piano || '', data: oggi(), testo: t.value.trim(), foto })) { R = R.slice(); sicurezza(); avvisa('Salvato sul telefono: ricordati di mandarlo in ufficio', 5000); } else ev.target.disabled = false;
    }, 'v'));
  $('indietro').onclick = () => sicurezza();
}

// ---- modulo del problema: lo stesso per un «No» dell'ispezione e per un problema visto fuori. p e foto stanno in una bozza: si può uscire e tornare
const problemaVuoto = () => ({ testo: '', a_carico: C.dati.imprese?.[0] || '', responsabile: '', scadenza: SIC.piu(oggi(), 1), gravita: 'normale', guid: [], elemento: '', piano: '' });
function moduloProblema({ titolo, sotto, p, foto, salva, indietro, fatto, serveFoto, t: tr = (x) => x }) {
  const io = () => moduloProblema({ titolo, sotto, p, foto, salva, indietro, fatto, serveFoto, t: tr }), nome = campoNome();
  const testo = el('textarea', { value: p.testo, placeholder: tr('Due parole, per chi deve risolverlo'), oninput: (ev) => { p.testo = ev.target.value; salva(); } }), chi = campoImpresa(p.a_carico);
  if (chi.tagName === 'SELECT') p.a_carico = chi.value;
  const persone = () => (SIC.d().responsabili || []).filter((r) => !p.a_carico || r.impresa === p.a_carico), dl = el('datalist', { id: 'persone' }), riempi = () => dl.replaceChildren(...persone().map((r) => el('option', { value: r.nome })));
  const resp = el('input', { value: p.responsabile, list: 'persone', autocomplete: 'off', placeholder: tr('Nome e cognome'), oninput: (ev) => { p.responsabile = ev.target.value; salva(); } });
  chi.oninput = () => { const una = persone(); if (una.some((r) => r.nome === p.responsabile)) p.responsabile = resp.value = ''; p.a_carico = chi.value; riempi(); salva(); }; riempi();
  const data = el('input', { type: 'date', min: oggi(), value: p.scadenza, 'aria-label': tr('Altra data'), onchange: (ev) => entro(ev.target.value) });
  const giorni = [['Oggi', 0], ['Domani', 1], ['7 giorni', 7]].map(([t, n]) => el('button', { text: tr(t), 'data-g': SIC.piu(oggi(), n), onclick: () => entro(SIC.piu(oggi(), n)) }));
  const entro = (d) => { p.scadenza = data.value = d; giorni.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.g === d))); salva(); };
  const avv = el('div', { class: 'avv', text: tr('Se il pericolo è immediato, fai allontanare subito le persone e avvisa il coordinatore. La sospensione della lavorazione la decide e la firma lui: in ufficio il testo si prepara da solo.') });
  const grav = [['normale', 'Da sistemare'], ['grave', 'Pericolo grave']].map(([k, t]) => el('button', { text: tr(t), 'data-k': k, onclick: () => { p.gravita = k; if (k === 'grave') entro(oggi()); gradi(); salva(); } }));
  const gradi = () => { grav.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === p.gravita))); avv.hidden = p.gravita !== 'grave'; };
  const g = p.guid[0], fo = campoFoto(foto, salva); fo.querySelector('.b').textContent = tr('Aggiungi una foto');
  schermata(titolo, sotto, el('label', { class: 'c', style: 'margin-top:0' }, tr('Che cosa non va'), testo), serveFoto ? el('p', { text: tr('Qui serve una foto.') }) : null, fo,
    g ? el('div', { class: 'box', style: 'margin-top:12px' }, el('b', { text: p.elemento }), p.piano ? el('p', { text: p.piano }) : null, el('div', { class: 'due' }, bottone(tr('Cambia elemento'), () => scegliNelModello(p, salva, io)), bottone(tr('Togli'), () => { Object.assign(p, { guid: [], elemento: '', piano: '' }); salva(); io(); }))) : bottone(tr('Indica dove, sul modello'), () => scegliNelModello(p, salva, io)),
    el('label', { class: 'c' }, tr('Impresa'), chi), el('label', { class: 'c' }, tr('Chi lo risolve'), resp, dl), el('div', { class: 'c' }, el('h3', { text: tr('Da risolvere entro') }), el('div', { class: 'pq' }, giorni), data), el('h3', { text: tr('Gravità') }), el('div', { class: 'pq g' }, grav), avv, nome.riga,
    bottone(tr('Salva il problema'), async (ev) => {
      if (!p.testo.trim() && !foto.length) { avvisa(tr('Scrivi che cosa non va o fai una foto.')); return; }
      if (!p.a_carico.trim()) { avvisa(tr('Scegli l\'impresa.')); return; }
      if (!p.responsabile.trim()) { avvisa(tr('Scrivi il nome di chi lo risolve.')); resp.focus(); return; }
      if (!p.scadenza || p.scadenza < oggi()) { avvisa(tr('Scegli entro quando va risolto.')); return; }
      if (!nomeUtente() && !nome.prendi()) return;
      ev.target.disabled = true; const r = { nome: p.responsabile.trim(), impresa: p.a_carico }, l = SIC.d().responsabili ??= [];
      if (!l.some((y) => y.nome === r.nome && y.impresa === r.impresa)) { l.push(r); DB.metti('cantieri', C).catch(() => {}); }       // la prossima volta si sceglie dall'elenco
      p.fatto = true; if (await fatto() === false) ev.target.disabled = false;
    }, 'v'));
  entro(p.scadenza); gradi(); $('indietro').onclick = indietro;
}
let riportaElemento = null;
async function scegliNelModello(p, salva, torna) {
  riportaElemento = (g) => { riportaElemento = null; if (g) { Object.assign(p, { guid: [g], elemento: nomeEl(g), piano: C.dati.elementi[g]?.l || '' }); salva(); } V?.seleziona(null); torna(); };
  await modello('sicurezza'); $('indietro').onclick = () => riportaElemento(null);
}
function schedaSicurezza(guid) { if (!guid) { riportaElemento(null); return; } $('foglio').replaceChildren(capo(nomeEl(guid[0]), C.dati.elementi[guid[0]]?.l || ''), bottone('È qui', () => riportaElemento(guid[0]), 'v')); $('foglio').scrollTop = 0; }

async function pericolo() {
  const d = structuredClone(await bozza('pericolo', { p: problemaVuoto(), foto: [] })), salva = () => tieni('pericolo', d); if (d.p.scadenza < oggi()) d.p.scadenza = oggi();
  moduloProblema({ titolo: 'Problema di sicurezza', sotto: C.man.nome, p: d.p, foto: d.foto, salva, indietro: () => sicurezza(), async fatto() {
    const { fatto, ...p } = d.p;
    if (!await salvaRilievo({ tipo: 'pericolo', ...p, testo: p.testo.trim(), responsabile: p.responsabile.trim(), a_carico: p.a_carico.trim(), elemento: p.elemento || 'Problema di sicurezza', data: oggi(), foto: d.foto })) return false;
    await buttaBozza('pericolo'); sicurezza(true); avvisa('Problema salvato: mandalo subito in ufficio', 5000);
  } });
}

// ---- ispezione
async function ispezione() {
  const S = SIC.d(), d = structuredClone(await bozza('ispezione', { data: oggi(), r: {}, gruppi: S.gruppi.filter(SIC.serve).map((g) => g.id), nota: '' })), salva = () => tieni('ispezione', d);
  const di = (p) => (d.r[p.id] ??= { esito: '', foto: [], problema: null }), attivi = () => S.gruppi.filter((g) => d.gruppi.includes(g.id)), punti = () => attivi().flatMap((g) => g.punti);
  const manca = (p) => { const x = di(p); return !x.esito || (x.esito === 'no' && !x.problema?.fatto) || (x.esito !== 'non_applicabile' && p.foto_obbligatoria && !x.foto.length); };
  const mostra = (dove) => {
    const nome = campoNome(), stato = el('p', { class: 'conta' }); let i = 0;
    const conta = () => { const n = punti().filter(manca).length, t = punti().length; stato.textContent = n ? `${n === 1 ? 'Manca' : 'Mancano'} ${quanti(n, 'punto', 'punti')} su ${t}` : 'Ispezione completa'; $('sotto').textContent = `${itData(oggi())} · ${t - n} punti su ${t}`; };
    const scheda = (p) => {
      const x = di(p), pr = el('div'), foto = el('div'); i++;
      const problema = () => moduloProblema({ titolo: 'Problema di sicurezza', sotto: p.testo, p: x.problema, foto: x.foto, salva, serveFoto: p.foto_obbligatoria, indietro: () => { if (!x.problema.fatto) { x.esito = ''; } salva(); mostra(p.id); }, async fatto() { salva(); await codaBozza; mostra(p.id); } });
      const q = el('div', { class: 'pq s' }, [['si', 'Sì'], ['no', 'No'], ['non_applicabile', 'Non serve']].map(([k, t]) => el('button', { text: t, 'data-k': k, onclick: () => { x.esito = k; if (k === 'no') { x.problema ??= problemaVuoto(); salva(); problema(); } else { salva(); segna(); } } })));
      const segna = () => {
        q.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === x.esito))); const c = x.problema;
        pr.replaceChildren(...(x.esito === 'no' && c?.fatto ? [el('p', { class: 'pro', text: `Problema aperto: ${c.responsabile || c.a_carico}, ${SIC.entro(c.scadenza)}${c.gravita === 'grave' ? '. Pericolo grave' : ''}` }), bottone('Rivedi il problema', problema)] : []));
        foto.replaceChildren(...(x.esito === 'no' ? [] : p.foto_obbligatoria ? [el('p', { text: 'Qui serve una foto.' }), campoFoto(x.foto, () => { salva(); conta(); })] : [])); conta();
      };
      const b = el('div', { class: 'box', id: 'pt-' + p.id }, el('b', { text: `${i}. ${p.testo}` }), q, pr, foto); queueMicrotask(segna); return b;
    };
    const altri = S.gruppi.filter((g) => !d.gruppi.includes(g.id));
    schermata('Ispezione di sicurezza', itData(oggi()), S.programma === false ? el('p', { class: 'avv', style: 'margin:0 0 12px', text: 'Nel cantiere non c\'è il programma dei lavori: aggiungi tu, in fondo, i punti delle lavorazioni in corso.' }) : null,
      attivi().flatMap((g) => [el('h2', { text: g.titolo }), ...g.punti.map(scheda)]),
      altri.length ? [el('h2', { text: 'Altri lavori in corso?' }), el('p', { text: 'Dal programma oggi non risultano. Se ci sono, aggiungi i loro punti.' }), ...altri.map((g) => bottone(`+ ${g.titolo}`, () => { d.gruppi.push(g.id); salva(); mostra(g.punti[0].id); }))] : null,
      el('label', { class: 'c' }, 'Note', el('textarea', { value: d.nota, placeholder: 'Facoltative', oninput: (ev) => { d.nota = ev.target.value; salva(); } })), stato, nome.riga,
      bottone('Salva l\'ispezione', async (ev) => {
        const P = punti(); if (P.every((p) => !di(p).esito)) { avvisa('Rispondi almeno a un punto.'); return; }
        const n = P.filter(manca), b = ev.currentTarget; if (n.length && !b.dataset.ok) { b.dataset.ok = 1; b.textContent = 'Salva lo stesso'; avvisa(`${n.length === 1 ? 'Manca' : 'Mancano'} ${quanti(n.length, 'punto', 'punti')}. Tocca ancora per salvarla incompleta.`, 5000); $('pt-' + n[0].id)?.scrollIntoView({ block: 'center' }); return; }
        if (!nomeUtente() && !nome.prendi()) return; b.disabled = true; const foto = [];
        const risposte = P.filter((p) => di(p).esito).map((p) => { const x = di(p), f = x.foto.map((y) => foto.push(y) - 1), { fatto, ...c } = x.problema || {}; return { punto: p.id, esito: x.esito, testo: '', foto: f, ...(x.esito === 'no' ? { problema: { ...c, testo: c.testo.trim() || p.testo } } : {}) }; }), no = risposte.filter((r) => r.esito === 'no').length;
        if (await salvaRilievo({ tipo: 'ispezione', guid: [], elemento: `Ispezione del ${itData(oggi())}`, piano: '', data: oggi(), testo: d.nota.trim(), risposte, completa: !n.length, foto })) { await buttaBozza('ispezione'); sicurezza(true); avvisa(no ? `Ispezione salvata, ${quanti(no, 'problema', 'problemi')}: mandala in ufficio` : 'Ispezione salvata: nessun problema', 5000); } else b.disabled = false;
      }, 'v')); conta();
    $('indietro').onclick = () => sicurezza(); if (dove) requestAnimationFrame(() => $('pt-' + dove)?.scrollIntoView({ block: 'center' }));
  };
  mostra();
}
