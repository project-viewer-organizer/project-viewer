// Elenco «Aperti di recente»: i modelli aperti si ritrovano al prossimo avvio. Telefoni e tablet non lasciano riaprire da soli
// un file già scelto, quindi se ne tiene una copia compressa nella memoria del programma, su questo dispositivo e basta.
// Il deposito è sostituibile: chi può riaprire il file dal suo percorso (Windows) passa { elenco, metti, prendi, togli } suoi.
const MASSIMO = 10, SPAZIO = 400e6;      // numero di modelli e byte compressi: oltre, escono i più vecchi

const chiedi = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const fatto = (t) => new Promise((ok, no) => { t.oncomplete = () => ok(); t.onerror = t.onabort = () => no(t.error || new Error('spazio')); });
const passa = (b, T) => new Response(b.stream().pipeThrough(T));
let base = null;
const apriBase = () => base ||= new Promise((ok, no) => {
  const r = indexedDB.open('visore3d', 1); r.onupgradeneeded = () => { r.result.createObjectStore('voci', { keyPath: 'nome' }); r.result.createObjectStore('dati'); };
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
}).catch((e) => { base = null; throw e; });

const copie = {
  async elenco() { const d = await apriBase(); return (await chiedi(d.transaction('voci').objectStore('voci').getAll())).sort((a, b) => b.quando - a.quando); },
  async metti(file, titolo) {
    const d = await apriBase(), zip = typeof CompressionStream === 'function', dati = await (zip ? passa(file, new CompressionStream('gzip')) : file).arrayBuffer();
    const voce = { nome: file.name, titolo, quando: Date.now(), byte: file.size, peso: dati.byteLength, zip };
    if (voce.peso > SPAZIO) throw new Error('spazio');
    const via = []; let tot = voce.peso, n = 1; for (const v of await this.elenco()) if (v.nome !== voce.nome) { if (++n > MASSIMO || (tot += v.peso) > SPAZIO) { via.push(v.nome); tot -= tot > SPAZIO ? v.peso : 0; } }
    const t = d.transaction(['voci', 'dati'], 'readwrite'); for (const k of via) { t.objectStore('voci').delete(k); t.objectStore('dati').delete(k); }
    t.objectStore('voci').put(voce); t.objectStore('dati').put(dati, voce.nome); await fatto(t);
    navigator.storage?.persist?.().catch(() => 0);      // chiede al sistema di non svuotare la memoria del programma
  },
  async prendi(v) {
    const d = await apriBase(), b = await chiedi(d.transaction('dati').objectStore('dati').get(v.nome)); if (!b) throw new Error('assente');
    return new File([v.zip ? await passa(new Blob([b]), new DecompressionStream('gzip')).blob() : b], v.nome);
  },
  async togli(nome) { const d = await apriBase(), t = d.transaction(['voci', 'dati'], 'readwrite'); t.objectStore('voci').delete(nome); t.objectStore('dati').delete(nome); await fatto(t); },
};

const stile = `#recenti{width:min(560px,100%);margin-top:18px;text-align:left}#recenti h3{margin:0 0 6px;font-size:16px}
#recenti ul{list-style:none;margin:0;padding:0;background:#fff;border-radius:14px}#recenti li{display:flex;align-items:center}#recenti li+li{border-top:1px solid #dfe6f0}
#recenti .apre{flex:1;min-height:56px;padding:8px 4px 8px 16px;border:0;background:none;text-align:left;border-radius:14px}
#recenti b,#recenti small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#recenti b{font-weight:600}#recenti small{color:#4b5b74;font-size:13px}
#recenti .togli{flex:none;width:48px;height:48px;border:0;background:none;font-size:16px;color:#4b5b74}#recenti button:hover{background:#eef3fa}
#recenti p{margin:6px 0 0;font-size:13px;color:#4b5b74;max-width:none}`;

// dove: elemento che ospita l'elenco; apri(file): apre il modello; nota: frase sotto l'elenco
export function recenti({ dove, apri, avviso, deposito = copie, nota = 'Sono copie conservate su questo dispositivo. Se il file originale cambia, aprilo di nuovo.' }) {
  const s = document.createElement('style'); s.textContent = stile; document.head.append(s);
  const R = document.createElement('section'); R.id = 'recenti'; R.hidden = true; dove.append(R);
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const quando = (q) => { const d = new Date(q), g = (x) => new Date(x).toDateString(), ora = d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }); return g(q) === g(Date.now()) ? `oggi, ${ora}` : g(q) === g(Date.now() - 864e5) ? `ieri, ${ora}` : d.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' }); };
  const peso = (b) => b < 1e6 ? `${Math.max(1, Math.round(b / 1e3))} kB` : `${(b / 1e6).toLocaleString('it-IT', { maximumFractionDigits: 1 })} MB`;
  let quanti = 0;
  async function mostra() {
    let L = []; try { L = await deposito.elenco(); } catch (e) { console.warn('recenti non disponibili', e); }
    quanti = L.length; R.hidden = !quanti; if (!quanti) { R.replaceChildren(); return 0; }
    const ul = el('ul'); for (const v of L) {
      const li = el('li'), a = el('button', 'apre'), x = el('button', 'togli', '✕'); a.append(el('b', '', v.titolo || v.nome), el('small', '', `${v.titolo ? v.nome + ', ' : ''}${peso(v.byte)}, ${quando(v.quando)}`)); x.setAttribute('aria-label', `Togli ${v.nome} dai recenti`);
      a.onclick = async () => { let f; try { f = await deposito.prendi(v); } catch (e) { console.warn(e); avviso(`${v.nome} non c'è più. Aprilo di nuovo dal file.`); await deposito.togli(v.nome).catch(() => 0); return mostra(); } apri(f); };
      x.onclick = async () => { await deposito.togli(v.nome).catch(() => 0); mostra(); };
      li.append(a, x); ul.append(li);
    }
    R.replaceChildren(el('h3', '', 'Aperti di recente'), ul, el('p', '', nota)); return quanti;
  }
  return { mostra, get quanti() { return quanti; }, async ricorda(file, titolo) { try { await deposito.metti(file, titolo); } catch (e) { console.warn('non ricordato', e); } return mostra(); } };
}
