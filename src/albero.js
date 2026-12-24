/* ====================================================================================
   ALBERI GRAFICI (stile MyHeritage)
   Modi: 'nuclei' (antenati del centro + tutti i loro discendenti e partner)
         'antenati' (tavola genealogica orizzontale, da sinistra a destra)
         'discendenti' | 'tutto' (ogni persona, rami scollegati compresi)
   Le caselle tratteggiate sono "buchi": cliccandole si inserisce il parente mancante.
   ==================================================================================== */
const CW = 156, CH = 60, GAPX = 18, GAPP = 14, GAPY = 74;
const OPZ = { buchi: 'diretti', generazioni: 6 };     // buchi: diretti | tutti | no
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

// ---------------------------------------------------------------- grafo da disegnare
function costruisciGrafo(modo) {
  const c = CENTRO;
  const diretti = antenatiSet(c, 40);
  let vis;
  if (modo === 'tutto') vis = new Set(Object.keys(DB.people));
  else {
    vis = modo === 'discendenti' ? new Set([c]) : antenatiSet(c, OPZ.generazioni);
    discendenti(vis);
    if (modo === 'nuclei') siblingsOf(c).forEach(s => vis.add(s)), discendenti(vis);
    for (const id of [...vis]) spousesOf(id).forEach(s => vis.add(s));
  }
  const nodi = new Map(), fam = [];
  for (const id of vis) nodi.set(id, { key: id, pid: id });
  const fantasma = (dati) => { const key = 'g' + nodi.size; nodi.set(key, { key, ghost: dati }); return key; };
  for (const f of Object.values(DB.families)) {
    const genitori = [f.f, f.m].filter(x => x && vis.has(x)), ch = f.ch.filter(x => vis.has(x));
    if (modo === 'discendenti' && !genitori.length) continue;
    if (genitori.length + ch.length < 2 && !(genitori.length + ch.length === 1 && OPZ.buchi !== 'no' && f.ch.length)) continue;
    const par = genitori.slice();
    const vuoti = !f.f && !f.m;
    if (OPZ.buchi !== 'no' && ch.length && modo !== 'discendenti' && (!vuoti || OPZ.buchi === 'tutti' || ch.some(x => diretti.has(x)))) {
      if (!f.f) par.unshift(fantasma({ fid: f.id, cid: ch[0], slot: 'father' }));
      if (!f.m) par.push(fantasma({ fid: f.id, cid: ch[0], slot: 'mother' }));
    }
    if (par.length + ch.length >= 2) fam.push({ id: f.id, par, ch, fuori: f.rel === 'Unmarried', nonBio: new Set(ch.filter(c => f.figli[c] && (f.figli[c].frel !== 'Birth' || f.figli[c].mrel !== 'Birth'))) });
  }
  if (OPZ.buchi !== 'no' && modo !== 'discendenti') {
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

function scheda(nodo, p) {
  const { x, y } = p;
  if (nodo.ghost) {
    const et = nodo.ghost.slot === 'father' ? 'padre' : 'madre';
    return `<g class="ghost" data-ghost="${esc(JSON.stringify(nodo.ghost))}" transform="translate(${x},${y})" tabindex="0" role="button" aria-label="Aggiungi ${et} di ${esc(fullName(P(nodo.ghost.cid)))}">
      <rect width="${CW}" height="${CH}" rx="9"/><text x="${CW / 2}" y="${CH / 2 - 2}" class="piu">+</text><text x="${CW / 2}" y="${CH - 11}" class="gt">${et}</text></g>`;
  }
  const h = P(nodo.pid), sel = nodo.pid === FOCUS;
  const col = h.g === 'M' ? 'var(--m)' : h.g === 'F' ? 'var(--f)' : 'var(--u)';
  const nascosti = [...parentsOf(h.id), ...childrenOf(h.id), ...spousesOf(h.id), ...siblingsOf(h.id)].filter(r => !VISIBILI.has(r)).length;
  return `<g class="card-p${sel ? ' sel' : ''}${h.vuota ? ' vuota' : ''}" data-p="${h.id}" transform="translate(${x},${y})" tabindex="0" role="button" aria-label="${esc(fullName(h))}">
    <rect class="bg" width="${CW}" height="${CH}" rx="9" style="stroke:${col}"/>
    <rect x="6" y="8" width="5" height="${CH - 16}" rx="2.5" fill="${col}"/>
    <text x="18" y="20" class="nm">${esc(taglia(h.vuota ? 'Sconosciuto/a' : (h.n || '?'), 20))}</text>
    <text x="18" y="36" class="nm">${esc(taglia(h.s || '', 20))}</text>
    <text x="18" y="51" class="an">${esc(taglia(anni(h), 24))}</text>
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

function linee(fam, pos, orizz) {
  let s = '', k = 0;
  for (const f of fam) {
    const P_ = f.par.map(x => pos.get(x)), C = f.ch.map(x => pos.get(x));
    if (orizz) {
      const c = C[0], cx = c.x + CW, cy = c.y + CH / 2, mx = cx + 23;
      P_.forEach(p => { s += `<path d="M${cx},${cy}H${mx}V${p.y + CH / 2}H${p.x}"/>`; });
      continue;
    }
    const sfalsa = ((k++ % 5) - 2) * 6;
    let ux = null, uy = null;
    if (P_.length) {
      const ord = P_.slice().sort((a, b) => a.x - b.x);
      if (ord.length === 2) {
        const [a, b] = ord;
        if (Math.abs(b.x - a.x - CW - GAPP) < 2 && a.y === b.y) { ux = a.x + CW + GAPP / 2; uy = a.y + CH / 2; s += `<path class="${f.fuori ? 'tr' : ''}" d="M${a.x + CW},${uy}H${b.x}"/>`; }
        else { uy = Math.max(a.y, b.y) + CH + 12 + sfalsa / 2; ux = (a.x + b.x + CW) / 2; s += `<path class="${f.fuori ? 'tr' : ''}" d="M${a.x + CW / 2},${a.y + CH}V${uy}H${b.x + CW / 2}V${b.y + CH}"/>`; }
      } else { ux = ord[0].x + CW / 2; uy = ord[0].y + CH; }
    }
    if (!C.length) continue;
    const yb = (P_.length ? Math.max(...P_.map(p => p.y)) + CH + GAPY / 2 : Math.min(...C.map(c => c.y)) - 24) + sfalsa;
    const xs = C.map(c => c.x + CW / 2); if (ux != null) xs.push(ux);
    if (ux != null) s += `<path d="M${ux},${uy}V${yb}"/>`;
    s += `<path d="M${Math.min(...xs)},${yb}H${Math.max(...xs)}"/>`;
    C.forEach((c, i) => { s += `<path class="${f.nonBio && f.nonBio.has(f.ch[i]) ? 'tr' : ''}" d="M${c.x + CW / 2},${yb}V${c.y}"/>`; });
  }
  return `<g class="linee">${s}</g>`;
}

let VISIBILI = new Set(), LAYOUT = null;
function viewAlbero(modo) {
  if (!CENTRO || !DB.people[CENTRO]) CENTRO = ME;
  let l;
  if (modo === 'antenati') l = disponiAntenati();
  else { const grafo = costruisciGrafo(modo); l = Object.assign({ grafo }, disponi(grafo)); }
  const { nodi, fam } = l.grafo;
  VISIBILI = new Set([...nodi.values()].filter(n => n.pid).map(n => n.pid));
  const corpo = linee(fam, l.pos, modo === 'antenati')
    + l.titoli.map(t => `<text class="ramo" x="${t.x}" y="${t.y}">${esc(t.t)}</text>`).join('')
    + [...nodi.values()].map(n => scheda(n, l.pos.get(n.key))).join('');
  const xs = [...l.pos.values()].map(p => p.x), ys = [...l.pos.values()].map(p => p.y);
  const sel = [...nodi.values()].find(n => n.pid === FOCUS);
  LAYOUT = { x0: Math.min(...xs) - 40, y0: Math.min(...ys) - 50, x1: Math.max(...xs) + CW + 40, y1: Math.max(...ys) + CH + 40, sel: sel && l.pos.get(sel.key) };
  const titolo = { nuclei: 'Nuclei familiari di ', antenati: 'Antenati di ', discendenti: 'Discendenti di ', tutto: 'Albero completo, centro: ' }[modo];
  return `<div class="card">
    <div class="panelhead"><div><h2>${titolo}${esc(fullName(P(CENTRO)))}</h2>
      <div class="hint">${VISIBILI.size} persone di ${Object.keys(DB.people).length}. Clic: seleziona. Doppio clic o ⋯: centra. Casella tratteggiata: inserisce chi manca.</div></div>
      <div class="opz">
        <label>Caselle vuote <select id="ob"><option value="diretti">antenati diretti</option><option value="tutti">tutti</option><option value="no">nascoste</option></select></label>
        <label>Generazioni <select id="og">${[2, 3, 4, 5, 6, 8, 12, 40].map(n => `<option value="${n}">${n === 40 ? 'tutte' : n}</option>`).join('')}</select></label>
        <button class="btn" data-act="casa">★ Torna alla persona principale</button>
        <button class="btn" data-act="svg">Salva immagine</button>
      </div></div>
    <div class="stage" style="margin-top:8px"><svg id="alb" class="alb" preserveAspectRatio="xMidYMid meet">${corpo}</svg>
      <div class="zoom"><button data-z="in" aria-label="Ingrandisci">+</button><button data-z="out" aria-label="Riduci">−</button><button data-z="reset">Vedi tutto</button></div></div>
  </div>`;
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
  $('#ob').value = OPZ.buchi; $('#og').value = OPZ.generazioni;
  $('#ob').addEventListener('change', e => { OPZ.buchi = e.target.value; render(); });
  $('#og').addEventListener('change', e => { OPZ.generazioni = +e.target.value; VB = null; render(); });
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
function centra(id) { CENTRO = id; FOCUS = id; VB = null; ULTIMA_CHIAVE = ''; render(); }

/** esporta il disegno come file SVG autonomo */
function salvaSvg() {
  const L = LAYOUT, cs = getComputedStyle(document.documentElement);
  let s = new XMLSerializer().serializeToString($('#alb'));
  s = s.replace(/var\((--[a-z-]+)\)/g, (_, v) => cs.getPropertyValue(v).trim());
  const stile = [...document.styleSheets].flatMap(f => [...f.cssRules]).map(r => r.cssText).filter(t => t.startsWith('.alb')).join('\n')
    .replace(/var\((--[a-z-]+)\)/g, (_, v) => cs.getPropertyValue(v).trim());
  s = s.replace(/viewBox="[^"]*"/, `viewBox="${L.x0} ${L.y0} ${L.x1 - L.x0} ${L.y1 - L.y0}" width="${L.x1 - L.x0}" height="${L.y1 - L.y0}"`)
    .replace(/>/, `><style>${stile}</style><rect x="${L.x0}" y="${L.y0}" width="100%" height="100%" fill="${cs.getPropertyValue('--bg')}"/>`);
  scaricaBlob(new Blob([s], { type: 'image/svg+xml' }), 'albero_' + fullName(P(CENTRO)).replace(/\W+/g, '_') + '.svg');
}
