/* ====================================================================================
   MODELLO GRAMPS
   La fonte di verita' e' il documento XML di Gramps (G.doc). Ogni modifica tocca solo i
   nodi necessari: tutto cio' che l'app non conosce (fonti, citazioni, media, tag, ...)
   viene riscritto identico. G.toDB() ne ricava la vista semplificata usata dalle pagine.

   API principale (usabile anche dalla console del browser):
     await G.apri(arrayBuffer, nomeFile)   legge .gramps / .gpkg / XML
     G.tx('descrizione', () => {...})      modifica atomica, annullabile
     await G.esporta()                     { blob, nome }
   ==================================================================================== */
const G = (function () {
'use strict';

// Ordine dei figli previsto dal DTD di Gramps: i nodi nuovi vanno inseriti al posto giusto.
const ORDINE = {
  person: ['gender','name','eventref','lds_ord','objref','address','attribute','url','childof','parentin','personref','noteref','citationref','tagref'],
  family: ['rel','father','mother','eventref','lds_ord','objref','childref','attribute','noteref','citationref','tagref'],
  event: ['type','daterange','datespan','dateval','datestr','place','cause','description','attribute','noteref','citationref','objref','tagref'],
  name: ['first','call','surname','suffix','title','nick','familynick','group','daterange','datespan','dateval','datestr','noteref','citationref'],
  database: ['header','name-formats','tags','events','people','families','citations','sources','places','objects','repositories','notes','bookmarks','namemaps']
};
// sezione, elemento, prefisso ID
const TIPI = { person: ['people','I'], family: ['families','F'], event: ['events','E'], placeobj: ['places','P'], note: ['notes','N'], object: ['objects','O'] };

const S = { doc: null, ns: null, nomeFile: 'albero.gramps', formato: 'gramps', tar: null,
            undo: [], redo: [], modifiche: 0, ascoltatori: [], idx: null };

// ---------------------------------------------------------------- DOM di base
const figli = (el, tag) => [...el.children].filter(c => !tag || c.localName === tag);
const figlio = (el, tag) => figli(el, tag)[0] || null;
const testo = (el, tag) => { const c = el && figlio(el, tag); return c ? c.textContent : ''; };
function crea(tag, attr, txt) {
  const e = S.doc.createElementNS(S.ns, tag);
  for (const k in (attr || {})) if (attr[k] != null && attr[k] !== '') e.setAttribute(k, attr[k]);
  if (txt != null) e.textContent = txt;
  return e;
}
/** inserisce `nuovo` in `el` rispettando l'ordine del DTD */
function inserisci(el, nuovo) {
  const ord = ORDINE[el.localName];
  let prima = null;
  if (ord) {
    const i = ord.indexOf(nuovo.localName);
    prima = figli(el).find(c => ord.indexOf(c.localName) > i) || null;
  }
  el.insertBefore(nuovo, prima);
  return nuovo;
}
/** crea / aggiorna / rimuove un figlio con solo testo */
function campo(el, tag, val) {
  let c = figlio(el, tag);
  if (val == null || val === '') { if (c && !c.attributes.length) c.remove(); else if (c) c.textContent = ''; return; }
  if (!c) c = inserisci(el, crea(tag));
  if (c.textContent !== val) c.textContent = val;
}
const adesso = () => String(Math.floor(Date.now() / 1000));
function tocca(el) { el.setAttribute('change', adesso()); }
function nuovoHandle() {
  const b = new Uint8Array(13); crypto.getRandomValues(b);
  return '_' + Date.now().toString(16) + [...b].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 16);
}
function sezione(nome) {
  const root = S.doc.documentElement;
  return figlio(root, nome) || inserisci(root, crea(nome));
}
function nuovoOggetto(tag, attr) {
  const [sez, pre] = TIPI[tag];
  let max = -1;
  for (const e of figli(sezione(sez), tag)) { const m = /(\d+)/.exec(e.getAttribute('id') || ''); if (m) max = Math.max(max, +m[1]); }
  const el = crea(tag, Object.assign({ handle: nuovoHandle(), change: adesso(), id: pre + String(max + 1).padStart(4, '0') }, attr));
  sezione(sez).appendChild(el);
  indicizza();
  return el;
}

// ---------------------------------------------------------------- indici
function indicizza() {
  const idx = { h: new Map(), person: new Map(), family: new Map(), event: new Map(), placeobj: new Map(), note: new Map(), object: new Map() };
  for (const [tag, [sez]] of Object.entries(TIPI)) {
    const s = figlio(S.doc.documentElement, sez);
    if (s) for (const e of figli(s, tag)) { idx.h.set(e.getAttribute('handle'), e); idx[tag].set(e.getAttribute('id') || e.getAttribute('handle'), e); }
  }
  S.idx = idx;
}
const idDi = el => el.getAttribute('id') || el.getAttribute('handle');
const daH = h => S.idx.h.get(h) || null;
function obj(tag, id) { const e = S.idx[tag].get(id); if (!e) throw new Error('Oggetto non trovato: ' + id); return e; }
const persona = id => obj('person', id);
const famiglia = id => obj('family', id);
const linkDi = (el, tag) => figli(el, tag).map(c => daH(c.getAttribute('hlink'))).filter(Boolean);
const linkUno = (el, tag) => linkDi(el, tag)[0] || null;

// ---------------------------------------------------------------- lettura / scrittura file
async function gunzip(buf) {
  if (!('DecompressionStream' in window)) throw new Error('Browser troppo vecchio: aggiorna Chrome, Edge, Firefox o Safari.');
  return new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
async function gzip(bytes) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
}
// Il .gpkg e' un tar.gz: data.gramps + media. Si conservano tutti i blocchi originali.
function leggiTar(u8) {
  const voci = []; let o = 0; const dec = new TextDecoder();
  while (o + 512 <= u8.length && u8[o]) {
    const nome = dec.decode(u8.subarray(o, o + 100)).replace(/\0.*$/, '');
    const dim = parseInt(dec.decode(u8.subarray(o + 124, o + 136)).replace(/[\0 ]/g, '') || '0', 8);
    const fine = o + 512 + Math.ceil(dim / 512) * 512;
    voci.push({ nome, intest: u8.slice(o, o + 512), corpo: u8.slice(o + 512, o + 512 + dim) });
    o = fine;
  }
  return voci;
}
function scriviTar(voci) {
  const parti = [];
  for (const v of voci) {
    const h = v.intest.slice(), enc = new TextEncoder();
    h.set(enc.encode(v.corpo.length.toString(8).padStart(11, '0') + '\0'), 124);
    h.fill(32, 148, 156);
    const somma = h.reduce((a, b) => a + b, 0);
    h.set(enc.encode(somma.toString(8).padStart(6, '0') + '\0 '), 148);
    parti.push(h, v.corpo, new Uint8Array((512 - v.corpo.length % 512) % 512));
  }
  parti.push(new Uint8Array(1024));
  const tot = new Uint8Array(parti.reduce((a, p) => a + p.length, 0));
  let o = 0; for (const p of parti) { tot.set(p, o); o += p.length; }
  return tot;
}
function parse(xml) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('XML non valido.');
  if (doc.documentElement.localName !== 'database') throw new Error('Non sembra un file Gramps XML.');
  return doc;
}
function usaDoc(doc) { S.doc = doc; S.ns = doc.documentElement.namespaceURI; indicizza(); }

/** legge un file senza toccare il lavoro aperto */
async function leggi(buf) {
  let u8 = new Uint8Array(buf);
  if (u8[0] === 0x1f && u8[1] === 0x8b) u8 = await gunzip(u8);
  let tar = null, formato = 'gramps';
  if (String.fromCharCode(...u8.slice(257, 262)) === 'ustar') {
    tar = leggiTar(u8); formato = 'gpkg';
    const v = tar.find(v => v.nome.replace(/^\.\//, '') === 'data.gramps');
    if (!v) throw new Error('Nel pacchetto .gpkg manca data.gramps.');
    u8 = (v.corpo[0] === 0x1f && v.corpo[1] === 0x8b) ? await gunzip(v.corpo) : v.corpo;
  }
  return { doc: parse(new TextDecoder('utf-8').decode(u8)), tar, formato };
}
async function apri(buf, nome) {
  const { doc, tar, formato } = await leggi(buf);
  usaDoc(doc);
  Object.assign(S, { nomeFile: nome || 'albero.gramps', formato, tar, undo: [], redo: [], modifiche: 0 });
}

/** documento vuoto, per iniziare un albero da zero */
function nuovo() {
  const oggi = new Date().toISOString().slice(0, 10);
  usaDoc(parse('<?xml version="1.0" encoding="UTF-8"?>\n<database xmlns="http://gramps-project.org/xml/1.7.1/">\n<header><created date="' + oggi + '" version="5.2.2"/><researcher/></header>\n</database>'));
  Object.assign(S, { nomeFile: 'albero.gramps', formato: 'gramps', tar: null, undo: [], redo: [], modifiche: 0 });
}

function xml() {
  let s = new XMLSerializer().serializeToString(S.doc.documentElement);
  // a capo tra gli elementi inseriti dall'app (solo estetica)
  s = s.replace(/>(<(?!\/)(?!style)[a-z_-]+[ \/>])/g, '>\n$1').replace(/(<\/[a-z_-]+>)(<\/)/g, '$1\n$2');
  return '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE database PUBLIC "-//Gramps//DTD Gramps XML 1.7.1//EN"\n"http://gramps-project.org/xml/1.7.1/grampsxml.dtd">\n' + s + '\n';
}

function nomeExport() {
  const base = S.nomeFile.replace(/\.(gramps|gpkg|xml|gz)+$/i, '').replace(/_mod_\d{8}-\d{6}$/, '');
  const d = new Date(), p = n => String(n).padStart(2, '0');
  return `${base}_mod_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.${S.formato}`;
}
// ---------------------------------------------------------------- file del pacchetto
const percorso = s => String(s || '').replace(/\\/g, '/').replace(/^\.?\//, '');
function vocePacchetto(src) {
  if (!S.tar) return null;
  const q = percorso(src);
  return S.tar.find(v => percorso(v.nome) === q) || S.tar.find(v => q.endsWith('/' + percorso(v.nome)) && percorso(v.nome) !== 'data.gramps') || null;
}
function voceTar(nome, corpo) {
  const h = new Uint8Array(512), enc = new TextEncoder(), metti = (t, o) => h.set(enc.encode(t), o);
  metti(nome, 0); metti('0000644\0', 100); metti('0000000\0', 108); metti('0000000\0', 116);
  metti(Math.floor(Date.now() / 1000).toString(8).padStart(11, '0') + '\0', 136); metti('0', 156); metti('ustar\u000000', 257);
  return { nome, intest: h, corpo };
}
/** mette un file nel pacchetto (creandolo se serve) e ne restituisce il percorso */
function aggiungiVoce(nome, corpo) {
  if (!S.tar) { S.tar = [voceTar('data.gramps', new Uint8Array(0))]; }
  S.formato = 'gpkg';
  const pulito = nome.normalize('NFKD').replace(/[^A-Za-z0-9._-]+/g, '_').slice(-60) || 'file';
  const caso = [...crypto.getRandomValues(new Uint8Array(4))].map(x => x.toString(16).padStart(2, '0')).join('');
  const v = Object.assign(voceTar('media/' + caso + '_' + pulito, corpo), { agg: true });
  S.tar.push(v);
  return v.nome;
}
/** dopo un'unione: porta nel pacchetto i file degli altri database */
function accogliFile(tar) {
  for (const v of tar || []) {
    if (percorso(v.nome) === 'data.gramps' || !v.corpo.length || vocePacchetto(v.nome)) continue;
    if (!S.tar) S.tar = [voceTar('data.gramps', new Uint8Array(0))];
    S.formato = 'gpkg'; S.tar.push(Object.assign({}, v, { agg: true }));
  }
}
async function esporta() {
  let bytes = await gzip(new TextEncoder().encode(xml()));
  if (S.formato === 'gpkg') {
    // i file aggiunti qui e poi tolti (o annullati) non entrano nel pacchetto
    const usati = new Set([...S.idx.object.values()].map(o => figlio(o, 'file')).filter(Boolean).map(x => percorso(x.getAttribute('src'))));
    const voci = S.tar.filter(v => !v.agg || usati.has(percorso(v.nome))).map(v => v.nome.replace(/^\.\//, '') === 'data.gramps' ? Object.assign({}, v, { corpo: bytes }) : v);
    bytes = await gzip(scriviTar(voci));
  }
  return { blob: new Blob([bytes], { type: 'application/gzip' }), nome: nomeExport() };
}

// ---------------------------------------------------------------- transazioni
function avvisa(label) { S.ascoltatori.forEach(f => f(label)); }
/** esegue `fn` come modifica unica; se fallisce ripristina tutto */
function tx(label, fn) {
  const prima = xml();
  let r;
  try { r = fn(); indicizza(); }
  catch (e) { usaDoc(parse(prima)); throw e; }
  S.undo.push({ label, xml: prima }); if (S.undo.length > 60) S.undo.shift();
  S.redo = []; S.modifiche++;
  avvisa(label);
  return r;
}
function muovi(da, a) {
  const s = da.pop(); if (!s) return null;
  a.push({ label: s.label, xml: xml() });
  usaDoc(parse(s.xml)); S.modifiche++;
  avvisa(s.label);
  return s.label;
}

// ---------------------------------------------------------------- date
const TIPO_MOD = { before: 'prima', after: 'dopo', about: 'circa', from: 'da', to: 'a' };
function pezzi(v) {
  const m = /^(\d{4}|\?{4})?(?:-(\d\d|\?\?))?(?:-(\d\d|\?\?))?/.exec(v || '') || [];
  const n = x => (x && /^\d+$/.test(x) && +x) || null;
  return { y: n(m[1]), m: n(m[2]), d: n(m[3]) };
}
function iso(p) {
  if (!p.y && !p.m && !p.d) return '';
  const y = p.y ? String(p.y).padStart(4, '0') : '????';
  if (!p.m && !p.d) return y;
  return y + '-' + (p.m ? String(p.m).padStart(2, '0') : '??') + (p.d ? '-' + String(p.d).padStart(2, '0') : '');
}
/** { mod:'esatta|circa|prima|dopo|da|a|tra|dal|testo', qual:'', y,m,d, y2,m2,d2, testo } */
function leggiData(ev) {
  const v = figlio(ev, 'dateval'), r = figlio(ev, 'daterange'), s = figlio(ev, 'datespan'), t = figlio(ev, 'datestr');
  const q = el => (el && el.getAttribute('quality')) || '';
  if (v) return Object.assign({ mod: TIPO_MOD[v.getAttribute('type')] || 'esatta', qual: q(v) }, pezzi(v.getAttribute('val')));
  const due = r || s;
  if (due) {
    const a = pezzi(due.getAttribute('start')), b = pezzi(due.getAttribute('stop'));
    return { mod: r ? 'tra' : 'dal', qual: q(due), y: a.y, m: a.m, d: a.d, y2: b.y, m2: b.m, d2: b.d };
  }
  if (t) return { mod: 'testo', testo: t.getAttribute('val') || '', qual: '' };
  return { mod: 'esatta', qual: '', y: null, m: null, d: null };
}
function scriviData(ev, d) {
  const prima = leggiData(ev);
  const chiave = x => JSON.stringify([x.mod, x.qual || '', x.y || 0, x.m || 0, x.d || 0, x.y2 || 0, x.m2 || 0, x.d2 || 0, x.testo || '']);
  if (chiave(prima) === chiave(d)) return;            // invariata: si conserva il nodo originale
  ['dateval','daterange','datespan','datestr'].forEach(t => figli(ev, t).forEach(e => e.remove()));
  if (d.mod === 'testo') { if (d.testo) inserisci(ev, crea('datestr', { val: d.testo })); return; }
  const a = iso(d); if (!a) return;
  if (d.mod === 'tra' || d.mod === 'dal') {
    const b = iso({ y: d.y2, m: d.m2, d: d.d2 });
    if (!b) throw new Error('Per un intervallo servono due date.');
    inserisci(ev, crea(d.mod === 'tra' ? 'daterange' : 'datespan', { start: a, stop: b, quality: d.qual }));
  } else {
    const tipo = Object.keys(TIPO_MOD).find(k => TIPO_MOD[k] === d.mod);
    inserisci(ev, crea('dateval', { val: a, type: tipo, quality: d.qual }));
  }
}

// ---------------------------------------------------------------- vista semplificata
const EV_IT = { Birth:'Nascita', Death:'Morte', Marriage:'Matrimonio', Divorce:'Divorzio', Separation:'Separazione', Engagement:'Fidanzamento', Emigration:'Emigrazione', Immigration:'Immigrazione', Residence:'Residenza', Burial:'Sepoltura', Baptism:'Battesimo', Christening:'Battesimo (christening)', Occupation:'Occupazione', Education:'Istruzione', Graduation:'Laurea/diploma', 'Military Service':'Servizio militare', Census:'Censimento', Retirement:'Pensionamento', Cremation:'Cremazione', Confirmation:'Cresima', 'First Communion':'Prima comunione', Adopted:'Adozione', Annulment:'Annullamento', 'Relationship Start':'Inizio relazione', 'Relationship End':'Fine relazione', 'Parental Link':'Legame genitoriale', Will:'Testamento', Property:'Proprietà', Religion:'Religione', Degree:'Titolo di studio', 'Cause Of Death':'Causa di morte', 'Medical Information':'Informazione medica', Naturalization:'Naturalizzazione', Probate:'Successione', Ordination:'Ordinazione' };
const nomeEvento = t => EV_IT[t] || t || 'Evento';

function nomePrimario(p) { const n = figli(p, 'name'); return n.find(x => x.getAttribute('alt') !== '1') || n[0] || null; }
function cognomi(n) { return figli(n, 'surname').map(s => [s.getAttribute('prefix'), s.textContent].filter(Boolean).join(' ')).filter(Boolean).join(' '); }

function evDB(ref) {
  const e = daH(ref.getAttribute('hlink')); if (!e) return null;
  const d = leggiData(e), tipo = testo(e, 'type'), pl = linkUno(e, 'place');
  const due = d.mod === 'tra' || d.mod === 'dal';
  return { id: idDi(e), tipo, tn: nomeEvento(tipo), ruolo: ref.getAttribute('role') || 'Primary', data: d,
    t: tipo === 'Birth' ? 12 : tipo === 'Death' ? 13 : tipo === 'Marriage' ? 1 : tipo === 'Engagement' ? 6 : 0,
    y: d.y || null, m: d.m || null, d: d.d || null, rng: due && d.y && d.y2 ? [d.y, d.y2] : null,
    p: pl ? idDi(pl) : null, desc: testo(e, 'description'), media: mediaDi(e) };
}
const mediaDi = el => linkDi(el, 'objref').map(o => { const f = figlio(o, 'file'); return { id: idDi(o), src: f ? f.getAttribute('src') || '' : '', mime: f ? f.getAttribute('mime') || '' : '', descr: f ? f.getAttribute('description') || f.getAttribute('src') || '' : '' }; });
const noteDi = el => linkDi(el, 'noteref').map(n => ({ id: idDi(n), tipo: n.getAttribute('type') || '', testo: testo(n, 'text') }));
// riferimenti che l'app mostra ma non modifica nelle maschere (restano nel file)
function altro(el) {
  const c = {}; const NOMI = { citationref: 'citazioni', address: 'indirizzi', tagref: 'etichette', personref: 'associazioni', lds_ord: 'ordinanze LDS' };
  for (const k of el.children) if (NOMI[k.localName]) c[NOMI[k.localName]] = (c[NOMI[k.localName]] || 0) + 1;
  return c;
}

function placeName(pl) {
  const n = figlio(pl, 'pname');
  return (n && n.getAttribute('value')) || testo(pl, 'ptitle') || idDi(pl);
}
function coord(s) { const x = parseFloat(String(s || '').replace(',', '.')); return isFinite(x) ? x : null; }

function toDB() {
  const people = {}, families = {}, places = {};
  for (const [id, el] of S.idx.placeobj) {
    const c = figlio(el, 'coord');
    places[id] = { id, name: placeName(el), lat: c ? coord(c.getAttribute('lat')) : null, lon: c ? coord(c.getAttribute('long')) : null };
  }
  for (const [id, el] of S.idx.person) {
    const n = nomePrimario(el), g = testo(el, 'gender');
    const ev = figli(el, 'eventref').map(evDB).filter(Boolean);
    const p = people[id] = { id, n: n ? testo(n, 'first') : '', s: n ? cognomi(n) : '', g,
      nick: n ? testo(n, 'nick') : '', suffisso: n ? testo(n, 'suffix') : '', titolo: n ? testo(n, 'title') : '', chiamato: n ? testo(n, 'call') : '',
      alt: figli(el, 'name').filter(x => x !== n).map(x => [testo(x, 'first'), cognomi(x)].filter(Boolean).join(' ')),
      ev, fc: linkDi(el, 'childof').map(idDi), fs: linkDi(el, 'parentin').map(idDi),
      attr: figli(el, 'attribute').map(a => ({ tipo: a.getAttribute('type'), val: a.getAttribute('value') })),
      url: figli(el, 'url').map(a => ({ href: a.getAttribute('href'), tipo: a.getAttribute('type') || '', descr: a.getAttribute('description') || '' })),
      note: noteDi(el), altro: altro(el), media: mediaDi(el) };
    p.b = ev.find(e => e.tipo === 'Birth' && e.ruolo === 'Primary') || null;
    p.d = ev.find(e => e.tipo === 'Death' && e.ruolo === 'Primary') || null;
    p.live = !p.d && (!p.b || !p.b.y || p.b.y >= new Date().getFullYear() - 105);
    p.vuota = !p.n && !p.s;
  }
  for (const [id, el] of S.idx.family) {
    const f = linkUno(el, 'father'), m = linkUno(el, 'mother'), rel = figlio(el, 'rel');
    families[id] = { id, f: f && idDi(f), m: m && idDi(m), ch: linkDi(el, 'childref').map(idDi),
      rel: rel ? rel.getAttribute('type') : 'Unknown',
      evd: figli(el, 'eventref').map(evDB).filter(Boolean), media: mediaDi(el), note: noteDi(el), altro: altro(el),
      figli: Object.fromEntries(figli(el, 'childref').filter(c => daH(c.getAttribute('hlink'))).map(c => [idDi(daH(c.getAttribute('hlink'))), { frel: c.getAttribute('frel') || 'Birth', mrel: c.getAttribute('mrel') || 'Birth' }])) };
  }
  const pe = figlio(S.doc.documentElement, 'people');
  const home = pe && daH(pe.getAttribute('home'));
  const root = home ? idDi(home) : Object.keys(people)[0];
  return { meta: { title: 'Albero genealogico', root }, people, families, places };
}

// ---------------------------------------------------------------- legami: funzioni interne
const H = el => el.getAttribute('handle');
function aggiungiLink(el, tag, dest, attr) {
  if (!figli(el, tag).some(c => c.getAttribute('hlink') === H(dest))) { inserisci(el, crea(tag, Object.assign({ hlink: H(dest) }, attr))); tocca(el); }
}
function togliLink(el, tag, dest) {
  figli(el, tag).filter(c => c.getAttribute('hlink') === H(dest)).forEach(c => { c.remove(); tocca(el); });
}
const genitori = fam => ({ father: linkUno(fam, 'father'), mother: linkUno(fam, 'mother') });
const bambini = fam => linkDi(fam, 'childref');
function creaFamiglia() {
  const f = nuovoOggetto('family');
  inserisci(f, crea('rel', { type: 'Unknown' }));
  return f;
}
function famFiglio(p, crealaSeManca) {
  let f = linkUno(p, 'childof');
  if (!f && crealaSeManca) { f = creaFamiglia(); mettiFiglio(f, p); }
  return f;
}
function mettiFiglio(fam, p) { aggiungiLink(fam, 'childref', p); aggiungiLink(p, 'childof', fam); }
function togliFiglio(fam, p) { togliLink(fam, 'childref', p); togliLink(p, 'childof', fam); }
function eAntenato(forse, di, visti) {      // `forse` e' antenato di `di`?
  visti = visti || new Set();
  for (const f of linkDi(di, 'childof')) for (const g of Object.values(genitori(f))) {
    if (!g || visti.has(g)) continue;
    visti.add(g);
    if (g === forse || eAntenato(forse, g, visti)) return true;
  }
  return false;
}
function mettiGenitore(fam, slot, p) {
  const cur = linkUno(fam, slot);
  if (cur === p) return;
  if (cur) throw new Error('Il posto di ' + (slot === 'father' ? 'padre' : 'madre') + ' è già occupato: prima scollega.');
  const altroSlot = slot === 'father' ? 'mother' : 'father';
  if (linkUno(fam, altroSlot) === p) throw new Error('La stessa persona non può essere entrambi i genitori.');
  for (const c of bambini(fam)) if (c === p || eAntenato(c, p)) throw new Error('Legame impossibile: una persona diventerebbe antenata di se stessa.');
  inserisci(fam, crea(slot, { hlink: H(p) }));
  aggiungiLink(p, 'parentin', fam); tocca(fam);
}
function togliGenitore(fam, slot) {
  const p = linkUno(fam, slot); if (!p) return;
  figli(fam, slot).forEach(e => e.remove()); tocca(fam);
  if (linkUno(fam, 'father') !== p && linkUno(fam, 'mother') !== p) togliLink(p, 'parentin', fam);
}
/** fonde la famiglia b dentro a (se i genitori sono compatibili) */
function fondiFamiglie(a, b) {
  if (a === b) return a;
  const ga = genitori(a), gb = genitori(b);
  for (const s of ['father','mother']) if (ga[s] && gb[s] && ga[s] !== gb[s]) throw new Error('Le due persone hanno genitori diversi già registrati: scollega prima quelli sbagliati, oppure usa "fratellastro".');
  for (const s of ['father','mother']) if (gb[s]) { const p = gb[s]; togliGenitore(b, s); if (!ga[s]) mettiGenitore(a, s, p); }
  for (const c of figli(b, 'childref')) {
    const p = daH(c.getAttribute('hlink'));
    togliLink(p, 'childof', b);
    for (const g of Object.values(genitori(a))) if (g && (g === p || eAntenato(p, g))) throw new Error('Legame impossibile: una persona diventerebbe antenata di se stessa.');
    if (!figli(a, 'childref').some(x => x.getAttribute('hlink') === H(p))) inserisci(a, c);
    aggiungiLink(p, 'childof', a);
  }
  // eventi, note, citazioni ecc. passano alla famiglia che resta
  for (const c of [...b.children]) if (!['rel','father','mother','childref'].includes(c.localName)) inserisci(a, c);
  if (figlio(a, 'rel') && figlio(a, 'rel').getAttribute('type') === 'Unknown' && figlio(b, 'rel')) figlio(a, 'rel').setAttribute('type', figlio(b, 'rel').getAttribute('type'));
  b.remove(); tocca(a); indicizza();
  return a;
}
/** rimuove le famiglie rimaste senza alcun legame utile */
function pulisci() {
  for (const f of [...S.idx.family.values()]) {
    if (!f.parentNode) continue;
    const g = Object.values(genitori(f)).filter(Boolean), c = bambini(f);
    const contenuto = [...f.children].some(x => !['rel','father','mother','childref'].includes(x.localName));
    if (g.length + c.length === 0 || (g.length + c.length === 1 && !contenuto)) {
      g.forEach(p => togliLink(p, 'parentin', f)); c.forEach(p => togliLink(p, 'childof', f)); f.remove();
    }
  }
  indicizza();
}
const slotPer = (p, preferito) => preferito || (testo(p, 'gender') === 'F' ? 'mother' : 'father');

// ---------------------------------------------------------------- operazioni (usare dentro G.tx)
const op = {
  allega(tipo, oid, file, descrizione) {
    const el = obj(tipo, oid), o = nuovoOggetto('object');
    o.appendChild(crea('file', { src: aggiungiVoce(file.nome, file.corpo), mime: file.mime, description: descrizione }));
    inserisci(el, crea('objref', { hlink: H(o) })); tocca(el);
    return idDi(o);
  },
  profilo(pid, mid) {
    const el = persona(pid), o = obj('object', mid), ref = figli(el, 'objref').find(c => c.getAttribute('hlink') === H(o));
    if (ref) { el.insertBefore(ref, figli(el, 'objref')[0]); tocca(el); }
  },
  stacca(tipo, oid, mid) {
    const el = obj(tipo, oid), o = obj('object', mid), h = H(o);
    togliLink(el, 'objref', o);
    if (![...S.doc.getElementsByTagNameNS(S.ns, 'objref')].some(r => r.getAttribute('hlink') === h)) o.remove();
  },
  creaPersona(dati) {
    const p = nuovoOggetto('person');
    inserisci(p, crea('gender', null, (dati && dati.g) || 'U'));
    const n = inserisci(p, crea('name', { type: 'Birth Name' }));
    if (dati && dati.n) inserisci(n, crea('first', null, dati.n));
    if (dati && dati.s) inserisci(n, crea('surname', null, dati.s));
    return idDi(p);
  },
  /** `gid` diventa genitore di `cid` */
  genitore(cid, gid, slot) {
    const c = persona(cid), g = persona(gid);
    if (c === g) throw new Error('Una persona non può essere genitore di se stessa.');
    slot = slotPer(g, slot);
    let f = famFiglio(c, true);
    const altroSlot = slot === 'father' ? 'mother' : 'father', coniuge = linkUno(f, altroSlot);
    if (linkUno(f, slot) === g) return idDi(f);
    // se la coppia esiste gia' come famiglia, si riusa quella
    const esistente = coniuge && linkDi(g, 'parentin').find(x => x !== f && linkUno(x, slot) === g && linkUno(x, altroSlot) === coniuge);
    if (esistente && !linkUno(f, slot)) f = fondiFamiglie(esistente, f);
    else mettiGenitore(f, slot, g);
    return idDi(f);
  },
  /** mette `gid` nel posto vuoto di una famiglia precisa (casella tratteggiata) */
  genitoreInFamiglia(fid, gid, slot) {
    const f = famiglia(fid), g = persona(gid);
    const altroSlot = slot === 'father' ? 'mother' : 'father', coniuge = linkUno(f, altroSlot);
    const esistente = coniuge && linkDi(g, 'parentin').find(x => x !== f && linkUno(x, slot) === g && linkUno(x, altroSlot) === coniuge);
    if (esistente && !linkUno(f, slot)) fondiFamiglie(esistente, f); else mettiGenitore(f, slot, g);
  },
  luogo(id, nome, lat, lon) {
    const pl = obj('placeobj', id);
    let n = figlio(pl, 'pname');
    if (!n) n = pl.insertBefore(crea('pname', { value: nome }), pl.firstElementChild);
    n.setAttribute('value', nome);
    let c = figlio(pl, 'coord');
    if (lat && lon) {
      if (!c) c = pl.insertBefore(crea('coord'), n.nextElementSibling);
      c.setAttribute('long', lon); c.setAttribute('lat', lat);
    } else if (c) c.remove();
    tocca(pl);
  },
  /** padre/madre con tipo di legame. Se il posto è già occupato (genitore biologico o
      illegittimo oltre a quello registrato) si crea una seconda famiglia di origine. */
  /** un genitore IN PIÙ (adottivo, nuovo compagno di un genitore, affidatario…), senza toccare quelli che ci sono.
      `conId`: il genitore già presente con cui fa coppia; il sesso non conta, i due posti sono solo posti. */
  genitoreAggiuntivo(cid, gid, tipo, conId) {
    const c = persona(cid), g = persona(gid), con = conId ? persona(conId) : null;
    if (c === g || con === g) throw new Error('Una persona non può essere genitore di se stessa.');
    if (eAntenato(c, g)) throw new Error('Legame impossibile: una persona diventerebbe antenata di se stessa.');
    const sue = linkDi(c, 'childof');
    if (sue.some(f => Object.values(genitori(f)).includes(g))) throw new Error('È già tra i genitori di questa persona.');
    const opposto = s => s === 'father' ? 'mother' : 'father', attr = s => s === 'father' ? 'frel' : 'mrel';
    const riga = f => figli(f, 'childref').find(r => r.getAttribute('hlink') === H(c));
    let slot = slotPer(g), relCon = '';
    if (con) {
      const f = sue.find(f => Object.values(genitori(f)).includes(con));
      const posto = f ? (linkUno(f, 'father') === con ? 'father' : 'mother') : slotPer(con);
      slot = opposto(posto); relCon = (f && riga(f).getAttribute(attr(posto))) || '';
    }
    let fam = sue.find(f => !linkUno(f, slot) && linkUno(f, opposto(slot)) === con)      // c'è un posto libero accanto
      || (con && linkDi(g, 'parentin').find(f => Object.values(genitori(f)).includes(con)));   // sono già una coppia
    if (!fam) {
      fam = creaFamiglia(); mettiGenitore(fam, slot, g);
      if (con) mettiGenitore(fam, opposto(slot), con);
      figlio(fam, 'rel').setAttribute('type', con ? 'Unmarried' : 'Unknown');
    } else if (!Object.values(genitori(fam)).includes(g)) mettiGenitore(fam, slot, g);
    mettiFiglio(fam, c);
    const mio = linkUno(fam, 'father') === g ? 'father' : 'mother', r = riga(fam);
    tipo && tipo !== 'Birth' ? r.setAttribute(attr(mio), tipo) : r.removeAttribute(attr(mio));
    relCon ? r.setAttribute(attr(opposto(mio)), relCon) : r.removeAttribute(attr(opposto(mio)));
    tocca(fam);
    return idDi(fam);
  },
  genitoreTipo(cid, gid, slot, tipo, tipoPrec) {
    const c = persona(cid), g = persona(gid), f = famFiglio(c);
    const attr = slot === 'father' ? 'frel' : 'mrel';
    const imposta = (fam, v) => { for (const r of figli(fam, 'childref')) if (r.getAttribute('hlink') === H(c)) { v && v !== 'Birth' ? r.setAttribute(attr, v) : r.removeAttribute(attr); } tocca(fam); };
    if (!f || !linkUno(f, slot) || linkUno(f, slot) === g) {
      const fid = op.genitore(cid, gid, slot);
      imposta(famiglia(fid), tipo);
      return fid;
    }
    if (eAntenato(c, g) || c === g) throw new Error('Legame impossibile: una persona diventerebbe antenata di se stessa.');
    const altroSlot = slot === 'father' ? 'mother' : 'father', altro = linkUno(f, altroSlot);
    const nuova = creaFamiglia();
    mettiGenitore(nuova, slot, g);
    if (altro) mettiGenitore(nuova, altroSlot, altro);
    mettiFiglio(nuova, c);
    figlio(nuova, 'rel').setAttribute('type', 'Unmarried');
    imposta(nuova, tipo);
    if (tipoPrec) imposta(f, tipoPrec);
    return idDi(nuova);
  },
  /** unione di coppia con tipo; `figliComuni`: il partner diventa l'altro genitore */
  coppia(aid, bid, unione, figliComuni) {
    const a = persona(aid), b = persona(bid);
    if (figliComuni) {
      const sola = linkDi(a, 'parentin').find(x => Object.values(genitori(x)).filter(Boolean).length === 1 && bambini(x).length);
      if (sola) {
        const slot = linkUno(sola, 'father') ? 'mother' : 'father';
        mettiGenitore(sola, slot, b);
        if (unione) op.famiglia(idDi(sola), unione);
        return idDi(sola);
      }
    }
    const fid = op.partner(aid, bid);
    if (unione) op.famiglia(fid, unione);
    return fid;
  },
  cognomeSposato(pid, nome, cognome) {
    const p = persona(pid);
    const n = crea('name', { alt: '1', type: 'Married Name' });
    if (nome) n.appendChild(crea('first', null, nome));
    n.appendChild(crea('surname', null, cognome));
    const nomi = figli(p, 'name');
    p.insertBefore(n, nomi.length ? nomi[nomi.length - 1].nextElementSibling : null);
    tocca(p);
  },
  /** `cid` diventa figlio di `gid` (eventualmente con l'altro genitore `pid`) */
  figlio(gid, cid, pid) {
    const g = persona(gid), c = persona(cid);
    let slot = slotPer(g);
    const altroG = pid ? persona(pid) : null;
    let fam = linkDi(g, 'parentin').find(f => {
      const gg = Object.values(genitori(f));
      return altroG ? gg.includes(altroG) : gg.filter(Boolean).length === 1;
    });
    if (!fam) {
      fam = creaFamiglia(); mettiGenitore(fam, slot, g);
      if (altroG) mettiGenitore(fam, slot === 'father' ? 'mother' : 'father', altroG);
    }
    const gia = famFiglio(c);
    if (gia && gia !== fam) fondiFamiglie(fam, gia); else mettiFiglio(fam, c);
    return idDi(fam);
  },
  partner(aid, bid) {
    const a = persona(aid), b = persona(bid);
    if (a === b) throw new Error('Scegli due persone diverse.');
    const gia = linkDi(a, 'parentin').find(f => Object.values(genitori(f)).includes(b));
    if (gia) return idDi(gia);
    let sa = slotPer(a), sb = sa === 'father' ? 'mother' : 'father';
    if (testo(a, 'gender') === 'U' && testo(b, 'gender') === 'M') { sa = 'mother'; sb = 'father'; }
    const f = creaFamiglia(); mettiGenitore(f, sa, a); mettiGenitore(f, sb, b);
    return idDi(f);
  },
  fratello(aid, bid) {
    const a = persona(aid), b = persona(bid);
    if (a === b) throw new Error('Scegli due persone diverse.');
    if (eAntenato(a, b) || eAntenato(b, a)) throw new Error('Una delle due è antenata dell\'altra.');
    const fa = famFiglio(a), fb = famFiglio(b);
    if (fa && fb) fondiFamiglie(fa, fb);
    else if (fa) mettiFiglio(fa, b);
    else if (fb) mettiFiglio(fb, a);
    else { const f = creaFamiglia(); mettiFiglio(f, a); mettiFiglio(f, b); }
  },
  /** fratellastro: in comune solo il genitore `slot` di `aid` */
  fratellastro(aid, bid, slot) {
    const a = persona(aid);
    const fa = famFiglio(a, true);
    let com = linkUno(fa, slot);
    if (!com) { com = persona(op.creaPersona({ g: slot === 'father' ? 'M' : 'F' })); mettiGenitore(fa, slot, com); }
    const b = persona(bid);
    if (famFiglio(b)) { mettiGenitore(famFiglio(b), slot, com); return; }
    const f = creaFamiglia(); mettiGenitore(f, slot, com); mettiFiglio(f, b);
  },
  /** genitore di `cid` dal lato `slot`; se ignoto crea un segnaposto "sconosciuto" */
  assicuraGenitore(cid, slot) {
    const f = famFiglio(persona(cid), true);
    let g = linkUno(f, slot);
    if (!g) { const id = op.creaPersona({ g: slot === 'father' ? 'M' : 'F' }); g = persona(id); mettiGenitore(f, slot, g); }
    return idDi(g);
  },
  /** zio/a: fratello del genitore di `aid` dal lato `lato` */
  zio(aid, zid, lato) { op.fratello(op.assicuraGenitore(aid, lato), zid); },
  /** cugino/a: figlio di uno zio (esistente `zid`, oppure creato) */
  cugino(aid, cid, lato, zid) {
    const gen = op.assicuraGenitore(aid, lato);
    if (!zid) { zid = op.creaPersona({ g: 'U' }); }
    const z = persona(zid);
    const giaFratello = famFiglio(z) && famFiglio(z) === famFiglio(persona(gen));
    if (!giaFratello) op.fratello(gen, zid);
    op.figlio(zid, cid);
  },
  /** `antId` e' antenato di `discId` a distanza `n` generazioni (1 = genitore) */
  antenato(discId, antId, n, lato) {
    let corrente = discId;
    for (let i = 1; i < n; i++) corrente = op.assicuraGenitore(corrente, lato);
    op.genitore(corrente, antId);
  },
  scollegaFiglio(fid, cid) { togliFiglio(famiglia(fid), persona(cid)); pulisci(); },
  scollegaGenitore(fid, pid) {
    const f = famiglia(fid), p = persona(pid);
    for (const s of ['father','mother']) if (linkUno(f, s) === p) togliGenitore(f, s);
    pulisci();
  },
  /** toglie il legame genitore-figlio di QUESTO figlio: fratelli e coppia restano com'erano */
  sciogliGenitore(cid, pid) {
    const c = persona(cid), p = persona(pid);
    for (const f of linkDi(c, 'childof')) {
      const s = ['father', 'mother'].find(s => linkUno(f, s) === p); if (!s) continue;
      const altroPosto = s === 'father' ? 'mother' : 'father', altro = linkUno(f, altroPosto), attr = altroPosto === 'father' ? 'frel' : 'mrel';
      const rel = figli(f, 'childref').find(r => r.getAttribute('hlink') === H(c)).getAttribute(attr);
      if (!altro) { togliFiglio(f, c); continue; }
      if (bambini(f).length === 1 && f.getElementsByTagName('eventref').length === 0 && f.getElementsByTagName('noteref').length === 0) { togliGenitore(f, s); continue; }
      togliFiglio(f, c);
      let sola = linkDi(altro, 'parentin').find(x => { const g = genitori(x); return Object.values(g).filter(Boolean).length === 1 && linkUno(x, altroPosto) === altro; });
      if (!sola) { sola = creaFamiglia(); mettiGenitore(sola, altroPosto, altro); figlio(sola, 'rel').setAttribute('type', 'Unknown'); }
      mettiFiglio(sola, c);
      if (rel) figli(sola, 'childref').find(r => r.getAttribute('hlink') === H(c)).setAttribute(attr, rel);
      tocca(sola);
    }
    pulisci();
  },
  elimina(pid) {
    const p = persona(pid);
    for (const f of linkDi(p, 'childof')) togliFiglio(f, p);
    for (const f of linkDi(p, 'parentin')) for (const s of ['father','mother']) if (linkUno(f, s) === p) togliGenitore(f, s);
    const eventi = linkDi(p, 'eventref');
    for (const altra of S.idx.person.values()) figli(altra, 'personref').filter(r => r.getAttribute('hlink') === H(p)).forEach(r => r.remove());
    const bm = figlio(S.doc.documentElement, 'bookmarks');
    if (bm) figli(bm).filter(r => r.getAttribute('hlink') === H(p)).forEach(r => r.remove());
    const pe = figlio(S.doc.documentElement, 'people');
    if (pe.getAttribute('home') === H(p)) pe.removeAttribute('home');
    p.remove(); indicizza();
    eventi.forEach(eliminaEventoSeOrfano);
    pulisci();
  },
  /** unisce una scheda "sconosciuta" (senza nome) a una persona esistente */
  sostituisci(segnapostoId, pid) {
    const s = persona(segnapostoId), p = persona(pid);
    if (s === p) return;
    for (const f of linkDi(s, 'parentin')) for (const slot of ['father','mother']) if (linkUno(f, slot) === s) { togliGenitore(f, slot); mettiGenitore(f, slot, p); }
    for (const f of linkDi(s, 'childof')) {
      togliFiglio(f, s);
      const fp = famFiglio(p);
      if (fp) fondiFamiglie(fp, f); else mettiFiglio(f, p);
    }
    op.elimina(segnapostoId);
  },

  // ----- dati della persona
  anagrafica(pid, d) {
    const p = persona(pid);
    campo(p, 'gender', d.g);
    let n = nomePrimario(p);
    if (!n) n = inserisci(p, crea('name', { type: 'Birth Name' }));
    campo(n, 'first', d.n); campo(n, 'call', d.chiamato); campo(n, 'suffix', d.suffisso);
    campo(n, 'title', d.titolo); campo(n, 'nick', d.nick);
    if (d.s !== cognomi(n)) {               // cognome cambiato: si riscrive il principale
      figli(n, 'surname').forEach(e => e.remove());
      if (d.s) inserisci(n, crea('surname', null, d.s));
    }
    tocca(p);
  },
  /** crea/modifica un evento di persona o famiglia. d = {id?, tipo, data, luogo, desc} */
  evento(tipoOgg, oid, d) {
    const o = obj(tipoOgg, oid);
    let e = d.id ? obj('event', d.id) : null;
    if (!e) {
      e = nuovoOggetto('event');
      inserisci(o, crea('eventref', { hlink: H(e), role: tipoOgg === 'family' ? 'Family' : 'Primary' }));
    }
    campo(e, 'type', d.tipo || 'Unknown');
    scriviData(e, d.data);
    campo(e, 'description', d.desc);
    const vecchio = linkUno(e, 'place');
    if ((vecchio ? placeName(vecchio) : '') !== (d.luogo || '')) {
      figli(e, 'place').forEach(x => x.remove());
      if (d.luogo) {
        let pl = [...S.idx.placeobj.values()].find(x => placeName(x).toLowerCase() === d.luogo.toLowerCase());
        if (!pl) { pl = nuovoOggetto('placeobj', { type: 'Unknown' }); pl.appendChild(crea('pname', { value: d.luogo })); }
        inserisci(e, crea('place', { hlink: H(pl) }));
      }
    }
    tocca(e); tocca(o);
    return idDi(e);
  },
  eliminaEvento(tipoOgg, oid, eid) {
    const o = obj(tipoOgg, oid), e = obj('event', eid);
    togliLink(o, 'eventref', e);
    eliminaEventoSeOrfano(e);
  },
  nota(tipoOgg, oid, nid, val) {
    const o = obj(tipoOgg, oid);
    let n = nid ? obj('note', nid) : null;
    if (!val) { if (n) togliLink(o, 'noteref', n); return; }   // la nota resta nel file
    if (!n) {
      n = nuovoOggetto('note', { type: tipoOgg === 'family' ? 'Family Note' : 'Person Note' });
      n.appendChild(crea('text'));
      inserisci(o, crea('noteref', { hlink: H(n) }));
    }
    const t = figlio(n, 'text');
    if (t.textContent !== val) { t.textContent = val; figli(n, 'style').forEach(x => x.remove()); tocca(n); }
    tocca(o);
  },
  /** righe = [{tipo,val}] - conserva i nodi invariati (con le loro citazioni) */
  attributi(pid, righe) {
    const p = persona(pid), vecchi = figli(p, 'attribute'), usati = new Set();
    for (const r of righe) {
      const v = vecchi.find(a => !usati.has(a) && a.getAttribute('type') === r.tipo);
      if (v) { usati.add(v); v.setAttribute('value', r.val); }
      else inserisci(p, crea('attribute', { type: r.tipo, value: r.val }));
    }
    vecchi.filter(a => !usati.has(a)).forEach(a => a.remove());
    tocca(p);
  },
  indirizziWeb(pid, righe) {
    const p = persona(pid);
    figli(p, 'url').forEach(e => e.remove());
    righe.forEach(r => inserisci(p, crea('url', { href: r.href, type: r.tipo || 'Web Home', description: r.descr })));
    tocca(p);
  },
  famiglia(fid, rel) {
    const f = famiglia(fid);
    let r = figlio(f, 'rel'); if (!r) r = inserisci(f, crea('rel'));
    r.setAttribute('type', rel); tocca(f);
  },
  relazioneFiglio(fid, cid, frel, mrel) {
    const f = famiglia(fid), c = persona(cid);
    for (const r of figli(f, 'childref')) if (r.getAttribute('hlink') === H(c)) {
      frel && frel !== 'Birth' ? r.setAttribute('frel', frel) : r.removeAttribute('frel');
      mrel && mrel !== 'Birth' ? r.setAttribute('mrel', mrel) : r.removeAttribute('mrel');
    }
    tocca(f);
  },
  predefinita(pid) { sezione('people').setAttribute('home', H(persona(pid))); },
  /** modifica libera dell'XML di un oggetto (per i campi senza maschera) */
  sostituisciXml(tag, id, sorgente) {
    const vecchio = obj(tag, id);
    const d = new DOMParser().parseFromString('<database xmlns="' + S.ns + '">' + sorgente + '</database>', 'application/xml');
    if (d.getElementsByTagName('parsererror').length) throw new Error('XML non valido: controlla i tag aperti e chiusi.');
    const nuovoEl = d.documentElement.firstElementChild;
    if (!nuovoEl || nuovoEl.localName !== tag || nuovoEl.getAttribute('handle') !== vecchio.getAttribute('handle') || nuovoEl.getAttribute('id') !== vecchio.getAttribute('id'))
      throw new Error('Non si possono cambiare il tipo, l\'handle o l\'id dell\'oggetto.');
    // i legami familiari si cambiano solo con le funzioni dedicate (sono reciproci)
    const legami = el => figli(el).filter(c => ['childof','parentin','father','mother','childref'].includes(c.localName)).map(c => c.localName + c.getAttribute('hlink')).sort().join();
    if (legami(vecchio) !== legami(nuovoEl)) throw new Error('I legami familiari vanno modificati con i pulsanti, non dall\'XML.');
    vecchio.replaceWith(S.doc.importNode(nuovoEl, true));
  }
};
function eliminaEventoSeOrfano(e) {
  const h = H(e);
  const usato = [...S.doc.getElementsByTagNameNS(S.ns, 'eventref')].some(r => r.getAttribute('hlink') === h);
  if (!usato && e.parentNode) { e.remove(); indicizza(); }
}

function xmlDi(tag, id) {
  return new XMLSerializer().serializeToString(obj(tag, id)).replace(/ xmlns="[^"]*"/g, '');
}

function sezioneExtra(sez) {
  const s = figlio(S.doc.documentElement, sez);
  if (!s) return [];
  return [...s.children].map(e => ({ tipo: e.localName, id: e.getAttribute('id') || e.getAttribute('name') || '',
    testo: [...e.children].map(c => c.textContent.trim() || c.getAttribute('val') || c.getAttribute('value') || c.getAttribute('src') || '').filter(Boolean).join(' · ') || e.getAttribute('name') || e.getAttribute('description') || '' }));
}

return { ORDINE, vocePacchetto, aggiungiVoce, accogliFile, S, apri, leggi, parse, nuovoHandle, nuovo, sezioneExtra, esporta, xml, xmlDi, tx, op, toDB, leggiData, nomeEvento, EV_IT,
  annulla: () => muovi(S.undo, S.redo), ripeti: () => muovi(S.redo, S.undo),
  ascolta: f => S.ascoltatori.push(f), aperto: () => !!S.doc };
})();
