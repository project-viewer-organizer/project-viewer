// Legge i file IFC sul dispositivo, in un processo separato: la pagina resta fluida e nessun dato esce da qui.
// Riceve {op:'apri', file:[{nome, dati}]} oppure {op:'dati', i}; risponde con avanzamento, modello ed errori.
import * as W from './lib/web-ifc-api.js';
import { BufferGeometry, BufferAttribute, EdgesGeometry, Matrix4, Vector3 } from './lib/three.module.min.js';

const TIPI = { Beam: 'Trave', Wall: 'Parete', WallStandardCase: 'Parete', CurtainWall: 'Facciata continua', Column: 'Colonna', DuctSegment: 'Canale aria', DuctFitting: 'Raccordo canale', Door: 'Porta', Member: 'Asta', LightFixture: 'Apparecchio luce', UnitaryEquipment: 'Macchina', Window: 'Finestra', SolarDevice: 'Fotovoltaico', Slab: 'Solaio o platea', Roof: 'Copertura', PipeSegment: 'Tubazione', PipeFitting: 'Raccordo tubo', Valve: 'Valvola', Pump: 'Pompa', Fan: 'Ventilatore', Stair: 'Scala', StairFlight: 'Rampa di scala', Ramp: 'Rampa', RampFlight: 'Rampa', Tank: 'Serbatoio', Transformer: 'Trasformatore', FlowMovingDevice: 'Ventilatore o pompa', FlowSegment: 'Tubo o canale', FlowFitting: 'Raccordo', FlowTerminal: 'Terminale', CivilElement: 'Opera civile', BuildingElementProxy: 'Elemento generico', Railing: 'Parapetto o recinzione', ElectricGenerator: 'Generatore', GeographicElement: 'Terreno', Site: 'Terreno', TransportElement: 'Ascensore', Space: 'Locale', Footing: 'Fondazione', Pile: 'Palo di fondazione', AirTerminal: 'Bocchetta', FireSuppressionTerminal: 'Terminale antincendio', Sensor: 'Rivelatore', Covering: 'Finitura', Plate: 'Piastra', Alarm: 'Allarme', CableCarrierSegment: 'Passerella cavi', CableSegment: 'Cavo', ElectricDistributionBoard: 'Quadro elettrico', Outlet: 'Presa', SanitaryTerminal: 'Apparecchio sanitario', Furniture: 'Arredo', FurnishingElement: 'Arredo', ReinforcingBar: 'Armatura', Boiler: 'Caldaia', Chiller: 'Gruppo frigorifero', SpaceHeater: 'Radiatore' };
// gruppo di ogni elemento: prima il tipo, poi il nome (utile per gli impianti con tipi generici)
const GRUPPI = [['str', 'Beam Column Member Footing Pile Plate Slab ReinforcingBar ReinforcingMesh Tendon'], ['par', 'Wall WallStandardCase CurtainWall Door Window Stair StairFlight Ramp RampFlight Covering TransportElement'], ['cop', 'Roof SolarDevice'], ['ext', 'CivilElement GeographicElement Site Railing Road Bridge Railway Pavement Course Kerb EarthworksFill EarthworksCut EarthworksElement'], ['loc', 'Space'], ['arr', 'Furniture FurnishingElement SystemFurnitureElement'],
  ['anti', 'FireSuppressionTerminal Sensor Alarm'], ['ele', 'LightFixture Lamp Outlet SwitchingDevice ElectricDistributionBoard ElectricAppliance ElectricMotor ElectricFlowStorageDevice CableCarrierSegment CableCarrierFitting CableSegment CableFitting JunctionBox Transformer ElectricGenerator ProtectiveDevice CommunicationsAppliance'], ['idr', 'SanitaryTerminal WasteTerminal StackTerminal Interceptor'],
  ['cli', 'DuctSegment DuctFitting DuctSilencer AirTerminal AirTerminalBox AirToAirHeatRecovery Damper Fan Filter Coil CooledBeam CoolingTower Chiller Boiler Condenser Evaporator EvaporativeCooler SpaceHeater UnitaryEquipment HeatExchanger Humidifier Compressor']];
const IMP = /^(Flow|Distribution|Pipe|Duct|Cable|Valve|Pump|Tank|Unitary|Energy|Electric)/;
const PER_NOME = [['anti', /sprinkler|idrant|antincendio|estintor/i], ['gas', /azoto|idrogeno|bombol|\bgas\b|metano|aria compressa/i], ['ele', /elettric|cabina|quadro|\bcav[oi]\b/i], ['idr', /pluvial|acqua (fredda|calda|dei|dello|potabile)|sanitari|scaric|fogna|\bacs\b/i]];
const BASE = { anti: 0xc23b2e, gas: 0x8a62b8, ele: 0xd79a2b, idr: 0x2f7fd1, cli: 0x4fa37a, str: 0x5f86ad, par: 0xd9d4c9, cop: 0x6b8796, ext: 0xa9bd8b, loc: 0x3aa6a0, arr: 0xb58f63, alt: 0xb9b6ae };
const COL = { Door: 0x8a5a33, Window: 0x7fb2cf, SolarDevice: 0x1d2b4f, CivilElement: 0x8b8a86, Slab: 0xa9a59c, Stair: 0xb39a86, StairFlight: 0xb39a86, Railing: 0x5d6a60, CurtainWall: 0x7fb2cf };
const gruppoDi = (c, nome) => { for (const [g, t] of GRUPPI) if (t.split(' ').includes(c)) return g; for (const [g, r] of PER_NOME) if (r.test(nome) && (IMP.test(c) || c === 'BuildingElementProxy')) return g; return IMP.test(c) ? 'cli' : 'alt'; };

const api = new W.IfcAPI();
api.SetWasmPath(new URL('./lib/', import.meta.url).href, true);
const pronto = api.Init(undefined, true);
let aperti = [], elementi = [];
const val = (x) => x == null ? '' : typeof x === 'object' && 'value' in x ? x.value : x;
const righe = (m, tipo, eredi) => { const v = api.GetLineIDsWithType(m, tipo, eredi), o = []; for (let i = 0; i < v.size(); i++) o.push(v.get(i)); return o; };
const lista = (x) => Array.isArray(x) ? x : x ? [x] : [];

// nome del progetto scritto nell'IFC: progetto, poi edificio; i nomi segnaposto dei programmi BIM non contano
const VUOTI = /^(\$|default|project|progetto|my project|unnamed|undefined|building|edificio|nome (del )?progetto|project (name|number)|0+1?|senza nome)?$/i;
function nomeProgetto(m) {
  for (const t of [W.IFCPROJECT, W.IFCBUILDING]) for (const id of righe(m, t)) { const r = api.GetLine(m, id); for (const x of [r.LongName, r.Name]) { const s = String(val(x)).trim(); if (!VUOTI.test(s)) return s; } }
  return '';
}

async function apri(file) {
  await pronto;
  for (const a of aperti) api.CloseModel(a.m);
  aperti = []; elementi = []; let progetto = '';
  const pezzi = new Map(), spigoli = new Map(); let base = null, triangoli = 0, segmenti = 0, saltati = 0;
  const v3 = new Vector3(), mat = new Matrix4();
  for (const [nf, f] of file.entries()) {
    postMessage({ op: 'fase', testo: file.length > 1 ? `Leggo ${f.nome} (${nf + 1} di ${file.length})…` : 'Leggo il file…' });
    let m; try { m = api.OpenModel(new Uint8Array(f.dati), { COORDINATE_TO_ORIGIN: false }); } catch (e) { m = -1; }
    f.dati = null;
    if (m < 0) throw new Error(`Il file ${f.nome} non è un IFC leggibile.`);
    progetto ||= nomeProgetto(m);
    const mod = { m, nome: f.nome, insiemi: null }; aperti.push(mod);
    // piani: ogni elemento risale fino al piano che lo contiene
    const padre = new Map(), piani = new Map();
    for (const t of [W.IFCRELCONTAINEDINSPATIALSTRUCTURE, W.IFCRELAGGREGATES]) for (const id of righe(m, t)) { const r = api.GetLine(m, id), su = val(r.RelatingStructure || r.RelatingObject); for (const o of lista(r.RelatedElements || r.RelatedObjects)) if (!padre.has(val(o))) padre.set(val(o), su); }
    for (const id of righe(m, W.IFCBUILDINGSTOREY)) { const p = api.GetLine(m, id); piani.set(id, String(val(p.Name) || val(p.LongName) || 'Piano')); }
    const pianoDi = (id) => { for (let n = 0; id && n < 20; n++) { if (piani.has(id)) return piani.get(id); id = padre.get(id); } return ''; };
    const totale = righe(m, W.IFCELEMENT, true).length || 1; let fatti = 0, ultimo = 0;
    const cacheSp = new Map();
    const aggiungi = (mesh) => {
      const id = mesh.expressID, l = api.GetLine(m, id), c = api.GetNameFromTypeCode(l.type).replace(/^Ifc/i, '');
      if (c === 'OpeningElement' || c === 'VirtualElement') return;
      const nome = [val(l.Name), val(l.LongName)].filter(Boolean).join(' '), g = gruppoDi(c, nome), i = elementi.length;
      const e = { m: aperti.length - 1, id, n: nome || TIPI[c] || c, c: TIPI[c] || c, cl: c, g, p: pianoDi(id), file: file.length > 1 ? f.nome : '', b: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9] }; elementi.push(e);
      const G = mesh.geometries;
      for (let q = 0; q < G.size(); q++) {
        const x = G.get(q), geo = api.GetGeometry(m, x.geometryExpressID), v = api.GetVertexArray(geo.GetVertexData(), geo.GetVertexDataSize()), ix = api.GetIndexArray(geo.GetIndexData(), geo.GetIndexDataSize());
        if (!ix.length) { geo.delete(); continue; }
        mat.fromArray(x.flatTransformation);
        // coordinate lontane dall'origine (modelli georeferenziati): si toglie una base comune prima di passare a 32 bit
        if (!base) { v3.set(v[0], v[1], v[2]).applyMatrix4(mat); base = [Math.abs(v3.x) > 5000 ? Math.round(v3.x) : 0, Math.abs(v3.y) > 5000 ? Math.round(v3.y) : 0, Math.abs(v3.z) > 5000 ? Math.round(v3.z) : 0]; }
        const a = mat.elements; a[12] -= base[0]; a[13] -= base[1]; a[14] -= base[2];
        const n = v.length / 6, loc = new Float32Array(n * 3), pos = new Float32Array(ix.length * 3), nor = new Float32Array(ix.length * 3);
        for (let k = 0; k < n; k++) { loc[k * 3] = v[k * 6]; loc[k * 3 + 1] = v[k * 6 + 1]; loc[k * 3 + 2] = v[k * 6 + 2]; }
        for (let k = 0; k < ix.length; k++) {
          const s = ix[k] * 6, X = v[s], Y = v[s + 1], Z = v[s + 2], NX = v[s + 3], NY = v[s + 4], NZ = v[s + 5], d = k * 3;
          for (let r = 0; r < 3; r++) { const t = a[r] * X + a[4 + r] * Y + a[8 + r] * Z + a[12 + r]; pos[d + r] = t; nor[d + r] = a[r] * NX + a[4 + r] * NY + a[8 + r] * NZ; if (t < e.b[r]) e.b[r] = t; if (t > e.b[r + 3]) e.b[r + 3] = t; }
        }
        triangoli += ix.length / 3;
        const k = COL[c] ?? BASE[g], op = c === 'Space' ? .28 : c === 'Window' || c === 'CurtainWall' ? .45 : Math.max(.12, x.color.w), kf = (Math.round(x.color.x * 255) << 16) | (Math.round(x.color.y * 255) << 8) | Math.round(x.color.z * 255);
        const ch = [g, k, kf, op.toFixed(2)].join('|'); if (!pezzi.has(ch)) pezzi.set(ch, { g, k, kf, a: op, pos: [], nor: [], el: [], fine: [], tot: 0 });
        const z = pezzi.get(ch); z.pos.push(pos); z.nor.push(nor); z.tot += ix.length / 3; z.el.push(i); z.fine.push(z.tot);
        // spigoli: si calcolano una volta per forma ripetuta; oltre un milione e mezzo di segmenti si rinuncia, per la memoria
        if (g !== 'loc' && segmenti < 1.5e6) {
          let sp = cacheSp.get(x.geometryExpressID);
          if (!sp) { const bg = new BufferGeometry(); bg.setAttribute('position', new BufferAttribute(loc, 3)); bg.setIndex(new BufferAttribute(new Uint32Array(ix), 1)); sp = new EdgesGeometry(bg, 25).attributes.position.array; cacheSp.set(x.geometryExpressID, sp); }
          const o = new Float32Array(sp.length); for (let j = 0; j < sp.length; j += 3) for (let r = 0; r < 3; r++) o[j + r] = a[r] * sp[j] + a[4 + r] * sp[j + 1] + a[8 + r] * sp[j + 2] + a[12 + r];
          segmenti += sp.length / 6; if (!spigoli.has(g)) spigoli.set(g, { g, k: BASE[g], parti: [] }); spigoli.get(g).parti.push(o);
        }
        geo.delete();
      }
      if (e.b[0] > e.b[3]) { elementi.pop(); return; }
      if (++fatti && performance.now() - ultimo > 150) { ultimo = performance.now(); postMessage({ op: 'fase', testo: `Disegno gli elementi: ${Math.min(99, Math.round(fatti / totale * 100))}%`, quota: Math.min(1, fatti / totale) }); }
    };
    const sicuro = (x) => { try { aggiungi(x); } catch (e) { saltati++; console.warn('elemento saltato', x.expressID, e); } };
    api.StreamAllMeshes(m, sicuro);
    try { api.StreamAllMeshesWithTypes(m, [W.IFCSPACE], sicuro); } catch (e) { console.warn('locali non letti', e); }
  }
  if (!elementi.length) throw new Error('Il file si legge, ma non contiene forme 3D da mostrare.');
  const unisci = (L) => { const o = new Float32Array(L.reduce((s, x) => s + x.length, 0)); let i = 0; for (const x of L) { o.set(x, i); i += x.length; } return o; };
  const P = [], S = [], passa = [];
  for (const z of pezzi.values()) { const pos = unisci(z.pos); z.pos = null; const nor = unisci(z.nor); z.nor = null; const el = Uint32Array.from(z.el), fine = Uint32Array.from(z.fine); P.push({ g: z.g, k: z.k, kf: z.kf, a: z.a, pos, nor, el, fine }); passa.push(pos.buffer, nor.buffer, el.buffer, fine.buffer); }
  for (const s of spigoli.values()) { const pos = unisci(s.parti); s.parti = null; S.push({ g: s.g, k: s.k, pos }); passa.push(pos.buffer); }
  postMessage({ op: 'modello', pezzi: P, spigoli: S, elementi: elementi.map(({ n, c, cl, g, p, b, file }) => ({ n, c, cl, g, p, b, file })), triangoli, saltati, base, progetto }, passa);
}

// dati dell'elemento toccato: proprietà, quantità, tipo e materiale, letti solo quando servono
const U = { W_m2K: 'W/m²K', m3h: 'm³/h', m2: 'm²', m3: 'm³', W: 'W', kW: 'kW', kVA: 'kVA', kg: 'kg', m: 'm', mm: 'mm', kA: 'kA', lm: 'lm', h: 'h', C: '°C' };
const NOMI = { IsExternal: 'Esterno', LoadBearing: 'Portante', FireRating: 'Resistenza al fuoco', AcousticRating: 'Classe acustica', ThermalTransmittance: 'Trasmittanza', Reference: 'Riferimento', Status: 'Stato', Combustible: 'Combustibile', Length: 'Lunghezza', Width: 'Larghezza', Height: 'Altezza', Depth: 'Profondità', NetArea: 'Area netta', GrossArea: 'Area lorda', NetVolume: 'Volume netto', GrossVolume: 'Volume lordo', NetSideArea: 'Area laterale netta', GrossSideArea: 'Area laterale lorda', NetFloorArea: 'Superficie netta', GrossFloorArea: 'Superficie lorda', Perimeter: 'Perimetro' };
const bello = (v) => typeof v === 'boolean' ? (v ? 'sì' : 'no') : v === 'T' ? 'sì' : v === 'F' ? 'no' : typeof v === 'number' ? String(+v.toFixed(3)).replace('.', ',') : String(v);
function indice(a) {
  if (a.insiemi) return a; a.insiemi = new Map(); a.tipo = new Map(); a.mater = new Map();
  const metti = (mp, k, v) => mp.has(k) ? mp.get(k).push(v) : mp.set(k, [v]);
  for (const id of righe(a.m, W.IFCRELDEFINESBYPROPERTIES)) { const r = api.GetLine(a.m, id); for (const o of lista(r.RelatedObjects)) for (const p of lista(r.RelatingPropertyDefinition)) metti(a.insiemi, val(o), val(p)); }
  for (const id of righe(a.m, W.IFCRELDEFINESBYTYPE)) { const r = api.GetLine(a.m, id); for (const o of lista(r.RelatedObjects)) a.tipo.set(val(o), val(r.RelatingType)); }
  for (const id of righe(a.m, W.IFCRELASSOCIATESMATERIAL)) { const r = api.GetLine(a.m, id); for (const o of lista(r.RelatedObjects)) a.mater.set(val(o), val(r.RelatingMaterial)); }
  return a;
}
function materiale(m, id, liv = 0) {
  if (!id || liv > 4) return []; const r = api.GetLine(m, id);
  if (r.ForLayerSet) return materiale(m, val(r.ForLayerSet), liv + 1); if (r.ForProfileSet) return materiale(m, val(r.ForProfileSet), liv + 1);
  const parti = r.MaterialLayers || r.MaterialProfiles || r.MaterialConstituents || r.Materials; if (parti) return lista(parti).flatMap((x) => materiale(m, val(x), liv + 1));
  if (r.Material) return materiale(m, val(r.Material), liv + 1); return r.Name ? [String(val(r.Name))] : [];
}
function dati(i) {
  const e = elementi[i], a = indice(aperti[e.m]), d = new Map();
  const leggi = (id) => { const s = api.GetLine(a.m, id); for (const h of lista(s.HasProperties || s.Quantities)) { const p = api.GetLine(a.m, val(h)); let k = String(val(p.Name)), v = p.NominalValue ?? p.LengthValue ?? p.AreaValue ?? p.VolumeValue ?? p.WeightValue ?? p.CountValue ?? p.TimeValue; if (p.EnumerationValues) v = lista(p.EnumerationValues).map(val).join(', '); v = val(v); if (v === '' || v == null) continue; let u = p.AreaValue ? ' m²' : p.VolumeValue ? ' m³' : ''; for (const s in U) if (k.endsWith('_' + s)) { k = k.slice(0, -s.length - 1); u = ' ' + U[s]; break; } k = NOMI[k] || k.replace(/_/g, ' '); if (!d.has(k)) d.set(k, bello(v) + u); } };
  for (const id of a.insiemi.get(e.id) || []) leggi(id);
  const t = a.tipo.get(e.id); if (t) { const T = api.GetLine(a.m, t); if (val(T.Name)) d.set('Tipo', String(val(T.Name))); for (const h of lista(T.HasPropertySets)) leggi(val(h)); }
  const mt = [...new Set(materiale(a.m, a.mater.get(e.id) || a.mater.get(t)))]; if (mt.length) d.set('Materiale', mt.join(', '));
  return [...d];
}
let coda = Promise.resolve();
onmessage = ({ data: q }) => { coda = coda.then(async () => {
  try { if (q.op === 'apri') await apri(q.file); else { let r = []; try { r = dati(q.i); } catch (e) { console.warn(e); } postMessage({ op: 'dati', i: q.i, d: r }); } }
  catch (e) { console.error(e); postMessage({ op: 'errore', testo: e.message, memoria: /memory|alloc/i.test(String(e.message)) }); }
}); };
