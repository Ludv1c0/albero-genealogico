/* ====================================================================================
   UNIONE DI DATABASE
   fondi(doc, fonti, opzioni) lavora direttamente sul documento XML: cosi' tutto quello che
   c'e' nei file (fonti, citazioni, media, etichette...) passa anche se l'app non lo mostra.
   - stesso oggetto: stesso identificativo interno (handle) oppure contenuto coincidente
   - le liste (eventi, note, figli, citazioni...) si sommano
   - un campo compilato in un solo file viene tenuto; se e' diverso nei due e' un conflitto
   - il valore scartato finisce in una nota «prima era ... modificato in data ...»
   Le cancellazioni fatte in un file NON si propagano: l'unione non toglie nulla.
   ==================================================================================== */
const UNIONE = (function () {
'use strict';
const SEZ = { tag: ['tags', 'T'], note: ['notes', 'N'], repository: ['repositories', 'R'], source: ['sources', 'S'], placeobj: ['places', 'P'],
  object: ['objects', 'O'], citation: ['citations', 'C'], event: ['events', 'E'], person: ['people', 'I'], family: ['families', 'F'] };
const ORD_SEZ = ['header', 'name-formats', 'tags', 'events', 'people', 'families', 'citations', 'sources', 'places', 'objects', 'repositories', 'notes', 'bookmarks', 'namemaps'];
const NOME_TIPO = { person: 'persone', family: 'famiglie', event: 'eventi', placeobj: 'luoghi', note: 'note', source: 'fonti', citation: 'citazioni', object: 'media', repository: 'archivi', tag: 'etichette' };

const figli = (el, tag) => el ? [...el.children].filter(c => !tag || c.localName === tag) : [];
const figlio = (el, tag) => figli(el, tag)[0] || null;
const testo = (el, tag) => { const c = figlio(el, tag); return c ? c.textContent.trim() : ''; };
const norm2 = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
/** forma confrontabile di un nodo: ignora spazi di impaginazione e ordine degli attributi */
function impronta(e) {
  const a = [...e.attributes].filter(x => x.name !== 'xmlns').map(x => x.name + '=' + x.value).sort().join(';');
  return e.localName + '[' + a + ']' + (e.children.length ? [...e.children].map(impronta).join('') : '{' + e.textContent.trim() + '}');
}
const quando = c => c ? new Date(c * 1000).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'data non nota';
const cambio = el => +el.getAttribute('change') || 0;

function sezione(doc, nome) {
  const root = doc.documentElement;
  let s = figlio(root, nome);
  if (!s) {
    s = doc.createElementNS(root.namespaceURI, nome);
    const i = ORD_SEZ.indexOf(nome);
    root.insertBefore(s, figli(root).find(c => ORD_SEZ.indexOf(c.localName) > i) || null);
  }
  return s;
}
function inserisciIn(el, nuovo, sorgente) {
  // stessa posizione relativa che ha nel file di partenza (l'ordine e' imposto dal formato)
  const ord = G.ORDINE[el.localName] || [...sorgente.children].map(c => c.localName);
  const i = ord.indexOf(nuovo.localName);
  const prima = i < 0 ? null : figli(el).find(c => ord.indexOf(c.localName) > i) || null;
  el.insertBefore(nuovo, prima);
  return nuovo;
}
const oggetti = (doc, tag) => figli(figlio(doc.documentElement, SEZ[tag][0]), tag);

// ---------------------------------------------------------------- descrizioni leggibili
function nomeDi(p) {
  const n = figlio(p, 'name');
  return n ? [testo(n, 'first'), figli(n, 'surname').map(s => s.textContent).join(' ')].filter(Boolean).join(' ') || 'Sconosciuto/a' : 'Sconosciuto/a';
}
const TIPO_DATA = { before: 'prima del ', after: 'dopo il ', about: 'circa ', from: 'da ', to: 'a ' };
function dataDi(e) {
  const v = figlio(e, 'dateval'), r = figlio(e, 'daterange') || figlio(e, 'datespan'), s = figlio(e, 'datestr');
  if (v) return (TIPO_DATA[v.getAttribute('type')] || '') + v.getAttribute('val').split('-').reverse().join('/');
  if (r) return r.getAttribute('start') + ' – ' + r.getAttribute('stop');
  return s ? s.getAttribute('val') : '';
}
function etichetta(el, mappa) {
  const tag = el.localName, id = el.getAttribute('id') || '';
  const chi = h => { const x = mappa.get(h); return x && x.localName === 'person' ? nomeDi(x) : ''; };
  if (tag === 'person') return nomeDi(el) + ' (' + id + ')';
  if (tag === 'family') return 'Famiglia ' + ['father', 'mother'].map(t => figlio(el, t)).filter(Boolean).map(r => chi(r.getAttribute('hlink'))).filter(Boolean).join(' e ') + ' (' + id + ')';
  if (tag === 'event') {
    const chiE = [...mappa.values()].find(o => (o.localName === 'person' || o.localName === 'family') && figli(o, 'eventref').some(r => r.getAttribute('hlink') === el.getAttribute('handle')));
    return (G.nomeEvento ? G.nomeEvento(testo(el, 'type')) : testo(el, 'type')) + (chiE ? ' di ' + (chiE.localName === 'person' ? nomeDi(chiE) : etichetta(chiE, mappa)) : ' (' + id + ')');
  }
  const t = testo(el, 'stitle') || testo(el, 'rname') || testo(el, 'ptitle') || (figlio(el, 'pname') && figlio(el, 'pname').getAttribute('value')) || testo(el, 'page') || testo(el, 'text').slice(0, 40) || el.getAttribute('name') || id;
  return (NOME_TIPO[tag] || tag) + ': ' + t;
}

// ---------------------------------------------------------------- campi che possono entrare in conflitto
const testuale = (tag, nome) => ({ k: tag, nome, leggi: el => testo(el, tag), nodi: el => figli(el, tag) });
const riferimento = (tag, nome) => ({ k: tag, nome, leggi: el => { const c = figlio(el, tag); return c ? c.getAttribute('hlink') : ''; }, nodi: el => figli(el, tag),
  mostra: (v, mappa) => { const x = mappa.get(v); return x ? etichetta(x, mappa) : v; } });
const parteNome = (tag, nome) => ({ k: 'name.' + tag, nome, sotto: true, leggi: el => figli(figlio(el, 'name'), tag).map(c => (c.getAttribute('prefix') ? c.getAttribute('prefix') + ' ' : '') + c.textContent.trim()).join(' ').trim(), nodi: el => figli(figlio(el, 'name'), tag) });
const DATA = { k: 'data', nome: 'data', leggi: dataDi, nodi: el => figli(el).filter(c => /^date/.test(c.localName)) };
const CAMPI = {
  person: [testuale('gender', 'sesso'), parteNome('first', 'nome'), parteNome('surname', 'cognome'), parteNome('suffix', 'suffisso'), parteNome('title', 'titolo'), parteNome('nick', 'soprannome'), parteNome('call', 'nome usato')],
  family: [{ k: 'rel', nome: 'tipo di unione', leggi: el => { const r = figlio(el, 'rel'); return r && r.getAttribute('type') !== 'Unknown' ? r.getAttribute('type') : ''; }, nodi: el => figli(el, 'rel') }, riferimento('father', 'padre'), riferimento('mother', 'madre')],
  event: [testuale('type', 'tipo'), DATA, riferimento('place', 'luogo'), testuale('cause', 'causa'), testuale('description', 'descrizione')],
  placeobj: [testuale('ptitle', 'titolo'), { k: 'pname', nome: 'nome del luogo', leggi: el => { const n = figlio(el, 'pname'); return n ? n.getAttribute('value') : ''; }, nodi: el => figli(el, 'pname').slice(0, 1) },
    { k: 'coord', nome: 'coordinate', leggi: el => { const c = figlio(el, 'coord'); return c ? c.getAttribute('lat') + ', ' + c.getAttribute('long') : ''; }, nodi: el => figli(el, 'coord') }, testuale('code', 'codice')],
  note: [testuale('text', 'testo')],
  source: [testuale('stitle', 'titolo'), testuale('sauthor', 'autore'), testuale('spubinfo', 'pubblicazione'), testuale('sabbrev', 'sigla')],
  citation: [DATA, testuale('page', 'pagina'), testuale('confidence', 'affidabilità'), riferimento('sourceref', 'fonte')],
  repository: [testuale('rname', 'nome'), testuale('type', 'tipo')],
  object: [{ k: 'file', nome: 'file', leggi: el => { const f = figlio(el, 'file'); return f ? [f.getAttribute('src'), f.getAttribute('description')].filter(Boolean).join(' · ') : ''; }, nodi: el => figli(el, 'file') }, DATA],
  tag: []
};

// ---------------------------------------------------------------- riconoscere gli oggetti uguali
function chiaveContenuto(el) {
  const t = el.localName;
  if (t === 'tag') return 't|' + norm2(el.getAttribute('name'));
  if (t === 'note') return 'n|' + el.getAttribute('type') + '|' + testo(el, 'text');
  if (t === 'placeobj') { const n = figlio(el, 'pname'); const v = (n && n.getAttribute('value')) || testo(el, 'ptitle'); return v ? 'p|' + el.getAttribute('type') + '|' + norm2(v) + '|' + figli(el, 'placeref').map(r => r.getAttribute('hlink')).join(',') : null; }
  if (t === 'source') return testo(el, 'stitle') ? 's|' + norm2(testo(el, 'stitle') + '|' + testo(el, 'sauthor')) : null;
  if (t === 'repository') return testo(el, 'rname') ? 'r|' + norm2(testo(el, 'rname')) : null;
  if (t === 'object') { const f = figlio(el, 'file'); return f ? 'o|' + f.getAttribute('src') + '|' + (f.getAttribute('checksum') || '') : null; }
  if (t === 'citation') return 'c|' + [...el.children].map(impronta).join('');
  return null;
}
// ---------------------------------------------------------------- persone corrispondenti tra database diversi
// Gli identificativi di Gramps (I0001…) non valgono tra database diversi: qui si confrontano
// nome, cognome, date, luogo e soprattutto i parenti.
/** scheda di confronto di ogni persona: dati anagrafici e parenti */
function profili(persone, mappa) {
  const P = new Map();
  const evento = (p, tipo) => { for (const r of figli(p, 'eventref')) { const e = mappa.get(r.getAttribute('hlink')); if (e && testo(e, 'type') === tipo) return e; } return null; };
  for (const p of persone) {
    const n = figlio(p, 'name'), b = evento(p, 'Birth'), d = evento(p, 'Death');
    const val = e => (e && figlio(e, 'dateval') && figlio(e, 'dateval').getAttribute('val')) || '';
    const pl = b && figlio(b, 'place') && mappa.get(figlio(b, 'place').getAttribute('hlink'));
    P.set(p.getAttribute('handle'), { h: p.getAttribute('handle'), id: p.getAttribute('id'), mostra: nomeDi(p),
      nome: norm2(testo(n, 'first')), cogn: norm2(figli(n, 'surname').map(x => (x.getAttribute('prefix') || '') + ' ' + x.textContent).join(' ')),
      sesso: testo(p, 'gender'), nato: val(b), morto: val(d), luogo: pl ? norm2((figlio(pl, 'pname') && figlio(pl, 'pname').getAttribute('value')) || testo(pl, 'ptitle')) : '',
      genitori: new Set(), partner: new Set(), figli: new Set(), fratelli: new Set() });
  }
  for (const f of mappa.values()) {
    if (f.localName !== 'family') continue;
    const gen = ['father', 'mother'].map(t => figlio(f, t)).filter(Boolean).map(r => r.getAttribute('hlink')).filter(h => P.has(h));
    const ch = figli(f, 'childref').map(r => r.getAttribute('hlink')).filter(h => P.has(h));
    for (const g of gen) { for (const o of gen) if (o !== g) P.get(g).partner.add(o); for (const c of ch) { P.get(g).figli.add(c); P.get(c).genitori.add(g); } }
    for (const c of ch) for (const o of ch) if (o !== c) P.get(c).fratelli.add(o);
  }
  return P;
}
/** al massimo un refuso (due per parole lunghe) */
function quasi(a, b) {
  if (a === b) return true;
  const max = Math.min(a.length, b.length) > 8 ? 2 : 1;
  if (Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > max) return false;
  let r = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) { let prima = r[0]; r[0] = i; for (let j = 1; j <= b.length; j++) { const t = r[j]; r[j] = Math.min(r[j] + 1, r[j - 1] + 1, prima + (a[i - 1] === b[j - 1] ? 0 : 1)); prima = t; } }
  return r[b.length] <= max;
}
/** 2 uguale, 1 compatibile (secondo nome mancante, refuso), 0 diverso */
function confrontaParole(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 2;
  const x = a.split(' '), y = b.split(' ');
  return x.every(v => y.includes(v)) || y.every(v => x.includes(v)) || quasi(a, b) ? 1 : 0;
}
/** somiglianza di nome tra parenti di persone gia' agganciate: il legame fa da garanzia */
function compatibili(a, b) {
  if (a.sesso !== 'U' && b.sesso !== 'U' && a.sesso !== b.sesso) return 0;
  if (a.nato && b.nato && Math.abs(a.nato.slice(0, 4) - b.nato.slice(0, 4)) > 3) return 0;
  const n = confrontaParole(a.nome, b.nome); if (!n) return 0;
  if (a.cogn && b.cogn && !confrontaParole(a.cogn, b.cogn)) return 0;
  return n + confrontaParole(a.cogn, b.cogn) + (a.nato && a.nato === b.nato ? 3 : 0);
}
const PARENTELE = [['genitori', 'genitore'], ['partner', 'partner'], ['figli', 'figlio/a'], ['fratelli', 'fratello/sorella']];
/** @returns null se non possono essere la stessa persona, altrimenti { p: 0..99, motivi, contro, mancanti } */
function punteggio(a, b, A, B, agganciati) {
  if (a.sesso !== 'U' && b.sesso !== 'U' && a.sesso !== b.sesso) return null;
  const n = confrontaParole(a.nome, b.nome), c = confrontaParole(a.cogn, b.cogn);
  if (!n || !c) return null;
  let p = n === 2 && c === 2 ? 55 : 35;
  const motivi = [n === 2 && c === 2 ? 'nome e cognome uguali' : 'nome e cognome simili'], contro = [], mancanti = [];
  for (const [campo, et, pieno, anno] of [['nato', 'nascita', 25, 12], ['morto', 'morte', 12, 6]]) {
    const x = a[campo], y = b[campo]; if (!x || !y) continue;
    const dist = Math.abs(x.slice(0, 4) - y.slice(0, 4));
    if (x === y && x.length === 10) { p += pieno; motivi.push('stessa data di ' + et); }
    else if (!dist) { p += anno; motivi.push('stesso anno di ' + et); }
    else if (dist <= 2) { p += 2; contro.push(et + ' con ' + dist + ' anni di differenza'); }
    else { if (campo === 'nato' && dist > 10) return null; p -= 30; contro.push('date di ' + et + ' diverse (' + x.slice(0, 4) + ' e ' + y.slice(0, 4) + ')'); }
  }
  if (a.luogo && a.luogo === b.luogo) { p += 6; motivi.push('stesso luogo di nascita'); }
  for (const [rel, et] of PARENTELE) {
    let trovati = 0;
    for (const hb of b[rel]) {
      const pb = B.get(hb); if (!pb) continue;
      const gia = agganciati.get(hb) && a[rel].has(agganciati.get(hb));
      const pa = gia ? A.get(agganciati.get(hb)) : [...a[rel]].map(h => A.get(h)).find(x => x && compatibili(x, pb));
      if (pa) { if (trovati++ < 3) { p += gia ? 20 : rel === 'fratelli' ? 6 : 11; motivi.push('corrisponde anche il ' + et + ' ' + pb.mostra); } }
      else if (a[rel].size && pb.nome) mancanti.push(et + ' ' + pb.mostra);
    }
  }
  return { p: Math.max(0, Math.min(99, p)), motivi, contro, mancanti };
}
/** dalle coppie gia' certe si agganciano i parenti che si corrispondono, a catena */
function propaga(coppie, A, B, agganciati, presi, vietati) {
  const coda = [...coppie], nuove = [];
  while (coda.length) {
    const [ha, hb, via] = coda.shift(), a = A.get(ha), b = B.get(hb); if (!a || !b) continue;
    for (const [rel, et] of PARENTELE) {
      const possibili = [];
      for (const x of b[rel]) { if (agganciati.has(x) || vietati.has(x)) continue;
        for (const y of a[rel]) { if (presi.has(y)) continue; const v = compatibili(A.get(y), B.get(x)); if (v) possibili.push([v, x, y]); } }
      possibili.sort((m, n) => n[0] - m[0]);
      for (const [, x, y] of possibili) {
        if (agganciati.has(x) || presi.has(y)) continue;
        agganciati.set(x, y); presi.add(y);
        const perche = et + ' di ' + B.get(hb).mostra;
        nuove.push([y, x, perche]); coda.push([y, x, perche]);
      }
    }
  }
  return nuove;
}

const UNICI = ['Birth', 'Death', 'Baptism', 'Burial', 'Marriage', 'Divorce', 'Separation', 'Engagement', 'Cremation'];

/**
 * @param doc    documento da arricchire (viene modificato)
 * @param fonti  [{ nome, doc }]
 * @param opz    { auto, scelte: {chiaveConflitto: 'A'|'N'}, stessa: {file|handle: handleNellAlbero|false}, elenchi }
 */
function fondi(doc, fonti, opz) {
  opz = Object.assign({ auto: false, scelte: {}, stessa: {} }, opz);
  const conflitti = [], agganci = [], riepilogo = [], liberi = [], avvisi = [], nuovi = {}, uniti = {}, noteNuove = [];
  const ns = doc.documentElement.namespaceURI, ora = Math.floor(Date.now() / 1000);
  const tutti = d => { const m = new Map(); for (const t in SEZ) for (const e of oggetti(d, t)) m.set(e.getAttribute('handle'), e); return m; };
  const mappa = tutti(doc);                                  // handle -> oggetto nel risultato
  const originale = new Map([...mappa].map(([h, e]) => [h, cambio(e)]));
  const dataCampo = new Map();                               // data del valore vinto da un file precedente
  const usati = {}; for (const t in SEZ) usati[t] = new Set(oggetti(doc, t).map(e => e.getAttribute('id')));
  const nuovoId = (tag, voluto) => {
    if (voluto && !usati[tag].has(voluto)) { usati[tag].add(voluto); return voluto; }
    let n = 0; for (const id of usati[tag]) { const m = /(\d+)/.exec(id || ''); if (m) n = Math.max(n, +m[1]); }
    const id = SEZ[tag][1] + String(n + 1).padStart(4, '0'); usati[tag].add(id); return id;
  };
  const creaNota = (testoNota, privata) => {
    const n = doc.createElementNS(ns, 'note');
    n.setAttribute('handle', G.nuovoHandle()); n.setAttribute('change', ora); n.setAttribute('id', nuovoId('note'));
    n.setAttribute('type', 'General'); if (privata) n.setAttribute('priv', '1');
    const t = doc.createElementNS(ns, 'text'); t.textContent = testoNota; n.appendChild(t);
    sezione(doc, 'notes').appendChild(n); mappa.set(n.getAttribute('handle'), n); noteNuove.push(n);
    return n;
  };

  fonti.forEach((fonte, fi) => {
    const src = tutti(fonte.doc), corr = new Map();          // handle nel file -> handle nel risultato
    const libero = new Set();                                // oggetti del risultato gia' abbinati
    const abbina = (h, dest) => { corr.set(h, dest); libero.add(dest); };
    const diTipo = t => oggetti(fonte.doc, t);
    // 1. stesso identificativo interno
    for (const [h, e] of src) { const d = mappa.get(h); if (d && d.localName === e.localName) abbina(h, h); }
    const restanti = t => diTipo(t).filter(e => !corr.has(e.getAttribute('handle')));
    const candidati = t => oggetti(doc, t).filter(e => !libero.has(e.getAttribute('handle')));
    // 2. persone che si corrispondono (database diversi, o inserite separatamente)
    {
      const A = profili(oggetti(doc, 'person'), mappa), B = profili(oggetti(fonte.doc, 'person'), src);
      const agganciati = new Map(), presi = new Set(), vietati = new Set(), stato = new Map(), K = h => fi + '|' + h;
      for (const h of B.keys()) if (corr.has(h)) { agganciati.set(h, corr.get(h)); presi.add(corr.get(h)); }
      const perIdentificativo = agganciati.size, semi = [...agganciati].map(([hb, ha]) => [ha, hb]);
      const fissa = (hb, ha, come) => { if (agganciati.has(hb) || presi.has(ha) || !A.has(ha) || !B.has(hb)) return; agganciati.set(hb, ha); presi.add(ha); semi.push([ha, hb]); stato.set(hb, { come }); };
      // decisioni dell'utente: handle = «sono la stessa», false = «persone diverse»
      for (const hb of B.keys()) { const d = opz.auto ? undefined : opz.stessa[K(hb)]; if (d === false) vietati.add(hb); else if (d) fissa(hb, d, 'confermato'); }
      const perChiave = new Map();
      const chiavi = x => [x.cogn && 'c|' + x.cogn.slice(0, 3), x.cogn && 'f|' + x.cogn.slice(-3), x.nato.length === 10 && 'd|' + x.nato].filter(Boolean);
      for (const x of A.values()) for (const k of chiavi(x)) (perChiave.get(k) || perChiave.set(k, []).get(k)).push(x);
      const candidatiDi = b => [...new Set(chiavi(b).flatMap(k => perChiave.get(k) || []))].filter(a => !presi.has(a.h))
        .map(a => ({ a, v: punteggio(a, b, A, B, agganciati) })).filter(c => c.v && c.v.p >= 35).sort((x, y) => y.v.p - x.v.p);
      const sicuro = c => c.length && c[0].v.p >= 75 && (c.length < 2 || c[0].v.p - c[1].v.p >= 15);
      const propagaDa = da => { for (const [, hb, perche] of propaga(da, A, B, agganciati, presi, vietati)) stato.set(hb, { come: 'conseguenza', perche }); };
      propagaDa(semi.slice());
      if (opz.auto) for (const b of B.values()) {
        if (agganciati.has(b.h)) continue;
        const c = candidatiDi(b);
        if (sicuro(c)) { fissa(b.h, c[0].a.h, 'automatico'); propagaDa([[c[0].a.h, b.h]]); }
      }
      const descr = x => x.mostra + (x.nato ? ', n. ' + x.nato.slice(0, 4) : '') + ' (' + x.id + ')';
      for (const [hb, ha] of agganciati) {
        abbina(hb, ha);
        const st = stato.get(hb); if (!st) continue;                  // riconosciuto per identificativo
        const v = punteggio(A.get(ha), B.get(hb), A, B, agganciati) || { p: 0, motivi: [], contro: [], mancanti: [] };
        agganci.push(Object.assign({ k: K(hb), file: fonte.nome, stato: st.come, perche: st.perche, ha, a: descr(A.get(ha)), b: descr(B.get(hb)) }, v));
      }
      for (const b of B.values()) {
        if (agganciati.has(b.h)) continue;
        const c = opz.stessa[K(b.h)] === false && !opz.auto ? [] : candidatiDi(b);
        if (c.length) agganci.push(Object.assign({ k: K(b.h), file: fonte.nome, stato: 'proposta', ha: c[0].a.h, a: descr(c[0].a), b: descr(b),
          altri: c.slice(1, 4).map(x => ({ ha: x.a.h, a: descr(x.a), p: x.v.p })) }, c[0].v));
        else if (opz.stessa[K(b.h)] === false && !opz.auto) agganci.push({ k: K(b.h), file: fonte.nome, stato: 'separate', b: descr(b), p: 0, motivi: [], contro: [], mancanti: [] });
      }
      riepilogo.push({ file: fonte.nome, identificativo: perIdentificativo, agganciati: agganciati.size - perIdentificativo, nuove: B.size - agganciati.size });
      if (opz.elenchi) liberi.push({ fi, file: fonte.nome, daFile: [...B.values()].filter(b => !agganciati.has(b.h)).map(b => ({ h: b.h, t: descr(b) })), daAlbero: [...A.values()].filter(a => !presi.has(a.h)).map(a => ({ h: a.h, t: descr(a) })) });
    }
    const vai = h => corr.get(h) || h;
    const rif = (el, tag) => figlio(el, tag) ? figlio(el, tag).getAttribute('hlink') : '';
    // 3. famiglie: stessi genitori, oppure un figlio in comune senza genitori in contrasto
    for (const f of restanti('family')) {
      const p = vai(rif(f, 'father')), m = vai(rif(f, 'mother')), ch = figli(f, 'childref').map(c => vai(c.getAttribute('hlink')));
      const c = candidati('family').find(d => {
        const dp = rif(d, 'father'), dm = rif(d, 'mother');
        if ((p && dp && p !== dp) || (m && dm && m !== dm)) return false;
        const genitori = (p && p === dp ? 1 : 0) + (m && m === dm ? 1 : 0);
        const identici = p === dp && m === dm;                       // anche un solo genitore noto
        return genitori === 2 || (genitori === 1 && identici && !ch.length) || figli(d, 'childref').some(x => ch.includes(x.getAttribute('hlink')));
      });
      if (c) abbina(f.getAttribute('handle'), c.getAttribute('handle'));
    }
    // 4. eventi delle persone e famiglie abbinate
    for (const tag of ['person', 'family']) for (const o of diTipo(tag)) {
      const dest = mappa.get(corr.get(o.getAttribute('handle'))); if (!dest) continue;
      const miei = figli(dest, 'eventref').map(r => mappa.get(r.getAttribute('hlink'))).filter(Boolean);
      for (const r of figli(o, 'eventref')) {
        const h = r.getAttribute('hlink'), e = src.get(h); if (!e || corr.has(h)) continue;
        const tipo = testo(e, 'type');
        const c = miei.find(x => !libero.has(x.getAttribute('handle')) && testo(x, 'type') === tipo
          && (UNICI.includes(tipo) || (dataDi(x) === dataDi(e) && testo(x, 'description') === testo(e, 'description'))));
        if (c) abbina(h, c.getAttribute('handle'));
      }
    }
    // 5. tutto il resto per contenuto uguale
    for (const t of ['tag', 'note', 'repository', 'source', 'placeobj', 'object', 'citation']) {
      const perChiave = new Map(candidati(t).map(e => [chiaveContenuto(e), e]));
      for (const e of restanti(t)) { const k = chiaveContenuto(e), c = k && perChiave.get(k); if (c && !libero.has(c.getAttribute('handle'))) abbina(e.getAttribute('handle'), c.getAttribute('handle')); }
    }
    // 6. copia degli oggetti nuovi (prima gli identificativi, poi i nodi: si citano a vicenda)
    const daCopiare = [];
    for (const [h, e] of src) if (!corr.has(h)) { const nh = mappa.has(h) ? G.nuovoHandle() : h; corr.set(h, nh); daCopiare.push([e, nh]); }
    const riscrivi = el => { for (const x of [el, ...el.getElementsByTagName('*')]) { const h = x.getAttribute('hlink'); if (h && corr.has(h)) x.setAttribute('hlink', corr.get(h)); } return el; };
    for (const [e, nh] of daCopiare) {
      const c = riscrivi(doc.importNode(e, true));
      c.setAttribute('handle', nh);
      if (c.localName !== 'tag') c.setAttribute('id', nuovoId(c.localName, c.getAttribute('id')));
      sezione(doc, SEZ[c.localName][0]).appendChild(c);
      mappa.set(nh, c); originale.set(nh, cambio(e));
      nuovi[c.localName] = (nuovi[c.localName] || 0) + 1;
    }
    // 7. oggetti abbinati: si sommano le liste, si confrontano i campi
    const nuoveH = new Set(daCopiare.map(x => x[1])), famiglieToccate = new Set();
    for (const [h, e] of src) {
      const dh = corr.get(h); if (nuoveH.has(dh)) continue;
      const d = mappa.get(dh), tag = d.localName, s = riscrivi(doc.importNode(e, true));
      const cA = dataCampo.get(dh) || originale.get(dh) || 0, cN = cambio(e);
      let toccato = false; const persi = [];
      if (tag === 'person' && !figlio(d, 'name') && figlio(s, 'name')) { inserisciIn(d, figlio(s, 'name').cloneNode(true), s); toccato = true; }
      if (tag === 'tag') continue;
      for (const c of CAMPI[tag]) {
        const vuoto = v => c.k === 'gender' && v === 'U' ? '' : v;
        const va = vuoto(c.leggi(d)), vn = vuoto(c.leggi(s));
        if (va === vn || !vn) continue;
        const metti = () => {
          const contenitore = c.sotto ? figlio(d, 'name') : d, da = c.sotto ? figlio(s, 'name') : s;
          c.nodi(d).forEach(x => x.remove());
          c.nodi(s).forEach(x => inserisciIn(contenitore, x.cloneNode(true), da));
          toccato = true;
          if (tag === 'family') famiglieToccate.add(d);
        };
        if (!va) { metti(); continue; }
        const k = fi + '|' + h + '|' + c.k;
        const recente = cN > cA ? 'N' : 'A';                 // A = attuale, N = nuovo file
        const scelta = opz.auto ? recente : opz.scelte[k];
        const mostra = v => c.mostra ? c.mostra(v, mappa) : v;
        const x = { k, chi: etichetta(d, mappa), campo: c.nome, file: fonte.nome, attuale: mostra(va), nuovo: mostra(vn), dataA: cA, dataN: cN, recente, scelta };
        conflitti.push(x);
        if (scelta === 'N') { metti(); dataCampo.set(dh, cN); persi.push([c.nome, x.attuale, cA, x.nuovo, cN]); }
        else persi.push([c.nome, x.nuovo, cN, x.attuale, cA]);
      }
      // liste: tutto cio' che non e' un campo singolo
      const singoli = new Set(CAMPI[tag].filter(c => !c.sotto && c.k !== 'pname').flatMap(c => c.nodi(d).concat(c.nodi(s)).map(n => n.localName)));
      for (const n of figli(s)) {
        const t = n.localName;
        if (singoli.has(t) || /^date/.test(t) || (tag === 'person' && t === 'gender') || (tag === 'note' && t === 'style')) continue;
        if (tag === 'person' && t === 'name' && figli(s, 'name')[0] === n) {
          // nome principale: aggiungere citazioni e note proprie del nome
          const mio = figlio(d, 'name');
          for (const q of figli(n).filter(q => /ref$/.test(q.localName))) if (!figli(mio).some(y => impronta(y) === impronta(q))) { mio.appendChild(q.cloneNode(true)); toccato = true; }
          continue;
        }
        const h2 = n.getAttribute('hlink');
        if (figli(d, t).some(y => h2 ? y.getAttribute('hlink') === h2 : impronta(y) === impronta(n))) continue;
        inserisciIn(d, n, s); toccato = true;
        if (tag === 'family') famiglieToccate.add(d);
      }
      if (persi.length) {
        const righe = persi.map(([campo, prima, dp, adesso, da]) => `• ${campo}: ${dp <= da ? 'prima era' : 'nell’altro file era'} «${prima}» (modificato in data ${quando(dp)}); tenuto «${adesso}» (modificato in data ${quando(da)}).`);
        const t = `Unione con «${fonte.nome}» del ${quando(ora)}.\n${righe.join('\n')}`;
        if (tag === 'note') { const tx = figlio(d, 'text'); tx.textContent += '\n\n' + t; }
        else { const r = doc.createElementNS(ns, 'noteref'); r.setAttribute('hlink', creaNota(t, d.getAttribute('priv') === '1').getAttribute('handle')); inserisciIn(d, r, d); }
        toccato = true;
      }
      if (toccato) { d.setAttribute('change', ora); uniti[tag] = (uniti[tag] || 0) + 1; }
    }
    // 8. collegamenti inversi coerenti nelle famiglie cambiate
    const attesi = new Map([...famiglieToccate].map(f => [f.getAttribute('handle'), { parentin: new Set([rif(f, 'father'), rif(f, 'mother')].filter(Boolean)), childof: new Set(figli(f, 'childref').map(c => c.getAttribute('hlink'))) }]));
    if (attesi.size) {
      const manca = new Map();                               // persona -> [[tag, famiglia]]
      for (const [fh, v] of attesi) for (const tag of ['parentin', 'childof']) for (const ph of v[tag]) (manca.get(ph) || manca.set(ph, []).get(ph)).push([tag, fh]);
      for (const p of oggetti(doc, 'person')) {
        const ph = p.getAttribute('handle');
        for (const c of figli(p)) if ((c.localName === 'parentin' || c.localName === 'childof') && attesi.has(c.getAttribute('hlink')) && !attesi.get(c.getAttribute('hlink'))[c.localName].has(ph)) c.remove();
        for (const [tag, fh] of manca.get(ph) || []) if (!figli(p, tag).some(c => c.getAttribute('hlink') === fh)) { const n = doc.createElementNS(ns, tag); n.setAttribute('hlink', fh); inserisciIn(p, n, p); }
      }
    }
    for (const nome of ['bookmarks', 'namemaps', 'name-formats']) {
      const s = figlio(fonte.doc.documentElement, nome); if (!s) continue;
      const d = sezione(doc, nome), ci = new Set(figli(d).map(impronta));
      for (const x of figli(s)) { const c = riscrivi(doc.importNode(x, true)); if (!ci.has(impronta(c))) d.appendChild(c); }
    }
  });
  for (const p of oggetti(doc, 'person')) if (figli(p, 'childof').length > 1) avvisi.push(nomeDi(p) + ' (' + p.getAttribute('id') + ') risulta figlio/a in più famiglie: controlla i genitori.');
  return { conflitti, agganci, riepilogo, liberi, avvisi, nuovi, uniti, note: noteNuove.length };
}

return { fondi, NOME_TIPO };
})();
