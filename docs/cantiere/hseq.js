// Segnala subito (0.11.0, 31/12/2026): infortunio, quasi infortunio, pericolo, ambiente o qualità, una cosa fatta bene. Tre tocchi: che cosa, la foto, Invia.
// Si può mandare senza nome: il telefono toglie nome, ora e numero dell'apparecchio e usa un canale unico di tutto il cantiere, non quello dell'impresa.
// Ciò che parte è una proposta: decide il coordinatore, e la sua risposta torna qui. Non sostituisce la telefonata ai soccorsi né le comunicazioni all'INAIL.
'use strict';
const HSE = {
  EN: {
    'Segnala subito': 'Report now', 'infortunio, pericolo, quasi infortunio: tre tocchi': 'injury, hazard, near miss: three taps', 'Che cosa è successo?': 'What happened?',
    'Qualcuno si è fatto male': 'Someone is hurt', 'prima si chiama il 112': 'call 112 first', 'Per poco non succedeva': 'Near miss', 'nessuno si è fatto male, ma poteva': 'nobody was hurt, but it was close',
    'Una situazione pericolosa': 'A dangerous situation', 'qualcosa che può far male a qualcuno': 'something that could hurt someone', 'Ambiente o qualità': 'Environment or quality', 'sversamento, rifiuti, polvere, lavoro da rifare': 'spill, waste, dust, work to be redone',
    'Una cosa fatta bene': 'Something done well', 'un esempio da ripetere': 'an example to follow', 'Le mie segnalazioni': 'My reports', 'Ancora nessuna.': 'None yet.',
    'Chiama il 112': 'Call 112', 'Prima i soccorsi, poi il capocantiere. Non spostare chi è ferito, se non è in pericolo.': 'Emergency services first, then the site foreman. Do not move the injured person unless they are in danger.',
    'Non scrivere nomi né che cosa si è fatto. Non fotografare la persona: solo il posto.': 'Do not write names or describe the injury. Do not photograph the person, only the place.',
    'Scatta la foto': 'Take the photo', 'Due parole, se servono': 'A few words, if needed', 'Facoltative': 'Optional', 'Dove': 'Where', 'Indica dove, sul modello': 'Show where, on the model', 'Cambia posto': 'Change place', 'Togli': 'Remove', 'facoltativo': 'optional',
    'Invia senza il mio nome': 'Send without my name', 'Invia': 'Send', 'Fai una foto o scrivi due parole.': 'Take a photo or write a few words.',
    'Partono solo la foto, le parole e il posto. Il canale è unico per tutto il cantiere: in ufficio non si vede il telefono né l\'impresa. In una squadra piccola qualcuno può capirlo lo stesso.': 'Only the photo, the words and the place are sent. One channel serves the whole site: the office cannot see the phone or the company. In a small crew someone may still guess.',
    'Nel file non c\'è il tuo nome, ma chi lo riceve vede chi glielo manda.': 'Your name is not in the file, but whoever receives it can see who sent it.',
    'Se il pericolo è immediato, fai allontanare subito le persone e avvisa il capocantiere. L\'app non avvisa nessuno da sola.': 'If the danger is immediate, get people away now and tell the site foreman. The app does not alert anyone by itself.',
    'Pronta da mandare in ufficio': 'Ready to send to the office', 'Parte da sola appena c\'è rete': 'It goes out by itself as soon as there is a connection', 'Grazie': 'Thank you',
    'da mandare': 'to be sent', 'mandata': 'sent', 'in ufficio, da guardare': 'at the office, to be reviewed', 'vista': 'reviewed', 'ci stanno lavorando': 'work in progress', 'risolta': 'solved', 'senza nome': 'without name', 'entro il': 'by', 'Solo il posto': 'Place only',
    'Un difetto del lavoro da far riparare? Usa «Segnala» nella prima schermata: va alla Direzione Lavori.': 'A defect to be repaired? Use «Segnala» on the first screen: it goes to works supervision.', 'Vedi il posto nel modello': 'See the place on the model',
  },
  lingua: () => localStorage.getItem('cantiere-lingua') || ((navigator.language || 'it').startsWith('it') ? 'it' : 'en'),
  t: (s) => (HSE.lingua() === 'en' && HSE.EN[s]) || s,
  si: () => !!C.dati.hseq,
  CAT: [['infortunio', 's', 'Qualcuno si è fatto male', 'prima si chiama il 112'], ['quasi', 'a', 'Per poco non succedeva', 'nessuno si è fatto male, ma poteva'], ['pericolo', 'a', 'Una situazione pericolosa', 'qualcosa che può far male a qualcuno'], ['ambiente', 'c', 'Ambiente o qualità', 'sversamento, rifiuti, polvere, lavoro da rifare'], ['positivo', '', 'Una cosa fatta bene', 'un esempio da ripetere']],
  nome: (k) => HSE.CAT.find((x) => x[0] === k)?.[2] || 'Segnalazione',
  mie: () => R.filter((r) => r.tipo === 'evento').reverse(),
  esito(r) { const x = (C.dati.hseq?.esiti || []).find((y) => y.id === r.id); return r.stato === 'da_mandare' ? { s: 'da_mandare' } : x ? { s: x.stato, risposta: x.risposta, entro: x.entro } : { s: 'mandata' }; },
  // le azioni e i problemi col mio nome, per il promemoria della prima schermata
  promemoria() {
    if (!C.dati.sicurezza) return null; const L = SIC.aperti().filter((x) => x.n && SIC.mio(x)), tardi = L.filter((x) => x.scadenza && x.scadenza < oggi()).length, ora = L.filter((x) => x.scadenza === oggi()).length, domani = L.filter((x) => x.scadenza === SIC.piu(oggi(), 1)).length;
    try { (tardi + ora ? navigator.setAppBadge?.(tardi + ora) : navigator.clearAppBadge?.())?.catch?.(() => {}); } catch (e) { /* solo dove c'è */ }
    if (!L.length) return null; const t = [tardi && `${tardi} in ritardo`, ora && `${ora} per oggi`, domani && `${domani} per domani`].filter(Boolean).join(', ');
    return el('button', { class: 'pro-mem' + (tardi ? ' no' : ora ? ' at' : ''), onclick: () => sicurezza() }, el('b', { text: `Aspettano te: ${quanti(L.length, 'azione', 'azioni')}` }), el('small', { text: t || 'nessuna in scadenza' }));
  },
};

function segnalaSubito() {
  const t = HSE.t, M = HSE.mie(), en = HSE.lingua() === 'en';
  schermata(t('Segnala subito'), t('Che cosa è successo?'), HSE.CAT.map(([k, c, a, b]) => grande(c + ' hs', t(a), t(b), () => segnalaEvento(k))),
    el('p', { class: 'avv', text: t('Un difetto del lavoro da far riparare? Usa «Segnala» nella prima schermata: va alla Direzione Lavori.') }),
    el('div', { class: 'pq lin' }, [['it', 'Italiano'], ['en', 'English']].map(([k, n]) => el('button', { text: n, lang: k, 'aria-pressed': String((k === 'en') === en), onclick: () => { localStorage.setItem('cantiere-lingua', k); segnalaSubito(); } }))),
    el('h2', { text: t('Le mie segnalazioni') }), M.length ? M.map(schedaEvento) : el('p', { text: t('Ancora nessuna.') }));
}
function schedaEvento(r) {
  const t = HSE.t, e = HSE.esito(r), et = { da_mandare: ['at', 'da mandare'], mandata: ['at', 'mandata'], arrivata: ['at', 'in ufficio, da guardare'], vista: ['ok', 'vista'], azione: ['at', 'ci stanno lavorando'], risolta: ['ok', 'risolta'] }[e.s];
  return el('div', { class: 'box' }, el('div', { class: 'et' }, el('i', { class: et[0], text: t(et[1]) + (e.entro ? `, ${t('entro il')} ${itData(e.entro)}` : '') }), r.anonima ? el('span', { text: t('senza nome') }) : null, el('span', { text: itData(r.data) })),
    el('b', { text: t(HSE.nome(r.categoria)) }), r.testo ? el('p', { text: r.testo }) : null, r.elemento ? el('p', { text: r.elemento }) : null, e.risposta ? el('p', { class: 'risp', text: `«${e.risposta}»` }) : null);
}

// da: arriva da una macchina, col titolo, il testo già iniziato e la schermata a cui tornare
async function segnalaEvento(cat, da = null) {
  const t = da ? MAC.t : HSE.t, torna = da?.indietro || segnalaSubito, chiave = da?.chiave || 'evento-' + cat, d = structuredClone(await bozza(chiave, { p: { testo: da?.testo || '', guid: [], elemento: '', piano: '' }, foto: [], anonima: false })), salva = () => tieni(chiave, d);
  const mostra = () => {
    const p = d.p, inf = cat === 'infortunio', nome = campoNome(), g = p.guid[0], rn = nome.riga || el('span', { hidden: true });
    const canale = SYNC.attivo() && !SYNC.tolto() && C.dati.anonimo, nota = el('p', { class: 'avv', hidden: !d.anonima, text: t(canale ? 'Partono solo la foto, le parole e il posto. Il canale è unico per tutto il cantiere: in ufficio non si vede il telefono né l\'impresa. In una squadra piccola qualcuno può capirlo lo stesso.' : 'Nel file non c\'è il tuo nome, ma chi lo riceve vede chi glielo manda.') });
    const sw = el('input', { type: 'checkbox', role: 'switch', onchange: () => { d.anonima = sw.checked; nota.hidden = !d.anonima; rn.hidden = d.anonima || !nome.riga; salva(); } }); sw.checked = d.anonima; rn.hidden = d.anonima || !nome.riga;
    const foto = campoFoto(d.foto, salva); foto.querySelector('.b').textContent = t('Scatta la foto'); foto.querySelector('.b').classList.add('scatta');
    schermata(t(da?.titolo || HSE.nome(cat)), C.man.nome,
      inf ? el('div', { class: 'box' }, el('a', { class: 'b link s112', href: 'tel:112', text: t('Chiama il 112') }), el('p', { text: t('Prima i soccorsi, poi il capocantiere. Non spostare chi è ferito, se non è in pericolo.') }), el('p', { text: t('Non scrivere nomi né che cosa si è fatto. Non fotografare la persona: solo il posto.') })) : null,
      foto, cat === 'pericolo' ? el('p', { class: 'avv', text: t('Se il pericolo è immediato, fai allontanare subito le persone e avvisa il capocantiere. L\'app non avvisa nessuno da sola.') }) : null,
      el('label', { class: 'c' }, t('Due parole, se servono'), el('textarea', { rows: 2, value: p.testo, placeholder: t('Facoltative'), oninput: (ev) => { p.testo = ev.target.value; salva(); } })),
      g ? el('div', { class: 'box', style: 'margin-top:12px' }, el('b', { text: p.elemento }), p.piano ? el('p', { text: p.piano }) : null, el('div', { class: 'due' }, bottone(t('Cambia posto'), () => scegliNelModello(p, salva, mostra)), bottone(t('Togli'), () => { Object.assign(p, { guid: [], elemento: '', piano: '' }); salva(); mostra(); }))) : bottone(`${t('Indica dove, sul modello')} (${t('facoltativo')})`, () => scegliNelModello(p, salva, mostra)),
      el('label', { class: 'sw' }, sw, el('span', { text: t('Invia senza il mio nome') })), nota, rn,
      bottone(t('Invia'), async (ev) => {
        if (!d.foto.length && p.testo.trim() === (da?.testo || '').trim() && !inf) { avvisa(t('Fai una foto o scrivi due parole.')); return; }
        if (!d.anonima && !nomeUtente() && !nome.prendi()) return; ev.target.disabled = true;
        if (!await salvaRilievo({ tipo: 'evento', categoria: cat, anonima: d.anonima, ...(d.anonima ? { autore: '' } : {}), guid: p.guid, elemento: p.elemento, piano: p.piano, data: oggi(), testo: p.testo.trim(), foto: d.foto })) { ev.target.disabled = false; return; }
        await buttaBozza(chiave); if (SYNC.attivo() && !SYNC.tolto()) SYNC.vai(true); segnalaSubito(); avvisa(`${t('Grazie')}. ${t(SYNC.attivo() && !SYNC.tolto() ? 'Parte da sola appena c\'è rete' : 'Pronta da mandare in ufficio')}`, 5000);
      }, 'v invia'));
    $('indietro').onclick = torna;
  };
  mostra();
}
