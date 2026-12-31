// Sincronizzazione dell'app di cantiere (0.11.0, 31/12/2026): quando c'è rete i rilievi partono e il cantiere si aggiorna da solo.
// Vale solo per i cantieri collegati dall'ufficio con un codice per impresa (link con &t=). Gli altri mandano il file a mano, come prima.
// Il punto di raccolta riceve file già cifrati e non li può leggere. Un rilievo rimandato due volte ha lo stesso id: in ufficio entra una volta sola.
'use strict';
const SYNC = (() => {
  const ATTESA = 60000, OGNI = 300000, PEZZO = 20e6, TROPPO = 85e6;         // un minuto per ripensarci; si chiede ogni 5 minuti
  let corso = null, prossimo = null, rete = true, ripeti = false;
  const k = () => 'cantiere-scambio:' + C.id, diario = () => { try { return JSON.parse(localStorage.getItem(k())) || {}; } catch (e) { return {}; } };
  const segna = (x) => localStorage.setItem(k(), JSON.stringify({ ...diario(), ...x }));
  const attivo = () => !!C?.t, tolto = () => attivo() && diario().tolto === C.t;
  const telefono = () => { let t = localStorage.getItem('cantiere-telefono'); if (!t) { t = [...crypto.getRandomValues(new Uint8Array(6))].map((x) => x.toString(16).padStart(2, '0')).join(''); localStorage.setItem('cantiere-telefono', t); } return t; };

  // l'unico punto che parla con la raccolta. an: il canale unico di cantiere per le segnalazioni senza nome, dove il numero del telefono non parte
  async function raccolta(c, metodo, via, corpo, an) {
    let r; try { r = await fetch((an ? c.url.replace(/[0-9a-f]{8}\/pacchetto$/, an.k + '/') : c.url.replace(/pacchetto$/, '')) + via, { method: metodo, body: corpo, cache: 'no-store', credentials: 'omit', headers: { Authorization: 'Bearer ' + (an ? an.gettone : c.t), ...(an ? {} : { 'X-Telefono': telefono() }), ...(corpo ? { 'Content-Type': 'application/octet-stream' } : {}) } }); } catch (e) { throw Object.assign(new Error('Non c\'è rete, o il punto di raccolta non risponde.'), { rete: true }); }
    if (r.status === 401 || r.status === 403) throw Object.assign(new Error('L\'ufficio ha tolto questo collegamento, o il link è vecchio.'), { tolto: !an, canale: !!an });
    if (!r.ok) { const t = await r.json().catch(() => ({})); throw new Error(t.errore || 'La raccolta non risponde: riprovo più tardi.'); }
    return r;
  }
  const peso = (r) => (r.foto || []).reduce((s, f) => s + f.blob.size, 0) + 2000;
  function gruppi(l) { const G = []; let n = Infinity; for (const r of l) { const p = peso(r); if (n + p > PEZZO) { G.push([]); n = 0; } G.at(-1).push(r); n += p; } return G; }
  const nomeFile = () => iso().slice(0, 19).replace(/[-:]/g, '') + '_' + crypto.randomUUID() + '.pvr';

  // che cosa porta il pacchetto nuovo, in parole
  function novita(a, b) {
    const L = [], noti = new Set((a?.dati.sicurezza?.problemi || []).map((p) => p.n)), seg = new Set((a?.dati.segnalazioni || []).map((p) => p.n)), arr = new Map((a?.dati.arresti || []).map((x) => [x.lista + x.guid, x.stato]));
    for (const p of b.dati.sicurezza?.problemi || []) if (!noti.has(p.n) && p.stato === 'aperto') L.push(`${p.gravita === 'grave' ? 'Pericolo grave' : 'Problema di sicurezza'} n. ${p.n}: ${breve(p.testo, 70)}`);
    for (const s of b.dati.segnalazioni || []) if (!seg.has(s.n)) L.push(`Da riparare n. ${s.n}: ${breve(s.testo, 70)}`);
    for (const x of b.dati.arresti || []) if (x.stato !== 'attesa' && arr.get(x.lista + x.guid) !== x.stato) L.push(`${x.stato === 'ok' ? 'Ok dato' : 'Fermo'}: ${bello(x.elemento || '')}`);
    const esi = new Map((a?.dati.hseq?.esiti || []).map((x) => [x.id, x.stato + x.risposta])), miei = new Set(R.filter((r) => r.tipo === 'evento').map((r) => r.id));
    for (const x of b.dati.hseq?.esiti || []) if (miei.has(x.id) && x.stato !== 'arrivata' && esi.get(x.id) !== x.stato + x.risposta) L.push(`Risposta alla tua segnalazione: ${breve(x.risposta || x.stato, 70)}`);
    const per = new Map((a?.dati.hseq?.permessi?.lista || []).map((x) => [x.id, x.stato])), io = (b.man.impresa || '').toLowerCase();
    for (const x of b.dati.hseq?.permessi?.lista || []) if ((R.some((r) => r.id === x.id) || (io && x.impresa.toLowerCase() === io)) && per.get(x.id) !== x.stato && x.stato !== 'chiuso') L.push(`${x.stato === 'ok' ? 'Ok al permesso' : 'Non si fa, permesso'} n. ${x.n}: ${PER.tipo(x.tipo).nome.toLowerCase()}, ${itData(x.data)} ${x.dalle}-${x.alle}`);
    if (a && a.man.modello.origine_sha256 !== b.man.modello.origine_sha256) L.push('Modello nuovo');
    return L;
  }

  async function giro(c, subito) {
    const tutti = (await DB.rilievi(c.id)).filter((r) => r.stato === 'da_mandare' && !r.pesante && (subito || Date.now() - Date.parse(r.creato) > ATTESA)), l = tutti.filter((r) => !r.anonima); let n = 0;
    const partiti = async (g) => { const ora = new Map((await DB.rilievi(c.id)).map((r) => [r.id, r])); for (const r of g) { const v = ora.get(r.id); if (v?.creato === r.creato) { v.stato = 'mandato'; v.mandato = iso(); await DB.metti('rilievi', v); const q = R.find((y) => y.id === v.id); if (q) { q.stato = 'mandato'; q.mandato = v.mandato; } n++; } } };      // riscritto o tolto mentre partiva: si lascia com'è adesso
    for (const g of gruppi(l)) {
      const f = await fileRilievi(g, c); if (f.size > TROPPO) { for (const r of g) r.pesante = true; await DB.metti('rilievi', g); continue; }      // un solo rilievo enorme: si manda come file
      await raccolta(c, 'PUT', 'rilievi/' + nomeFile(), f);
      await partiti(g);
    }
    const s = await (await raccolta(c, 'GET', 'stato?visto')).json(), attuale = prossimo?.id === c.id ? prossimo : c;
    if (s.pacchetto && s.pacchetto.rev !== attuale.rev) {
      const r = await raccolta(c, 'GET', 'pacchetto'), nuovo = await installa(await r.arrayBuffer(), c.k, c.url, { t: c.t, rev: r.headers.get('X-Rev') || s.pacchetto.rev });
      const L = novita(attuale, nuovo); if (L.length) segna({ arrivati: L, arrivatiIl: iso() }); prossimo = nuovo;
    }
    // senza nome, una per file e dal canale del cantiere. Se l'ufficio lo ha appena cambiato, restano qui e partono con il pacchetto nuovo
    const via = (prossimo?.id === c.id ? prossimo : c).dati.anonimo;
    if (via) for (const r of tutti.filter((y) => y.anonima)) { try { await raccolta(c, 'PUT', `rilievi/${r.data.replace(/-/g, '')}T120000_${crypto.randomUUID()}.pvr`, await fileRilievi([r], c, via.chiave), via); await partiti([r]); } catch (e) { if (!e.canale) throw e; } }
    return n;
  }
  // subito: anche i rilievi scritti adesso. Uno scambio alla volta; una richiesta arrivata nel frattempo si fa subito dopo.
  function vai(subito = false) {
    if (!attivo() || tolto()) return Promise.resolve();
    if (corso) { ripeti = ripeti || subito; return corso; }
    const c = C; rete = navigator.onLine; if (!rete) { mostra(); return Promise.resolve(); }
    corso = giro(c, subito).then((n) => { segna({ quando: iso(), errore: '' }); return n; }, (e) => { rete = !e.rete; segna(e.tolto ? { tolto: c.t, errore: e.message } : { errore: e.rete ? '' : e.message }); })
      .then(async (n) => { corso = null; if (prossimo && inCasa()) await casa(); else mostra(); if (ripeti) { ripeti = false; return vai(true); } return n; });
    mostra(); return corso;
  }
  // indirizzo per gli avvisi, o vuoto per spegnerli: parte cifrato come un rilievo e resta nell'archivio delle chiavi dell'ufficio
  const avvisi = async (indirizzo) => { await raccolta(C, 'PUT', 'rilievi/' + nomeFile(), await fileRilievi([{ id: crypto.randomUUID(), tipo: 'avvisi', creato: iso(), autore: '', foto: [], telefono: telefono(), indirizzo }])); };
  const inCasa = () => !modo && !$('corpo').hidden && $('titolo').textContent === C.man.nome;
  // il pacchetto nuovo si usa tornando alla prima schermata, mai a metà di un lavoro
  function adotta() { if (prossimo && prossimo.id === C.id) { C = prossimo; document.title = C.man.nome; telaio?.remove(); telaio = V = null; } prossimo = null; }

  function stato() {
    const m = daMandare().length, d = diario(), q = quanti(m, 'rilievo', 'rilievi');
    if (tolto()) return { c: 'no', t: 'scollegato', s: `L'ufficio ha tolto questo collegamento.${m ? ` ${q} sul telefono: puoi ${m === 1 ? 'mandarlo' : 'mandarli'} come file.` : ''}` };
    if (corso) return { c: 'at', t: 'scambio in corso', s: m ? `${q} da mandare` : 'controllo se ci sono novità' };
    if (!navigator.onLine || !rete) return { c: 'at', t: 'senza rete', s: m ? `${q} sul telefono: ${m === 1 ? 'parte' : 'partono'} appena torna la rete.` : 'Quello che scrivi resta sul telefono e parte appena torna la rete.' };
    if (d.errore) return { c: 'at', t: 'riprovo da solo', s: d.errore };
    if (m) return { c: 'at', t: `${q} da mandare`, s: m === 1 ? 'Parte da solo fra poco.' : 'Partono da soli fra poco.' };
    return { c: 'ok', t: 'tutto aggiornato', s: d.quando ? `Ultimo scambio ${quando(d.quando)}` : '' };
  }
  const etichetta = (x) => el('div', { class: 'et' }, el('i', { class: x.c, text: x.t }));
  function riquadro() { const x = stato(); return el('button', { class: 'sync', id: 'sync', 'aria-label': `Sincronizzazione: ${x.t}`, onclick: () => schermo() }, etichetta(x), el('small', { text: x.s })); }
  function mostra() { if (!C) return; const v = $('sync'); if (v) v.replaceWith(riquadro()); if ($('titolo').textContent === 'Sincronizzazione' && !$('corpo').hidden) schermo(); }
  function schermo() {
    const x = stato(), d = diario(), o = R.filter((r) => r.stato === 'mandato' && (r.mandato || '').slice(0, 10) === oggi()), m = daMandare(), gr = R.filter((r) => r.pesante && r.stato === 'da_mandare').length;
    const conta = Object.entries(o.reduce((a, r) => ({ ...a, [r.tipo]: (a[r.tipo] || 0) + 1 }), {})).map(([t, n]) => `${nomi[t]}${n > 1 ? ' × ' + n : ''}`).join(', ');
    schermata('Sincronizzazione', C.man.impresa || C.man.nome, el('div', { class: 'box' }, etichetta(x), el('p', { text: x.s })),
      el('div', { class: 'box' }, el('b', { text: `Mandati oggi: ${o.length}` }), el('p', { text: conta || 'Niente, per ora.' })),
      d.arrivati?.length ? el('div', { class: 'box' }, el('b', { text: `Arrivati dall'ufficio ${quando(d.arrivatiIl)}` }), d.arrivati.slice(0, 12).map((t) => el('p', { text: t }))) : null,
      gr ? el('div', { class: 'box' }, el('b', { text: 'Troppo grande per partire da solo' }), el('p', { text: `${quanti(gr, 'rilievo va mandato', 'rilievi vanno mandati')} come file.` })) : null,
      tolto() ? null : bottone('Sincronizza ora', () => vai(true), 'v'), R.length ? bottone('I miei rilievi', elencoRilievi) : null, m.length ? bottone('Manda come file', manda) : null, AVV.riquadro(schermo));
  }
  navigator.serviceWorker?.addEventListener('message', (e) => { if (e.data === 'novita') vai(true); });      // avviso arrivato con l'app davanti: si aggiorna subito
  addEventListener('online', () => { rete = true; vai(true); }); addEventListener('offline', () => mostra());
  document.addEventListener('visibilitychange', () => vai(document.hidden));      // lasciando l'app parte anche l'ultimo rilievo
  setInterval(() => { if (document.hidden || !attivo()) return; const d = diario(); if (daMandare().some((r) => !r.pesante && Date.now() - Date.parse(r.creato) > ATTESA) || !d.quando || Date.now() - Date.parse(d.quando) > OGNI) vai(); }, 20000);
  return { attivo, tolto, vai, adotta, riquadro, schermo, raccolta, avvisi };
})();
