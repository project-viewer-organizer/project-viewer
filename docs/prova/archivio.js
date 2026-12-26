// PROJECT VIEWER - archivio dei progetti sull'apparecchio (IndexedDB) - versione 1.0 (26/12/2026)
// Uno ZIP si conserva intero (un solo Blob, letto a pezzi come alla prima apertura); una cartella o più file si
// conservano file per file. Niente esce dal dispositivo e non serve la rete.
'use strict';
const ARCHIVIO = (() => {
  const NOME = 'project-viewer', VERSIONE_DB = 1;
  let aperto = null;
  const richiesta = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  function db() {
    if (aperto) return aperto;
    aperto = new Promise((ok, no) => {
      if (!window.indexedDB) { no(new Error('Questo browser non può conservare i progetti sul dispositivo.')); return; }
      const r = indexedDB.open(NOME, VERSIONE_DB);
      r.onupgradeneeded = () => { r.result.createObjectStore('progetti', { keyPath: 'id' }); r.result.createObjectStore('dati', { keyPath: ['id', 'rel'] }); };
      r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); aperto = null; }; ok(r.result); };
      r.onerror = () => no(r.error);
    });
    aperto.catch(() => { aperto = null; });
    return aperto;
  }
  // esegue fn sugli archivi e aspetta che la scrittura sia davvero conclusa sul disco
  async function transazione(modo, fn) {
    const d = await db(), t = d.transaction(['progetti', 'dati'], modo);
    const fine = new Promise((ok, no) => { t.oncomplete = ok; t.onabort = () => no(t.error || new Error('Scrittura interrotta.')); t.onerror = () => no(t.error); });
    fine.catch(() => { /* segnalato da await fine */ });
    const r = await fn(t.objectStore('progetti'), t.objectStore('dati'));
    await fine; return r;
  }
  const tuttiDi = (id) => IDBKeyRange.bound([id, ''], [id, '\uffff']);

  async function elenco() {
    const l = await transazione('readonly', (p) => richiesta(p.getAll()));
    return l.sort((a, b) => b.usato - a.usato);
  }
  async function spazio() {
    try { const s = await navigator.storage.estimate(); return { usato: s.usage || 0, libero: Math.max(0, (s.quota || 0) - (s.usage || 0)) }; } catch (e) { return null; }
  }
  async function proteggi() {          // chiede al sistema di non cancellare i dati da solo quando lo spazio scarseggia
    try { return (await navigator.storage.persisted()) || (await navigator.storage.persist()); } catch (e) { return false; }
  }
  // salva la FONTE aperta adesso; con un id esistente ne prende il posto
  async function salva(fonte, id) {
    const zip = fonte.tipo === 'zip';
    const file = zip ? [['', fonte.file]] : [...fonte.voci].map(([rel, v]) => [rel, v.blob]);
    const byte = file.reduce((s, [, b]) => s + b.size, 0), s = await spazio();
    if (s && s.libero && byte > s.libero) throw new Error(`Spazio insufficiente sul dispositivo: servono ${kB(byte)}, liberi ${kB(s.libero)}.`);
    const voce = { id: id || crypto.randomUUID(), nome: fonte.nome, tipo: fonte.tipo, dove: fonte.dove, byte, nFile: fonte.voci.size, aggiunto: Date.now(), usato: Date.now(), miniatura: null };
    try {
      await transazione('readwrite', (p, d) => {
        if (id) d.delete(tuttiDi(id));
        for (const [rel, b] of file) d.put({ id: voce.id, rel, nome: b.name || '', mtime: b.lastModified || 0, blob: b });
        p.put(voce);
      });
    } catch (e) {
      if (e && e.name === 'QuotaExceededError') throw new Error('Spazio insufficiente sul dispositivo: togli un progetto che non serve più e riprova.');
      throw e;
    }
    proteggi();
    return voce;
  }
  async function modifica(id, campi) {
    await transazione('readwrite', async (p) => { const v = await richiesta(p.get(id)); if (v) p.put({ ...v, ...campi }); });
  }
  // ricarica il progetto nella FONTE, come se i file fossero stati scelti di nuovo
  async function apri(id) {
    const righe = await transazione('readonly', (p, d) => richiesta(d.getAll(tuttiDi(id))));
    const voce = (await elenco()).find((x) => x.id === id);
    if (!voce || !righe.length) throw new Error('Il progetto non è più sul dispositivo.');
    const comeFile = (r, nome) => new File([r.blob], nome, { lastModified: r.mtime, type: r.blob.type });
    if (voce.tipo === 'zip') await apriZip(comeFile(righe[0], righe[0].nome));
    else {
      apriElenco(righe.map((r) => comeFile(r, r.rel.slice(r.rel.lastIndexOf('/') + 1))), voce.nome);
      FONTE.voci = new Map(righe.map((r) => [r.rel, { blob: r.blob, size: r.blob.size, mtime: r.mtime / 1000 }]));
      FONTE.dove = voce.dove;
    }
    await modifica(id, { usato: Date.now() });
    return voce;
  }
  async function togli(id) { await transazione('readwrite', (p, d) => { p.delete(id); d.delete(tuttiDi(id)); }); }
  return { elenco, salva, apri, togli, modifica, spazio };
})();
