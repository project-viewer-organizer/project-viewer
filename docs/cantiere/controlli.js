// Macchine e audit (0.11.0, 31/12/2026). Macchina: si inquadra il cartello e si vede subito se si può usare; da lì si segnala un guasto.
// Audit: le domande sull'impresa, una risposta per ciascuna; ogni «No» diventa un problema con un responsabile e una scadenza.
// Lo stato si rifà sul telefono con la data di oggi, con la stessa regola dell'ufficio (controlli_cantiere.stato): vale anche senza rete.
'use strict';
const MAC = {
  EN: {
    'Macchine': 'Machines', 'si può usare oppure no': 'can it be used or not', 'Si può usare': 'OK to use', 'Non usare': 'Do not use', 'Da completare': 'Check first', 'chiedi al capocantiere prima di usarla': 'ask the site foreman before using it',
    'avvisa il capocantiere': 'tell the site foreman',
    'tutte le scadenze in regola': 'all inspections up to date', 'nessuna scadenza scritta': 'no inspection on record', 'da non usare': 'not to be used', 'in scadenza': 'due soon', 'da completare': 'to be completed', 'in regola': 'up to date', 'scade presto': 'due soon',
    'manca la data dell\'ultima': 'date of the last one missing', 'Matricola': 'Serial no.', 'Impresa': 'Company', 'ultima': 'last', 'prossima': 'next', 'Segnala un guasto': 'Report a fault', 'Guasto': 'Fault', 'Tutte le macchine': 'All machines', 'Cerca una macchina': 'Find a machine',
    'Inquadra il cartello sulla macchina con la fotocamera, oppure toccala qui.': 'Scan the sign on the machine with your camera, or tap it here.', 'Dati dell\'ufficio, preparati': 'Office data, prepared', 'Chi manovra controlla sempre la macchina prima di usarla.': 'The operator always checks the machine before using it.',
    'Questa macchina non è nel registro': 'This machine is not in the register', 'Il cartello è nuovo, o la macchina è uscita dal cantiere. Non usarla finché non hai chiesto al capocantiere.': 'The sign is new, or the machine has left the site. Do not use it until you have asked the site foreman.',
    'Verifica periodica': 'Periodic inspection', 'Controllo di funi e catene': 'Rope and chain check',
    'Audit': 'Audit', 'Audit alle imprese': 'Company audits', 'nessuno in programma': 'none planned', 'in ritardo': 'overdue', 'Scegli l\'impresa da controllare.': 'Choose the company to check.', 'primo audit': 'first audit', 'fatto qui, da mandare': 'done here, to be sent', 'fatto qui e mandato': 'done here and sent', 'Le altre imprese': 'Other companies', 'fuori programma': 'not planned',
    'Sì': 'Yes', 'No': 'No', 'Non serve': 'Not applicable', 'Rivedi il problema': 'Review the problem', 'Problema aperto': 'Open problem', 'Note': 'Notes', 'Facoltative': 'Optional', 'Salva l\'audit': 'Save the audit', 'Salva lo stesso': 'Save anyway', 'Rispondi almeno a una domanda.': 'Answer at least one question.', 'Audit completo': 'Audit complete',
    'Tocca ancora per salvarlo incompleto.': 'Tap again to save it incomplete.', 'Audit salvato': 'Audit saved', 'Il coordinatore lo mette in archivio e apre le azioni.': 'The coordinator files it and opens the actions.', 'Ogni No chiede chi lo risolve ed entro quando.': 'Each No asks who will fix it and by when.', 'domande': 'questions', 'Mancano': 'Missing', 'entro il': 'by',
    'Il piano operativo di sicurezza è in cantiere e aggiornato': 'The company safety plan (POS) is on site and up to date', 'Le persone presenti sono quelle comunicate, con la tessera di riconoscimento': 'The people on site are those declared, with ID cards', 'Attestati di formazione disponibili per chi è presente': 'Training certificates available for everyone on site', 'Idoneità sanitaria valida per la mansione': 'Valid medical fitness for the job',
    'Chi usa gru, piattaforme e macchine ha l\'abilitazione': 'Operators of cranes, platforms and machines are certified', 'Le macchine dell\'impresa sono nel registro e in regola con le verifiche': 'The company\'s machines are in the register and their inspections are up to date', 'Protezioni individuali consegnate, adatte e in buono stato': 'Protective equipment issued, suitable and in good condition', 'Addetti all\'emergenza e al primo soccorso presenti': 'Emergency and first-aid staff present', 'Prodotti chimici con la scheda di sicurezza e conservati bene': 'Chemicals with safety data sheets and properly stored', 'Rifiuti separati, con i documenti di trasporto': 'Waste sorted, with transport documents', 'Le azioni aperte a carico dell\'impresa sono in corso o chiuse': 'The open actions assigned to the company are in progress or closed', 'Materiali arrivati con i documenti richiesti dal capitolato': 'Materials delivered with the documents required by the specification',
    'Aggiungi una foto': 'Add a photo', 'Che cosa non va': 'What is wrong', 'Due parole, per chi deve risolverlo': 'A few words, for whoever has to fix it', 'Indica dove, sul modello': 'Show where, on the model', 'Cambia elemento': 'Change element', 'Togli': 'Remove', 'Chi lo risolve': 'Who will fix it', 'Nome e cognome': 'Full name', 'Da risolvere entro': 'To be fixed by', 'Altra data': 'Other date', 'Oggi': 'Today', 'Domani': 'Tomorrow', '7 giorni': '7 days', 'Gravità': 'Severity', 'Da sistemare': 'To be fixed', 'Pericolo grave': 'Serious danger',
    'Salva il problema': 'Save the problem', 'Scrivi che cosa non va o fai una foto.': 'Write what is wrong or take a photo.', 'Scegli l\'impresa.': 'Choose the company.', 'Scrivi il nome di chi lo risolve.': 'Write the name of who will fix it.', 'Scegli entro quando va risolto.': 'Choose when it must be fixed.', 'Qui serve una foto.': 'A photo is needed here.', 'Problema': 'Problem',
    'Se il pericolo è immediato, fai allontanare subito le persone e avvisa il coordinatore. La sospensione della lavorazione la decide e la firma lui: in ufficio il testo si prepara da solo.': 'If the danger is immediate, get people away now and tell the coordinator. Only the coordinator decides and signs a stop of the work: the office prepares the text.',
  },
  t: (s) => (HSE.lingua() === 'en' && MAC.EN[s]) || HSE.t(s),
  L: () => C.dati.hseq?.macchine || [],
  // no: ferma o scaduta; nd: manca una data; presto: entro 30 giorni; ok
  stato(m, g = oggi()) {
    const t = MAC.t, en = HSE.lingua() === 'en', S = m.scadenze || [], k = (s) => t(s.nome), ord = (a, b) => a.prossima.localeCompare(b.prossima);
    if (m.ferma) return ['no', `${en ? 'stopped on' : 'ferma dal'} ${itData(m.ferma.data)}: ${m.ferma.testo}`];
    const s = S.filter((x) => x.prossima && x.prossima < g).sort(ord)[0]; if (s) return ['no', `${k(s)}: ${en ? 'expired on' : 'scadenza passata il'} ${itData(s.prossima)}`];
    const v = S.find((x) => !x.prossima); if (v) return ['nd', `${k(v)}: ${t('manca la data dell\'ultima')}`];
    const p = S.filter((x) => x.prossima <= SIC.piu(g, 30)).sort(ord)[0]; if (p) return ['presto', `${k(p)} ${t('entro il')} ${itData(p.prossima)}`];
    return S.length ? ['ok', t('tutte le scadenze in regola')] : ['nd', t('nessuna scadenza scritta')];
  },
  sotto() { const S = MAC.L().map((m) => MAC.stato(m)[0]), n = (k) => S.filter((x) => x === k).length, t = MAC.t; return [n('no') && `${n('no')} ${t('da non usare')}`, n('nd') && `${n('nd')} ${t('da completare')}`, n('presto') && `${n('presto')} ${t('in scadenza')}`].filter(Boolean).join(', ') || t('tutte le scadenze in regola'); },
};
const lingue = (rifai) => el('div', { class: 'pq lin' }, [['it', 'Italiano'], ['en', 'English']].map(([k, n]) => el('button', { text: n, lang: k, 'aria-pressed': String((k === 'en') === (HSE.lingua() === 'en')), onclick: () => { localStorage.setItem('cantiere-lingua', k); rifai(); } })));

function macchine() {
  const t = MAC.t, O = { no: 0, nd: 1, presto: 2, ok: 3 }, L = MAC.L().map((m) => [m, ...MAC.stato(m)]).sort((a, b) => O[a[1]] - O[b[1]] || a[0].n - b[0].n), et = { no: ['no', 'Non usare'], nd: ['at', 'Da completare'], presto: ['at', 'scade presto'], ok: ['ok', 'Si può usare'] };
  const lista = el('div'), riempi = (q = '') => lista.replaceChildren(...L.filter(([m]) => `${m.nome} ${m.sigla} ${m.impresa}`.toLowerCase().includes(q.toLowerCase())).map(([m, s, perche]) => el('button', { class: 'box mriga', onclick: () => macchina(m.n) }, el('span', { class: 'et' }, el('i', { class: et[s][0], text: t(et[s][1]) }), m.sigla ? el('span', { text: m.sigla }) : null), el('b', { text: m.nome }), el('small', { text: s === 'ok' ? m.impresa : perche }))));
  schermata(t('Macchine'), MAC.sotto(), el('p', { text: t('Inquadra il cartello sulla macchina con la fotocamera, oppure toccala qui.') }), L.length > 8 ? el('input', { type: 'search', placeholder: t('Cerca una macchina'), 'aria-label': t('Cerca una macchina'), oninput: (e) => riempi(e.target.value) }) : null, lista, lingue(macchine)); riempi();
}
function macchina(n) {
  const t = MAC.t, m = MAC.L().find((x) => x.n === n), io = () => macchina(n);
  if (!m) { schermata(t('Macchine'), C.man.nome, el('div', { class: 'sema no' }, el('b', { text: t('Questa macchina non è nel registro') }), el('span', { text: t('Il cartello è nuovo, o la macchina è uscita dal cantiere. Non usarla finché non hai chiesto al capocantiere.') })), bottone(t('Tutte le macchine'), macchine), lingue(io)); return; }
  const [s, perche] = MAC.stato(m), riga = (a, b, c = '') => (b ? el('div', { class: 'dato ' + c }, el('span', { text: a }), el('b', { text: b })) : null);
  schermata(m.nome, C.man.nome, el('div', { class: 'sema ' + s, role: 'status' }, el('b', { text: t({ no: 'Non usare', nd: 'Da completare' }[s] || 'Si può usare') }), el('span', { text: perche }), s === 'no' || s === 'nd' ? el('span', { text: t(s === 'no' ? 'avvisa il capocantiere' : 'chiedi al capocantiere prima di usarla') }) : null),
    el('div', { class: 'box' }, riga(t('Matricola'), m.sigla), riga(t('Impresa'), m.impresa), (m.scadenze || []).map((x) => el('div', { class: 'dato' + (x.prossima && x.prossima < oggi() ? ' rosso' : '') }, el('span', { text: t(x.nome) }), el('b', { text: x.prossima ? `${t('prossima')} ${itData(x.prossima)}` : t('manca la data dell\'ultima') }), x.ultima ? el('small', { text: `${t('ultima')} ${itData(x.ultima)}` }) : null))),
    el('p', { class: 'avv', text: `${t('Dati dell\'ufficio, preparati')} ${itData(iso(new Date(C.man.creato)).slice(0, 10))}. ${t('Chi manovra controlla sempre la macchina prima di usarla.')}` }),
    bottone(t('Segnala un guasto'), () => segnalaEvento('pericolo', { titolo: 'Guasto', chiave: 'guasto-' + n, testo: `${m.nome}${m.sigla ? ' (' + m.sigla + ')' : ''}: `, indietro: io }), 'v'), bottone(t('Tutte le macchine'), macchine), lingue(io));
}

// ---------------------------------------------------------------- audit
const AUD = {
  P: () => C.dati.hseq?.audit?.programma || [], D: () => C.dati.hseq?.audit?.domande || [],
  mio: (imp) => R.filter((r) => r.tipo === 'audit' && r.impresa_audit === imp && SIC.dopo(r)).pop(),
  tardi: () => AUD.P().filter((p) => p.prossimo < oggi() && !AUD.mio(p.impresa)).length,
  sotto: () => { const n = AUD.tardi(), p = AUD.P().filter((x) => !AUD.mio(x.impresa)).map((x) => x.prossimo).sort()[0]; return n ? `${n} ${MAC.t('in ritardo')}` : p ? `${MAC.t('prossima')} ${itData(p)}` : MAC.t('nessuno in programma'); },
};
function auditi() {
  const t = MAC.t, P = AUD.P(), altre = (C.dati.imprese || []).filter((i) => !P.some((p) => p.impresa === i));
  const una = (imp, sotto, c) => { const r = AUD.mio(imp); return grande(r ? 'w' : c, imp, r ? t(r.stato === 'mandato' ? 'fatto qui e mandato' : 'fatto qui, da mandare') : sotto, () => audit(imp)); };
  schermata(t('Audit alle imprese'), AUD.sotto(), el('p', { text: t('Scegli l\'impresa da controllare.') }), [...P].sort((a, b) => a.prossimo.localeCompare(b.prossimo)).map((p) => una(p.impresa, `${t('entro il')} ${itData(p.prossimo)}${p.prossimo < oggi() ? ', ' + t('in ritardo') : ''}`, p.prossimo < oggi() ? 's' : 'w')), altre.length ? [P.length ? el('h2', { text: t('Le altre imprese') }) : null, ...altre.map((i) => una(i, t('fuori programma'), 'w'))] : null, lingue(auditi));
  $('indietro').onclick = () => sicurezza();
}
async function audit(impresa) {
  const t = MAC.t, D = AUD.D(), chiave = 'audit-' + impresa, d = structuredClone(await bozza(chiave, { r: {}, nota: '' })), salva = () => tieni(chiave, d), di = (p) => (d.r[p.id] ??= { esito: '', foto: [], problema: null }), manca = (p) => { const x = di(p); return !x.esito || (x.esito === 'no' && !x.problema?.fatto); };
  const mostra = (dove) => {
    const nome = campoNome(), stato = el('p', { class: 'conta' }), conta = () => { const n = D.filter(manca).length; stato.textContent = n ? `${t('Mancano')} ${n} ${t('domande')} / ${D.length}` : t('Audit completo'); $('sotto').textContent = `${impresa} · ${D.length - n} / ${D.length}`; };
    const scheda = (p, i) => {
      const x = di(p), pr = el('div'), problema = () => moduloProblema({ titolo: t('Problema'), sotto: t(p.testo), p: x.problema, foto: x.foto, salva, t, indietro: () => { if (!x.problema.fatto) x.esito = ''; salva(); mostra(p.id); }, async fatto() { salva(); await codaBozza; mostra(p.id); } });
      const q = el('div', { class: 'pq s' }, [['si', 'Sì'], ['no', 'No'], ['non_applicabile', 'Non serve']].map(([k, n]) => el('button', { text: t(n), 'data-k': k, onclick: () => { x.esito = k; if (k === 'no') { x.problema ??= { ...problemaVuoto(), a_carico: impresa, scadenza: SIC.piu(oggi(), 7) }; salva(); problema(); } else { salva(); segna(); } } })));
      const segna = () => { q.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === x.esito))); const c = x.problema; pr.replaceChildren(...(x.esito === 'no' && c?.fatto ? [el('p', { class: 'pro', text: `${t('Problema aperto')}: ${c.responsabile || c.a_carico}, ${t('entro il')} ${itData(c.scadenza)}` }), bottone(t('Rivedi il problema'), problema)] : [])); conta(); };
      queueMicrotask(segna); return el('div', { class: 'box', id: 'pt-' + p.id }, el('b', { text: `${i + 1}. ${t(p.testo)}` }), p.fonte ? el('p', { class: 'fon', text: p.fonte }) : null, q, pr);
    };
    schermata(t('Audit'), impresa, el('p', { text: t('Ogni No chiede chi lo risolve ed entro quando.') }), D.map(scheda), el('label', { class: 'c' }, t('Note'), el('textarea', { value: d.nota, placeholder: t('Facoltative'), oninput: (e) => { d.nota = e.target.value; salva(); } })), stato, nome.riga,
      bottone(t('Salva l\'audit'), async (ev) => {
        if (D.every((p) => !di(p).esito)) { avvisa(t('Rispondi almeno a una domanda.')); return; }
        const n = D.filter(manca), b = ev.currentTarget; if (n.length && !b.dataset.ok) { b.dataset.ok = 1; b.textContent = t('Salva lo stesso'); avvisa(`${t('Mancano')} ${n.length} ${t('domande')}. ${t('Tocca ancora per salvarlo incompleto.')}`, 5000); $('pt-' + n[0].id)?.scrollIntoView({ block: 'center' }); return; }
        if (!nomeUtente() && !nome.prendi()) return; b.disabled = true; const foto = [];
        const risposte = D.filter((p) => di(p).esito).map((p) => { const x = di(p), f = x.esito === 'no' ? x.foto.map((y) => foto.push(y) - 1) : [], { fatto, ...c } = x.problema || {}; return { punto: p.id, esito: x.esito, testo: '', foto: f, ...(x.esito === 'no' ? { problema: { ...c, testo: (c.testo || '').trim() || p.testo } } : {}) }; });
        if (await salvaRilievo({ tipo: 'audit', impresa_audit: impresa, guid: [], elemento: `Audit a ${impresa}`, piano: '', data: oggi(), testo: d.nota.trim(), risposte, completa: !n.length, foto })) { await buttaBozza(chiave); R = (await DB.rilievi(C.id)).filter((r) => r.stato !== 'bozza'); if (SYNC.attivo() && !SYNC.tolto()) SYNC.vai(true); auditi(); avvisa(`${t('Audit salvato')}. ${t('Il coordinatore lo mette in archivio e apre le azioni.')}`, 5000); } else b.disabled = false;
      }, 'v'), lingue(() => mostra())); conta();
    $('indietro').onclick = auditi; if (dove) requestAnimationFrame(() => $('pt-' + dove)?.scrollIntoView({ block: 'center' }));
  };
  mostra();
}
