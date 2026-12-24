/* ====================================================================================
   ALBERI GRAFICI (stile MyHeritage)
   Modi: 'nuclei' (antenati del centro + tutti i loro discendenti e partner)
         'antenati' (tavola genealogica orizzontale, da sinistra a destra)
         'discendenti' | 'tutto' (ogni persona, rami scollegati compresi)
   Le caselle tratteggiate sono "buchi": cliccandole si inserisce il parente mancante.
   ==================================================================================== */
const CW = 156, CH0 = 60, RIGA_NOME = 16;
let CH = CH0;                                  // le caselle si allungano se un nome va a capo più volte
const GAPX = 18, GAPP = 14, GAPY = 74;
const OPZ = { buchi: 'diretti', generazioni: 6, colori: true,
  su: 3, giu: 3, linea: 'tutte', fratelli: false, coniugi: true };      // vista su misura     // buchi: diretti | tutti | no
// preferenze di visualizzazione ricordate nel browser (nessun dato dell'albero)
function leggiOpzioni() {
  try {
    const o = JSON.parse(localStorage.getItem('albero-opzioni') || '{}');
    if (['diretti', 'tutti', 'no'].includes(o.buchi)) OPZ.buchi = o.buchi;
    if ([2, 3, 4, 5, 6, 8, 12, 40].includes(o.generazioni)) OPZ.generazioni = o.generazioni;
    if (typeof o.colori === 'boolean') OPZ.colori = o.colori;
    for (const k of ['su', 'giu']) if (Number.isInteger(o[k]) && o[k] >= 0 && o[k] <= 40) OPZ[k] = o[k];
    if (['tutte', 'paterna', 'materna'].includes(o.linea)) OPZ.linea = o.linea;
    for (const k of ['fratelli', 'coniugi']) if (typeof o[k] === 'boolean') OPZ[k] = o[k];
  } catch (e) { /* preferenze non disponibili */ }
}
function salvaOpzioni() { try { localStorage.setItem('albero-opzioni', JSON.stringify(OPZ)); } catch (e) {} }
leggiOpzioni();
let CENTRO = null, VB = null, ULTIMA_CHIAVE = '';

// ---------------------------------------------------------------- insiemi di persone
function antenatiSet(id, max) {
  const out = new Set([id]); let q = [id];
  for (let g = 0; g < max && q.length; g++) {
    const nq = [];
    for (const x of q) for (const p of parentsOf(x)) if (!out.has(p)) { out.add(p); nq.push(p); }
    q = nq;
  }
  return out;
}
function discendenti(set) {
  const q = [...set];
  while (q.length) for (const c of childrenOf(q.pop())) if (!set.has(c)) { set.add(c); q.push(c); }
  return set;
}
/** gruppi di persone collegate tra loro (per genitori, figli, partner, fratelli) */
function rami() {
  const visti = new Set(), out = [];
  for (const id of Object.keys(DB.people)) {
    if (visti.has(id)) continue;
    const ramo = [], q = [id]; visti.add(id);
    while (q.length) {
      const x = q.pop(); ramo.push(x);
      for (const y of [...parentsOf(x), ...childrenOf(x), ...spousesOf(x), ...siblingsOf(x)]) if (!visti.has(y)) { visti.add(y); q.push(y); }
    }
    out.push(ramo);
  }
  return out.sort((a, b) => b.length - a.length);
}

// ---------------------------------------------------------------- solo una parte dell'albero
function scegliRamo(c) {
  const vis = new Set([c]);
  const sali = (partenza, passo) => { let fronte = [c]; for (let g = 0; g < partenza && fronte.length; g++) { fronte = fronte.flatMap(x => passo(x, g)).filter(x => !vis.has(x)); fronte.forEach(x => vis.add(x)); } };
  sali(OPZ.su, (x, g) => {
    if (g || OPZ.linea === 'tutte') return parentsOf(x);
    const p = DB.people[x], f = p.fc.length ? F(p.fc[0]) : null, uno = f && (OPZ.linea === 'paterna' ? f.f : f.m);
    return uno ? [uno] : [];
  });
  sali(OPZ.giu, x => childrenOf(x));
  if (OPZ.fratelli) siblingsOf(c).forEach(s => vis.add(s));
  if (OPZ.coniugi) for (const id of [...vis]) spousesOf(id).forEach(s => vis.add(s));
  return vis;
}

// ---------------------------------------------------------------- grafo da disegnare
function costruisciGrafo(modo) {
  const c = CENTRO;
  const diretti = antenatiSet(c, 40);
  let vis;
  if (modo === 'tutto') vis = new Set(Object.keys(DB.people));
  else if (modo === 'misura') vis = scegliRamo(c);
  else {
    vis = modo === 'discendenti' ? new Set([c]) : antenatiSet(c, OPZ.generazioni);
    discendenti(vis);
    if (modo === 'nuclei') siblingsOf(c).forEach(s => vis.add(s)), discendenti(vis);
    for (const id of [...vis]) spousesOf(id).forEach(s => vis.add(s));
  }
  const nodi = new Map(), fam = [];
  for (const id of vis) nodi.set(id, { key: id, pid: id });
  altezzaSchede(vis);
  const fantasma = (dati) => { const key = 'g' + nodi.size; nodi.set(key, { key, ghost: dati }); return key; };
  for (const f of Object.values(DB.families)) {
    const genitori = [f.f, f.m].filter(x => x && vis.has(x)), ch = f.ch.filter(x => vis.has(x));
    const senzaVuoti = modo === 'discendenti' || modo === 'misura';
    if (modo === 'discendenti' && !genitori.length) continue;
    if (genitori.length + ch.length < 2 && !(genitori.length + ch.length === 1 && OPZ.buchi !== 'no' && f.ch.length)) continue;
    const par = genitori.slice();
    const vuoti = !f.f && !f.m;
    if (OPZ.buchi !== 'no' && ch.length && !senzaVuoti && (!vuoti || OPZ.buchi === 'tutti' || ch.some(x => diretti.has(x)))) {
      if (!f.f) par.unshift(fantasma({ fid: f.id, cid: ch[0], slot: 'father' }));
      if (!f.m) par.push(fantasma({ fid: f.id, cid: ch[0], slot: 'mother' }));
    }
    if (par.length + ch.length >= 2) fam.push({ id: f.id, par, ch, fuori: f.rel === 'Unmarried', nonBio: new Set(ch.filter(c => f.figli[c] && (f.figli[c].frel !== 'Birth' || f.figli[c].mrel !== 'Birth'))) });
  }
  if (OPZ.buchi !== 'no' && modo !== 'discendenti' && modo !== 'misura') {
    for (const id of vis) {
      if (DB.people[id].fc.length || !(OPZ.buchi === 'tutti' || diretti.has(id))) continue;
      fam.push({ id: null, par: [fantasma({ cid: id, slot: 'father' }), fantasma({ cid: id, slot: 'mother' })], ch: [id] });
    }
  }
  return { nodi, fam };
}

// ---------------------------------------------------------------- disposizione a livelli
/** posizioni piu' vicine possibile a quelle desiderate, senza sovrapposizioni, ordine fisso */
function senzaSovrapposizioni(desiderati, larghezze) {
  const off = []; let acc = 0;
  larghezze.forEach((w, i) => { if (i) acc += (larghezze[i - 1] + w) / 2 + GAPX; off.push(acc); });
  const blocchi = [];
  desiderati.forEach((d, i) => {
    let b = { s: d - off[i], n: 1 };
    while (blocchi.length && blocchi[blocchi.length - 1].s / blocchi[blocchi.length - 1].n >= b.s / b.n) { const a = blocchi.pop(); b = { s: a.s + b.s, n: a.n + b.n }; }
    blocchi.push(b);
  });
  const x = []; let i = 0;
  for (const b of blocchi) for (let k = 0; k < b.n; k++, i++) x.push(b.s / b.n + off[i]);
  return x;
}
const media = a => a.reduce((s, v) => s + v, 0) / a.length;

function disponiComponente(chiavi, nodi, fam) {
  const su = new Map(), giu = new Map();               // famiglia in cui sono figlio / genitore
  chiavi.forEach(k => { su.set(k, []); giu.set(k, []); });
  fam.forEach(f => { f.ch.forEach(k => su.get(k).push(f)); f.par.forEach(k => giu.get(k).push(f)); });

  // 1. generazione di ciascuno
  const gen = new Map([[chiavi[0], 0]]), q = [chiavi[0]];
  while (q.length) {
    const x = q.shift(), g = gen.get(x);
    const metti = (k, v) => { if (!gen.has(k)) { gen.set(k, v); q.push(k); } };
    su.get(x).forEach(f => { f.par.forEach(k => metti(k, g - 1)); f.ch.forEach(k => metti(k, g)); });
    giu.get(x).forEach(f => { f.par.forEach(k => metti(k, g)); f.ch.forEach(k => metti(k, g + 1)); });
  }
  for (let giro = 0; giro < 20; giro++) {
    let cambiato = false;
    for (const f of fam) {
      if (!gen.has((f.par[0] || f.ch[0]))) continue;
      const gp = f.par.length ? Math.max(...f.par.map(k => gen.get(k))) : null;
      if (gp == null) continue;
      f.par.forEach(k => { if (gen.get(k) !== gp && !su.get(k).length) { gen.set(k, gp); cambiato = true; } });
      f.ch.forEach(k => { if (gen.get(k) <= gp) { gen.set(k, gp + 1); cambiato = true; } });
    }
    if (!cambiato) break;
  }
  const min = Math.min(...gen.values());
  gen.forEach((v, k) => gen.set(k, v - min));

  // 2. ordine iniziale: visita in profondita' dall'alto, cosi' i rami restano vicini
  const ordine = new Map(); let n = 0;
  const visita = k => {
    if (ordine.has(k)) return;
    ordine.set(k, n++);
    giu.get(k).forEach(f => { f.par.forEach(p => { if (!ordine.has(p)) ordine.set(p, n++); }); f.ch.forEach(visita); });
  };
  chiavi.slice().sort((a, b) => gen.get(a) - gen.get(b)).forEach(visita);

  // 3. unita': i partner sullo stesso livello stanno affiancati
  const unita = new Map(), livelli = [];
  chiavi.slice().sort((a, b) => ordine.get(a) - ordine.get(b)).forEach(k => {
    if (unita.has(k)) return;
    const u = { m: [], g: gen.get(k), x: 0 }, pila = [k];
    while (pila.length) {
      const x = pila.shift(); if (unita.has(x)) continue;
      unita.set(x, u); u.m.push(x);
      giu.get(x).forEach(f => f.par.forEach(p => { if (!unita.has(p) && gen.get(p) === u.g) pila.push(p); }));
    }
    // padre a sinistra della madre; chi ha piu' partner sta al centro
    if (u.m.length === 2) { const f = giu.get(u.m[0]).find(f => f.par.includes(u.m[1])); if (f) u.m.sort((a, b) => f.par.indexOf(a) - f.par.indexOf(b)); }
    else if (u.m.length > 2) { const hub = u.m.shift(); u.m.splice(Math.floor(u.m.length / 2), 0, hub); }
    u.w = u.m.length * CW + (u.m.length - 1) * GAPP;
    (livelli[u.g] = livelli[u.g] || []).push(u);
  });
  const L = livelli.filter(Boolean);
  L.forEach(l => { let x = 0; l.forEach(u => { u.x = x + u.w / 2; x += u.w + GAPX; }); });
  const xDi = k => { const u = unita.get(k); return u.x - u.w / 2 + u.m.indexOf(k) * (CW + GAPP) + CW / 2; };

  // 4. si avvicinano genitori e figli, alternando discesa e salita
  function passata(l, verso, riordina) {
    const des = l.map(u => {
      const v = [];
      for (const k of u.m) {
        const off = xDi(k) - u.x;
        if (verso !== 'su') su.get(k).forEach(f => { if (f.par.length) v.push(media(f.par.map(xDi)) - (f.ch.length > 1 ? media(f.ch.map(xDi)) - xDi(k) : 0) - off); });
        if (verso !== 'giu') giu.get(k).forEach(f => { if (f.ch.length && f.par[0] === k) v.push(media(f.ch.map(xDi)) - (media(f.par.map(xDi)) - u.x)); });
      }
      return { u, d: v.length ? media(v) : u.x };
    });
    if (riordina) des.sort((a, b) => a.d - b.d);
    const xs = senzaSovrapposizioni(des.map(o => o.d), des.map(o => o.u.w));
    des.forEach((o, i) => { o.u.x = xs[i]; l[i] = o.u; });
  }
  for (let i = 0; i < 8; i++) {
    for (let g = 1; g < L.length; g++) passata(L[g], 'giu', i < 6);
    for (let g = L.length - 2; g >= 0; g--) passata(L[g], 'su', i < 4);
  }
  for (let g = 1; g < L.length; g++) passata(L[g], 'giu', false);
  for (let g = L.length - 2; g >= 0; g--) passata(L[g], 'su', false);

  const pos = new Map();
  chiavi.forEach(k => pos.set(k, { x: xDi(k) - CW / 2, y: gen.get(k) * (CH + GAPY) }));
  return pos;
}

function disponi(grafo) {
  const { nodi, fam } = grafo;
  const vicini = new Map([...nodi.keys()].map(k => [k, []]));
  fam.forEach(f => { const t = [...f.par, ...f.ch]; t.forEach(a => t.forEach(b => { if (a !== b) vicini.get(a).push(b); })); });
  const visti = new Set(), comp = [];
  for (const k of nodi.keys()) {
    if (visti.has(k)) continue;
    const c = [], q = [k]; visti.add(k);
    while (q.length) { const x = q.pop(); c.push(x); vicini.get(x).forEach(y => { if (!visti.has(y)) { visti.add(y); q.push(y); } }); }
    comp.push(c);
  }
  const haCentro = c => c.includes(CENTRO) ? 1 : 0;
  comp.sort((a, b) => haCentro(b) - haCentro(a) || b.length - a.length);
  const pos = new Map(), titoli = [];
  let dx = 0, dy = 0, altezzaRiga = 0;
  const maxRiga = Math.max(5000, Math.sqrt(nodi.size) * 700);
  comp.forEach((c, i) => {
    const set = new Set(c);
    const p = disponiComponente(c, nodi, fam.filter(f => set.has(f.par[0] || f.ch[0])));
    const xs = [...p.values()].map(v => v.x), ys = [...p.values()].map(v => v.y);
    const x0 = Math.min(...xs), w = Math.max(...xs) - x0 + CW, h = Math.max(...ys) + CH;
    if (dx && dx + w > maxRiga) { dx = 0; dy += altezzaRiga + 110; altezzaRiga = 0; }
    p.forEach((v, k) => pos.set(k, { x: v.x - x0 + dx, y: v.y + dy }));
    if (comp.length > 1) titoli.push({ x: dx, y: dy - 16, t: i === 0 && haCentro(c) ? 'Ramo di ' + fullName(P(CENTRO)) : 'Ramo scollegato · ' + c.filter(k => nodi.get(k).pid).length + ' persone' });
    dx += w + 90; altezzaRiga = Math.max(altezzaRiga, h);
  });
  return { pos, titoli };
}

/** tavola degli antenati, da sinistra (centro) a destra (avi) */
function disponiAntenati() {
  altezzaSchede(antenatiSet(CENTRO, OPZ.generazioni));
  const nodi = new Map(), fam = [], pos = new Map(), passoX = CW + 46, passoY = CH + 12;
  let riga = 0, n = 0;
  (function scendi(pid, ghost, gen, visti) {
    const key = 'n' + (n++);
    const nodo = { key, pid, ghost };
    nodi.set(key, nodo);
    let figliY = [];
    if (pid && gen < OPZ.generazioni && !visti.has(pid)) {
      const p = DB.people[pid], f = p.fc.length ? F(p.fc[0]) : null;
      const coppia = [];
      for (const slot of ['father', 'mother']) {
        const g = f && (slot === 'father' ? f.f : f.m);
        if (g) coppia.push(scendi(g, null, gen + 1, new Set([...visti, pid])));
        else if (OPZ.buchi !== 'no') coppia.push(scendi(null, { cid: pid, slot, fid: f && f.id }, gen + 1, visti));
      }
      if (coppia.length) { fam.push({ par: coppia.map(c => c.key), ch: [key] }); figliY = coppia.map(c => c.y); }
    }
    const y = figliY.length ? media(figliY) : (riga++) * passoY;
    pos.set(key, { x: gen * passoX, y });
    return { key, y };
  })(CENTRO, null, 0, new Set());
  return { grafo: { nodi, fam }, pos, titoli: [] };
}

// ---------------------------------------------------------------- disegno
const taglia = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s;
let METRO = null;
/** spezza il testo in righe che stanno nella casella; una parola troppo lunga si divide */
function aCapo(testo, largo, font) {
  METRO = METRO || document.createElement('canvas').getContext('2d');
  METRO.font = font || '600 13.5px ' + getComputedStyle(document.body).fontFamily;
  const sta = s => METRO.measureText(s).width <= largo, righe = [];
  let riga = '';
  for (let parola of String(testo).split(/\s+/).filter(Boolean)) {
    if (riga && sta(riga + ' ' + parola)) { riga += ' ' + parola; continue; }
    if (riga) righe.push(riga);
    while (!sta(parola) && parola.length > 2) {
      let n = parola.length - 1; while (n > 1 && !sta(parola.slice(0, n) + '-')) n--;
      righe.push(parola.slice(0, n) + '-'); parola = parola.slice(n);
    }
    riga = parola;
  }
  if (riga) righe.push(riga);
  return righe;
}
function righeNome(h, font) {
  const largo = CW - 26 - (ARCHIVIO.fotoProfilo(h) ? 42 : 0);
  return [...aCapo(h.vuota ? I18N.t('Sconosciuto/a') : (h.n || '?'), largo, font), ...aCapo(h.s || '', largo, font)];
}
function altezzaSchede(ids) {
  let max = 2;
  for (const id of ids) if (DB.people[id]) max = Math.max(max, righeNome(DB.people[id]).length);
  CH = CH0 + RIGA_NOME * (max - 2);
}

function scheda(nodo, p) {
  const { x, y } = p;
  if (nodo.ghost) {
    const et = nodo.ghost.slot === 'father' ? 'padre' : 'madre';
    return `<g class="ghost" data-ghost="${esc(JSON.stringify(nodo.ghost))}" transform="translate(${x},${y})" tabindex="0" role="button" aria-label="Aggiungi ${et} di ${esc(fullName(P(nodo.ghost.cid)))}">
      <rect width="${CW}" height="${CH}" rx="9"/><text x="${CW / 2}" y="${CH / 2 - 2}" class="piu">+</text><text x="${CW / 2}" y="${CH - 11}" class="gt">vuota · inserisci ${et}</text></g>`;
  }
  const h = P(nodo.pid), sel = nodo.pid === FOCUS && !deselezionato();
  const col = h.g === 'M' ? 'var(--m)' : h.g === 'F' ? 'var(--f)' : 'var(--u)';
  const nascosti = [...parentsOf(h.id), ...childrenOf(h.id), ...spousesOf(h.id), ...siblingsOf(h.id)].filter(r => !VISIBILI.has(r)).length;
  const dna = GEN.di(h.id);                   // con la linea genetica accesa i colori dei rami cedono il posto
  const tinta = dna == null ? RAMO_NODI.get(nodo.key) : null, attenua = dna == null && OPZ.colori && !deselezionato() && !sel && !tinta;
  const foto = ARCHIVIO.fotoProfilo(h);
  return `<g class="card-p${sel ? ' sel' : ''}${h.vuota ? ' vuota' : ''}${tinta ? ' inramo' : ''}${attenua ? ' fuoriramo' : ''}${dna == null || sel ? '' : dna ? ' dna' : ' fuoridna'}" data-p="${h.id}" transform="translate(${x},${y})" tabindex="0" role="button" aria-label="${esc(fullName(h))}">
    ${tinta && !sel ? `<rect class="alone-ramo" x="-4" y="-4" width="${CW + 8}" height="${CH + 8}" rx="12" style="stroke:${tinta}"/>` : ''}
    <rect class="bg" width="${CW}" height="${CH}" rx="9" style="stroke:${col}"/>
    <rect x="6" y="8" width="5" height="${CH - 16}" rx="2.5" fill="${col}"/>
    ${sel ? `<g class="etichetta" transform="translate(8,-9)"><rect width="96" height="15" rx="7.5"/><text x="48" y="11">✔ SELEZIONATO</text></g>` : ''}
    ${righeNome(h).map((r, i) => `<text x="18" y="${20 + RIGA_NOME * i}" class="nm" data-nt>${esc(r)}</text>`).join('')}
    ${foto ? `<image x="${CW - 44}" y="8" width="38" height="44" preserveAspectRatio="xMidYMid slice" href="${foto}"/>` : ''}
    <text x="18" y="${CH - 9}" class="an">${esc(taglia(anni(h), 24))}</text>
    ${dna && !sel && GEN.percentuali() ? `<g class="quota" transform="translate(${CW - 52},-9)" data-nt><rect width="48" height="16" rx="8"/><text x="24" y="12">${GEN.testo(dna)}</text></g>` : ''}
    ${nascosti ? `<g class="mini" data-centra="${h.id}" transform="translate(${CW - 14},${CH - 12})"><circle r="9"/><text y="4">⋯</text><title>Altri ${nascosti} parenti: centra qui</title></g>` : ''}
    ${sel ? `<g class="mini az" data-az="aggiungi" transform="translate(${CW / 2},${CH + 1})"><circle r="12"/><text y="5">+</text><title>Aggiungi parente</title></g>
      <g class="mini az" data-az="modifica" transform="translate(${CW - 8},4)"><circle r="11"/><text y="4">✎</text><title>Modifica</title></g>` : ''}
  </g>`;
}
const anni = p => {
  const a = p.b && p.b.y, m = p.d && p.d.y;
  const c = p.b && ['circa', 'prima', 'dopo'].includes(p.b.data.mod) ? p.b.data.mod[0] + '. ' : '';
  return a && m ? `${c}${a} – ${m}` : a ? `${c}n. ${a}${p.d ? ' †' : ''}` : m ? '† ' + m : p.d ? '†' : '';
};

// ---------------------------------------------------------------- linee e rami colorati
// colori leggibili su fondo chiaro e scuro (l'oro resta riservato alla persona selezionata)
const TINTE = ['#e4572e', '#2f7ff0', '#2ea44f', '#b04ad8', '#0fa3b1', '#d6336c', '#8c8a00', '#7a5cff'];
let ULTIMI_COLORI = [], RAMO_NODI = new Map();

/** due collegamenti che si toccano o si incrociano non devono avere lo stesso colore */
function assegnaTinte(voci) {
  const messe = [];
  for (const v of voci) {
    const vicine = messe.filter(m => m.box[0] <= v.box[2] + 8 && v.box[0] <= m.box[2] + 8 && m.box[1] <= v.box[3] + 8 && v.box[1] <= m.box[3] + 8);
    const usi = TINTE.map((t, i) => ({ t, n: vicine.filter(m => m.tinta === t).length, i }));
    const parti = messe.length % TINTE.length;
    usi.sort((a, b) => a.n - b.n || ((a.i - parti + TINTE.length) % TINTE.length) - ((b.i - parti + TINTE.length) % TINTE.length));
    v.tinta = usi[0].t;
    messe.push(v);
  }
  return messe;
}
/** disegna i collegamenti; con i colori: una tinta per famiglia, e in evidenza la discendenza del selezionato */
function linee(fam, pos, orizz, nodi) {
  const colora = OPZ.colori, scelto = colora && !deselezionato() ? FOCUS : null;
  const avi = scelto ? antenatiSet(scelto, 60) : new Set(), prole = scelto ? discendenti(new Set([scelto])) : new Set();
  const pid = k => nodi.get(k) && nodi.get(k).pid;
  const corsie = [];                                 // tratti orizzontali gia' occupati
  const voci = [];
  for (const f of fam) {
    const P_ = f.par.map(x => pos.get(x)), C = f.ch.map(x => pos.get(x));
    if (orizz) {
      const c = C[0], cx = c.x + CW, cy = c.y + CH / 2, mx = cx + 23;
      f.par.forEach((k, i) => {
        const p = P_[i], d = `M${cx},${cy}H${mx}V${p.y + CH / 2}H${p.x}`;
        const figlio = pid(f.ch[0]), gen = pid(k);
        voci.push({ base: [[d, '']], in: figlio && gen && ((avi.has(figlio) && avi.has(gen)) || (prole.has(figlio) && prole.has(gen))) ? [d] : [], chi: [k, ...f.ch], box: [cx, Math.min(cy, p.y + CH / 2), p.x, Math.max(cy, p.y + CH / 2)] });
      });
      continue;
    }
    const base = [];
    let ux = null, uy = null, unione = null;
    if (P_.length) {
      const ord = P_.slice().sort((a, b) => a.x - b.x);
      if (ord.length === 2) {
        const [a, b] = ord;
        if (Math.abs(b.x - a.x - CW - GAPP) < 2 && a.y === b.y) { ux = a.x + CW + GAPP / 2; uy = a.y + CH / 2; unione = `M${a.x + CW},${uy}H${b.x}`; base.push([unione, f.fuori ? 'tr' : '']); }
        else { uy = Math.max(a.y, b.y) + CH + 12; ux = (a.x + b.x + CW) / 2; unione = `M${a.x + CW / 2},${a.y + CH}V${uy}H${b.x + CW / 2}V${b.y + CH}`; base.push([unione, f.fuori ? 'tr' : '']); }
      } else { ux = ord[0].x + CW / 2; uy = ord[0].y + CH; }
    }
    let yb = null;
    const xs = C.map(c => c.x + CW / 2); if (ux != null) xs.push(ux);
    if (C.length) {
      // ogni famiglia ha la sua «corsia»: due barre sovrapposte non finiscono una sull'altra
      const y0 = P_.length ? Math.max(...P_.map(p => p.y)) + CH + GAPY / 2 : Math.min(...C.map(c => c.y)) - 24;
      const x0 = Math.min(...xs), x1 = Math.max(...xs);
      for (const salto of [0, -8, 8, -16, 16, -24, 24]) {
        yb = y0 + salto;
        if (!corsie.some(l => Math.abs(l.y - yb) < 6 && l.x0 <= x1 + 6 && x0 <= l.x1 + 6)) break;
      }
      corsie.push({ y: yb, x0, x1 });
      if (ux != null) base.push([`M${ux},${uy}V${yb}`, '']);
      base.push([`M${x0},${yb}H${x1}`, '']);
      C.forEach((c, i) => base.push([`M${c.x + CW / 2},${yb}V${c.y}`, f.nonBio && f.nonBio.has(f.ch[i]) ? 'tr' : '']));
    }
    // in evidenza: solo il percorso dai genitori ai figli che stanno nella linea del selezionato
    const dentro = [], chi = [];
    if (scelto) {
      f.ch.forEach((k, i) => {
        const c = C[i], figlio = pid(k);
        const su = figlio && avi.has(figlio), giu = figlio && figlio !== scelto && prole.has(figlio);
        const genitori = f.par.filter(g => pid(g) && (su ? avi.has(pid(g)) : giu && prole.has(pid(g))));
        if (!genitori.length) return;
        if (ux != null) dentro.push(`M${ux},${uy}V${yb}H${c.x + CW / 2}V${c.y}`); else dentro.push(`M${c.x + CW / 2},${yb}V${c.y}`);
        if (unione) dentro.push(unione);
        chi.push(k, ...genitori);
      });
    }
    if (!base.length) continue;
    const ys = [...P_.map(p => p.y + CH / 2), ...C.map(c => c.y)]; if (yb != null) ys.push(yb);
    voci.push({ base, in: dentro, chi, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] });
  }
  RAMO_NODI = new Map();
  if (!colora) { ULTIMI_COLORI = []; return `<g class="linee">${voci.map(v => v.base.map(([d, c]) => `<path class="${c}" d="${d}"/>`).join('')).join('')}</g>`; }
  // prima si colorano le linee in evidenza, cosi' tra loro sono sempre ben distinte
  assegnaTinte(voci.filter(v => v.in.length).concat(voci.filter(v => !v.in.length)));
  ULTIMI_COLORI = voci.map(v => ({ box: v.box, tinta: v.tinta, evidenza: !!v.in.length }));
  let sotto = '', sopra = '';
  for (const v of voci) {
    const sfondo = scelto ? ' tenue' : '';
    sotto += v.base.map(([d, c]) => `<path class="col${sfondo} ${c}" style="stroke:${v.tinta}" d="${d}"/>`).join('');
    // il bordo del colore dello sfondo «scavalca» le linee incrociate
    sopra += v.in.map(d => `<path class="alone" d="${d}"/><path class="forte" style="stroke:${v.tinta}" d="${d}"/>`).join('');
    v.chi.forEach(k => RAMO_NODI.set(k, v.tinta));
  }
  return `<g class="linee colorate">${sotto}${sopra}</g>`;
}

let VISIBILI = new Set(), LAYOUT = null;
function viewAlbero(modo) {
  if (!CENTRO || !DB.people[CENTRO]) CENTRO = ME;
  let l;
  if (modo === 'antenati') l = disponiAntenati();
  else { const grafo = costruisciGrafo(modo); l = Object.assign({ grafo }, disponi(grafo)); }
  const { nodi, fam } = l.grafo;
  VISIBILI = new Set([...nodi.values()].filter(n => n.pid).map(n => n.pid));
  const corpo = linee(fam, l.pos, modo === 'antenati', nodi)
    + l.titoli.map(t => `<text class="ramo" x="${t.x}" y="${t.y}">${esc(t.t)}</text>`).join('')
    + [...nodi.values()].map(n => scheda(n, l.pos.get(n.key))).join('');
  const xs = [...l.pos.values()].map(p => p.x), ys = [...l.pos.values()].map(p => p.y);
  const sel = deselezionato() ? null : [...nodi.values()].find(n => n.pid === FOCUS);
  LAYOUT = { x0: Math.min(...xs) - 40, y0: Math.min(...ys) - 50, x1: Math.max(...xs) + CW + 40, y1: Math.max(...ys) + CH + 40, sel: sel && l.pos.get(sel.key) };
  const titolo = { nuclei: 'Nuclei familiari di ', antenati: 'Antenati di ', discendenti: 'Discendenti di ', tutto: 'Albero completo, centro: ', misura: 'Ramo scelto di ' }[modo];
  return `<div class="card">
    <div class="panelhead"><div><h2>${deselezionato() && modo === 'tutto' ? 'Albero completo' : titolo + esc(fullName(P(CENTRO)))}</h2>
      ${deselezionato() ? '<div class="scelto nessuno">Nessuna persona selezionata: clicca una casella</div>' : `<div class="scelto">Hai selezionato: <b>${esc(fullName(P(FOCUS)))}</b></div>`}
      ${OPZ.colori && !deselezionato() ? '<div class="hint ramo-leg"><b>Linee spesse colorate</b>: da chi discende e chi discende dalla persona selezionata</div>' : ''}
      <div class="hint">${VISIBILI.size} persone di ${Object.keys(DB.people).length} · <span class="leg piena"></span> persona · <span class="leg vuota"></span> <b>casella vuota</b> da compilare · <b>doppio clic</b>: apre i rami · <b>tasto destro</b>: cambia parentela</div></div>
      <div class="opz">
        <label>Caselle vuote <select id="ob"><option value="diretti">antenati diretti</option><option value="tutti">tutti</option><option value="no">nascoste</option></select></label>
        <label class="chk2"><input type="checkbox" id="oc"${OPZ.colori ? ' checked' : ''}> Colora i rami</label>
        ${modo === 'misura' ? opzioniRamo() : `<label>Generazioni <select id="og">${[2, 3, 4, 5, 6, 8, 12, 40].map(n => `<option value="${n}">${n === 40 ? 'tutte' : n}</option>`).join('')}</select></label>`}
        ${deselezionato() ? '' : '<button class="btn" data-act="desel" title="Esc">✕ Deseleziona</button>'}
        <button class="btn" data-act="casa">★ Torna alla persona principale</button>
        <button class="btn" data-act="svg">Salva immagine</button>
      </div></div>
    <div class="stage" style="margin-top:8px">${modo !== 'tutto' && VISIBILI.size <= 2 && Object.keys(DB.people).length > VISIBILI.size ? `<div class="soli"><b>Questo ramo ha ${VISIBILI.size === 1 ? 'una sola persona' : 'solo 2 persone'}.</b> Le caselle tratteggiate sono <b>vuote</b>: servono a inserire i parenti. <button class="btn" data-act="desel">Vedi l'albero completo</button></div>` : ''}<svg id="alb" class="alb" preserveAspectRatio="xMidYMid meet">${corpo}</svg>
      <div class="zoom"><button data-z="in" aria-label="Ingrandisci">+</button><button data-z="out" aria-label="Riduci">−</button><button data-z="reset">Vedi tutto</button>${tastoPieno()}</div></div>
  </div>`;
}

function opzioniRamo() {
  const gen = (id, et) => `<label>${et} <select data-ramo="${id}">${[0, 1, 2, 3, 4, 5, 6, 8, 40].map(n => `<option value="${n}"${OPZ[id] === n ? ' selected' : ''}>${n === 40 ? 'tutte' : n}</option>`).join('')}</select></label>`;
  return `${gen('su', 'Generazioni sopra')}${gen('giu', 'Generazioni sotto')}
    <label>Linea <select data-ramo="linea">${[['tutte', 'entrambe'], ['paterna', 'solo paterna'], ['materna', 'solo materna']].map(([k, t]) => `<option value="${k}"${OPZ.linea === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
    <label class="chk2"><input type="checkbox" data-ramo="fratelli"${OPZ.fratelli ? ' checked' : ''}> Fratelli e sorelle</label>
    <label class="chk2"><input type="checkbox" data-ramo="coniugi"${OPZ.coniugi ? ' checked' : ''}> Coniugi e partner</label>`;
}
function afterAlbero(modo) {
  const svg = $('#alb'), L = LAYOUT;
  const r = svg.getBoundingClientRect(), w = r.width || 900, h = r.height || 600;
  const chiave = modo + CENTRO;
  const tutto = [L.x0, L.y0, Math.max(L.x1 - L.x0, 500), Math.max(L.y1 - L.y0, 300)];
  if (chiave !== ULTIMA_CHIAVE || !VB) {
    // si parte dalla persona selezionata a grandezza leggibile
    const p = L.sel;
    VB = p ? [p.x + CW / 2 - w / 2, p.y + CH / 2 - h * (modo === 'discendenti' ? .15 : .6), w, h] : tutto.slice();
    if (modo === 'antenati') VB = [L.x0, (L.y0 + L.y1) / 2 - h / 2, w, h];
    ULTIMA_CHIAVE = chiave;
  }
  const pz = panZoom(svg, VB.slice(), v => { VB = v.slice(); });
  $('.zoom').addEventListener('click', e => { const z = e.target.dataset.z; if (z === 'reset') pz.set(tutto); else if (z) pz[z](); });
  $('#ob').value = OPZ.buchi; if ($('#og')) $('#og').value = OPZ.generazioni;
  document.querySelectorAll('[data-ramo]').forEach(x => x.addEventListener('change', () => {
    const k = x.dataset.ramo; OPZ[k] = x.type === 'checkbox' ? x.checked : k === 'linea' ? x.value : +x.value;
    salvaOpzioni(); VB = null; render();
  }));
  $('#ob').addEventListener('change', e => { OPZ.buchi = e.target.value; salvaOpzioni(); render(); });
  $('#oc').addEventListener('change', e => { OPZ.colori = e.target.checked; salvaOpzioni(); render(); });
  if ($('#og')) $('#og').addEventListener('change', e => { OPZ.generazioni = +e.target.value; salvaOpzioni(); VB = null; render(); });
  svg.addEventListener('click', e => {
    const az = e.target.closest('[data-az]');
    if (az) { az.dataset.az === 'aggiungi' ? dlgAggiungi(FOCUS) : dlgPersona(FOCUS); return; }
    const c = e.target.closest('[data-centra]');
    if (c) { centra(c.dataset.centra); return; }
    const g = e.target.closest('[data-ghost]');
    if (g) { dlgBuco(JSON.parse(g.dataset.ghost)); return; }
    const p = e.target.closest('[data-p]');
    if (p) {
      // il secondo clic ravvicinato vale come doppio clic (il ridisegno rompe l'evento dblclick)
      const ora = Date.now();
      if (afterAlbero.ultimo && afterAlbero.ultimo.id === p.dataset.p && ora - afterAlbero.ultimo.t < 450) { centra(p.dataset.p); return; }
      afterAlbero.ultimo = { id: p.dataset.p, t: ora };
      select(p.dataset.p);
    }
  });
  svg.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-p],[data-ghost]')) e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
}
function centra(id) { DESEL = null; CENTRO = id; FOCUS = id; VB = null; ULTIMA_CHIAVE = ''; render(); }

/** esporta il disegno come file SVG autonomo */
async function salvaImmagine() {
  try {
    const L = LAYOUT, cs = getComputedStyle(document.documentElement), var_ = t => t.replace(/var\((--[a-z-]+)\)/g, (_, v) => cs.getPropertyValue(v).trim());
    const copia = $('#alb').cloneNode(true), w = L.x1 - L.x0, h = L.y1 - L.y0;
    copia.setAttribute('viewBox', `${L.x0} ${L.y0} ${w} ${h}`); copia.setAttribute('width', w); copia.setAttribute('height', h); copia.removeAttribute('style');
    // un foglio di stile aggiunto da un'estensione del browser può non essere leggibile: si salta
    const stile = [...document.styleSheets].flatMap(f => { try { return [...f.cssRules]; } catch (e) { return []; } }).map(r => r.cssText).filter(t => t.startsWith('.alb')).join('\n');
    const testa = document.createElementNS('http://www.w3.org/2000/svg', 'style'); testa.textContent = `svg{font-family:${getComputedStyle(document.body).fontFamily};fill:${cs.getPropertyValue('--ink')}}` + var_(stile);
    const fondo = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    for (const [k, v] of [['x', L.x0], ['y', L.y0], ['width', w], ['height', h], ['fill', cs.getPropertyValue('--bg').trim()]]) fondo.setAttribute(k, v);
    copia.prepend(testa, fondo);
    const svg = new Blob([var_(new XMLSerializer().serializeToString(copia))], { type: 'image/svg+xml' });
    const nome = 'albero_' + fullName(P(CENTRO)).replace(/[^\p{L}\p{N}]+/gu, '_');
    let blob = null;
    try {                                                 // immagine PNG, che si apre ovunque
      const url = URL.createObjectURL(svg), img = new Image();
      await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
      const k = Math.min(2, 8000 / w, 8000 / h, Math.sqrt(32e6 / (w * h))), tela = document.createElement('canvas');
      tela.width = Math.round(w * k); tela.height = Math.round(h * k); tela.getContext('2d').drawImage(img, 0, 0, tela.width, tela.height);
      blob = await new Promise(ok => tela.toBlob(ok, 'image/png'));
      URL.revokeObjectURL(url);
    } catch (e) { blob = null; }
    const file = nome + (blob ? '.png' : '.svg');
    scaricaBlob(blob || svg, file);
    setBanner('Immagine salvata tra i download: ' + file);
  } catch (e) { setBanner('Non riesco a salvare l’immagine: ' + e.message, true); }
}
