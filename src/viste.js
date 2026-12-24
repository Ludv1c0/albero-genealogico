/* Viste derivate dall'artifact di partenza (Albero genealogico.zip, app.js):
   parenti, ventaglio, gradi di parentela, linee di vita, luoghi, storie. */
let DB = null, ME = null, FOCUS = null, VIEW = 'nuclei';
let CALC = { a: null, b: null };
const $ = (s, r) => (r || document).querySelector(s);
const MESI = ['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'];

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const P = id => DB.people[id];
const F = id => DB.families[id];

function fullName(p, short) {
  if (!p) return '?';
  const n = [p.n, p.s].filter(Boolean).join(' ') || '(senza nome)';
  return short ? n : n;
}
function lifeSpan(p) {
  const by = p.b && p.b.y, dy = p.d && p.d.y;
  if (by && dy) return by + ' – ' + dy;
  if (by) return p.live ? 'nato/a nel ' + by : by + ' – ?';
  if (dy) return '? – ' + dy;
  return '';
}
function unaData(y, m, d) {
  if (y && m && d) return d + ' ' + MESI[m - 1] + ' ' + y;
  if (y && m) return MESI[m - 1] + ' ' + y;
  if (m && d) return d + ' ' + MESI[m - 1] + ' (anno ignoto)';
  return y ? String(y) : '';
}
function fmtDate(e) {
  if (!e) return '';
  const x = e.data, q = x.qual === 'estimated' ? ' (stimata)' : x.qual === 'calculated' ? ' (calcolata)' : '';
  if (x.mod === 'testo') return x.testo;
  const a = unaData(x.y, x.m, x.d);
  if (!a) return 'data non indicata';
  if (x.mod === 'tra') return 'tra ' + a + ' e ' + unaData(x.y2, x.m2, x.d2) + q;
  if (x.mod === 'dal') return 'dal ' + a + ' al ' + unaData(x.y2, x.m2, x.d2) + q;
  return (x.mod === 'esatta' ? '' : x.mod + ' ') + a + q;
}
function placeName(id) { return id && DB.places[id] ? DB.places[id].name : ''; }
function dotCls(p) { return p.g === 'M' ? 'M' : p.g === 'F' ? 'F' : 'U'; }
function chip(id, extra) {
  const p = P(id); if (!p) return '';
  return `<button class="chip${id === ME ? ' me' : ''}" data-go="${id}"><span class="dot ${dotCls(p)}"></span>${esc(fullName(p))}<i>${esc(extra || lifeSpan(p))}</i></button>`;
}
function sx(g, m, f, u) { return g === 'F' ? f : g === 'M' ? m : (u || m + '/' + f.slice(-1)); }

// ------------------------------------------------------------------ grafo
function parentsOf(id) {
  const out = [];
  for (const fid of P(id).fc) { const f = F(fid); if (f.f) out.push(f.f); if (f.m) out.push(f.m); }
  return [...new Set(out)];
}
function childrenOf(id) {
  const out = [];
  for (const fid of P(id).fs) out.push(...F(fid).ch);
  return [...new Set(out)];
}
function spousesOf(id) {
  const out = [];
  for (const fid of P(id).fs) { const f = F(fid); const o = f.f === id ? f.m : f.f; if (o) out.push(o); }
  return [...new Set(out)];
}
function siblingsOf(id) {
  const out = new Set();
  for (const fid of P(id).fc) for (const c of F(fid).ch) if (c !== id) out.add(c);
  return [...out];
}
/** genitori; per i fratelli senza genitori registrati usa un antenato "segnaposto" della famiglia */
function parentiOIgnoti(id) {
  if (id.startsWith('?')) return [];
  return [...parentsOf(id), ...P(id).fc.filter(f => !F(f).f && !F(f).m && F(f).ch.length > 1).map(f => '?' + f)];
}
function ancMap(id) {
  // BFS verso l'alto: distanza minima e "figlio da cui ci si arriva"
  const dist = new Map([[id, 0]]), prev = new Map();
  let q = [id];
  while (q.length) {
    const nq = [];
    for (const x of q) for (const p of parentiOIgnoti(x)) {
      if (!dist.has(p)) { dist.set(p, dist.get(x) + 1); prev.set(p, x); nq.push(p); }
    }
    q = nq;
  }
  return { dist, prev };
}
function bloodRel(a, b) {
  if (a === b) return { self: true, da: 0, db: 0, lca: a };
  const A = ancMap(a), B = ancMap(b);
  let best = null, cnt = 0;
  for (const [id, da] of A.dist) {
    if (!B.dist.has(id)) continue;
    const db = B.dist.get(id), s = da + db;
    if (!best || s < best.s || (s === best.s && Math.max(da, db) < Math.max(best.da, best.db))) { best = { lca: id, da, db, s }; cnt = 1; }
    else if (s === best.s && da === best.da) cnt++;
  }
  if (!best) return null;
  // fratellastri solo se hanno un genitore in comune MA non sono nella stessa famiglia
  best.half = (best.da === 1 && best.db === 1 && cnt === 1 && !P(a).fc.some(f => P(b).fc.includes(f)));
  best.A = A; best.B = B;
  return best;
}
function chain(map, from, to) { // percorso da 'from' fino all'antenato 'to' (prev: antenato -> figlio)
  const out = [to]; let x = to;
  while (x !== from) { x = map.prev.get(x); out.push(x); }
  return out.reverse();
}

// etichetta di B rispetto ad A
function labelOf(da, db, gB, half) {
  const g = gB;
  if (da === 0 && db === 0) return 'la stessa persona';
  if (da === 0) {
    if (db === 1) return sx(g, 'figlio', 'figlia');
    if (db === 2) return 'nipote (di nonno/a)';
    if (db === 3) return 'pronipote';
    if (db === 4) return 'bisnipote';
    if (db === 5) return 'trisnipote';
    return 'discendente di ' + db + 'ª generazione';
  }
  if (db === 0) {
    if (da === 1) return sx(g, 'padre', 'madre');
    if (da === 2) return sx(g, 'nonno', 'nonna');
    if (da === 3) return sx(g, 'bisnonno', 'bisnonna');
    if (da === 4) return sx(g, 'trisnonno', 'trisnonna');
    if (da === 5) return sx(g, 'quadrisnonno', 'quadrisnonna');
    return 'avo di ' + da + 'ª generazione';
  }
  if (da === 1 && db === 1) return half ? sx(g, 'fratellastro', 'sorellastra') : sx(g, 'fratello', 'sorella');
  if (da === 1) {
    if (db === 2) return 'nipote (di zio)';
    if (db === 3) return 'pronipote (collaterale)';
    return 'discendente collaterale di ' + db + 'ª generazione';
  }
  if (db === 1) {
    if (da === 2) return sx(g, 'zio', 'zia');
    if (da === 3) return sx(g, 'prozio', 'prozia');
    return sx(g, 'fratello', 'sorella') + ' di un avo di ' + (da - 1) + 'ª generazione';
  }
  const grado = Math.min(da, db) - 1, diff = Math.abs(da - db);
  let t = sx(g, 'cugino', 'cugina') + ' di ' + grado + '° grado';
  if (diff) t += ' (' + diff + (diff === 1 ? ' generazione ' : ' generazioni ') + (db > da ? 'più giovane' : 'più anziano/a') + ')';
  return t;
}
function civilDegree(r) { return r.da + r.db; }

// relazione completa (sangue, poi affinita')
function relate(a, b) {
  const bl = bloodRel(a, b);
  const nameA = fullName(P(a)), nameB = fullName(P(b));
  if (bl && bl.self) return { kind: 'self', text: 'Sono la stessa persona.', path: [a] };
  if (bl) {
    const lab = labelOf(bl.da, bl.db, P(b).g, bl.half);
    const up = chain(bl.A, a, bl.lca), down = chain(bl.B, b, bl.lca).reverse();
    return { kind: 'blood', bl, label: lab, text: `${nameB} è ${lab} di ${nameA}`, grado: civilDegree(bl),
      linea: (bl.da === 0 || bl.db === 0) ? 'retta' : 'collaterale', path: [...up, ...down.slice(1)].filter(i => !i.startsWith('?')), lca: bl.lca.startsWith('?') ? null : bl.lca };
  }
  const spA = spousesOf(a), spB = spousesOf(b);
  if (spA.includes(b)) return { kind: 'aff', label: sx(P(b).g, 'coniuge', 'coniuge'), text: `${nameB} è coniuge di ${nameA}`, path: [a, b] };
  for (const s of spA) {
    const r = bloodRel(s, b);
    if (r && !r.self) {
      let lab;
      if (r.da === 0 && r.db === 1) lab = sx(P(b).g, 'figliastro', 'figliastra');
      else if (r.da === 1 && r.db === 0) lab = sx(P(b).g, 'suocero', 'suocera');
      else if (r.da === 1 && r.db === 1) lab = sx(P(b).g, 'cognato', 'cognata');
      else lab = labelOf(r.da, r.db, P(b).g, r.half) + ' del coniuge';
      return { kind: 'aff', label: lab, text: `${nameB} è ${lab} di ${nameA}`, sub: `Affinità, tramite ${fullName(P(s))} (coniuge di ${nameA}).`, path: [a, s, b], via: s };
    }
  }
  for (const s of spB) {
    const r = bloodRel(a, s);
    if (r && !r.self) {
      let lab;
      if (r.da === 1 && r.db === 1) lab = sx(P(b).g, 'cognato', 'cognata');
      else if (r.da === 0 && r.db === 1) lab = sx(P(b).g, 'genero', 'nuora');
      else if (r.da === 1 && r.db === 0) lab = sx(P(b).g, 'patrigno', 'matrigna');
      else lab = sx(P(b).g, 'coniuge', 'coniuge') + ' di ' + labelOf(r.da, r.db, P(s).g, r.half);
      return { kind: 'aff', label: lab, text: `${nameB} è ${lab} di ${nameA}`, sub: `Affinità, tramite ${fullName(P(s))}, coniuge di ${nameB}.`, path: [a, s, b], via: s };
    }
  }
  return { kind: 'none', text: `Tra ${nameA} e ${nameB} non risulta alcun legame nei dati disponibili.`, path: [] };
}

// ------------------------------------------------------------------ ricerca (componente riusabile)
function searchBox(input, drop, onPick) {
  let items = [], idx = -1;
  function render() {
    const v = norm(input.value.trim());
    if (!v) { drop.hidden = true; return; }
    items = Object.values(DB.people).filter(p => norm([p.n, p.s, p.nick].join(' ')).includes(v)).slice(0, 8);
    idx = items.length ? 0 : -1;
    drop.innerHTML = items.length ? items.map((p, i) => `<button type="button" data-i="${i}" class="${i === 0 ? 'on' : ''}"><span class="dot ${dotCls(p)}"></span>${esc(fullName(p))}<small>${esc(lifeSpan(p))}</small></button>`).join('')
      : '<div style="padding:10px 14px;color:var(--mute)">Nessun risultato</div>';
    drop.hidden = false;
  }
  function pick(i) { const p = items[i]; if (!p) return; drop.hidden = true; input.value = ''; onPick(p.id); }
  input.addEventListener('input', render);
  input.addEventListener('focus', render);
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); pick(Math.max(idx, 0)); }
    else if (e.key === 'Escape') drop.hidden = true;
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); if (!items.length) return;
      idx = (idx + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      [...drop.children].forEach((c, i) => c.classList.toggle('on', i === idx));
    }
  });
  drop.addEventListener('mousedown', e => { const b = e.target.closest('button[data-i]'); if (b) { e.preventDefault(); pick(+b.dataset.i); } });
  input.addEventListener('blur', () => setTimeout(() => { drop.hidden = true; }, 120));
}

// ------------------------------------------------------------------ pan e zoom su SVG
function panZoom(svg, vb0, cambiata) {
  let vb = vb0.slice();
  const apply = () => { svg.setAttribute('viewBox', vb.join(' ')); if (cambiata) cambiata(vb); };
  apply();
  function zoom(f, cx, cy) {
    const w = vb[2] * f, h = vb[3] * f;
    vb = [cx - (cx - vb[0]) * f, cy - (cy - vb[1]) * f, w, h]; apply();
  }
  const pt = (e) => { const r = svg.getBoundingClientRect(); return [vb[0] + (e.clientX - r.left) / r.width * vb[2], vb[1] + (e.clientY - r.top) / r.height * vb[3]]; };
  svg.addEventListener('wheel', e => { e.preventDefault(); const [x, y] = pt(e); zoom(e.deltaY < 0 ? .85 : 1.18, x, y); }, { passive: false });
  let drag = null, moved = false, pizzico = 0;
  const dita = new Map();
  const distanza = () => { const [a, b] = [...dita.values()]; return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); };
  const lascia = e => { dita.delete(e.pointerId); if (dita.size < 2) pizzico = 0; };
  svg.addEventListener('pointerdown', e => { dita.set(e.pointerId, e); if (dita.size === 2) { pizzico = distanza(); drag = null; moved = true; } });
  svg.addEventListener('pointermove', e => {
    if (!dita.has(e.pointerId)) return;
    dita.set(e.pointerId, e);
    if (dita.size !== 2 || !pizzico) return;
    const d = distanza(), [a, b] = [...dita.values()];
    if (d > 0) { const [x, y] = pt({ clientX: (a.clientX + b.clientX) / 2, clientY: (a.clientY + b.clientY) / 2 }); zoom(pizzico / d, x, y); pizzico = d; }
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(n => svg.addEventListener(n, lascia));
  svg.addEventListener('pointerdown', e => { if (dita.size > 1 || e.button > 0) return; drag = { x: e.clientX, y: e.clientY, vb: vb.slice() }; moved = false; });
  svg.addEventListener('pointermove', e => {
    if (!drag) return;
    const r = svg.getBoundingClientRect(), dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
    if (moved) { vb = [drag.vb[0] - dx / r.width * vb[2], drag.vb[1] - dy / r.height * vb[3], vb[2], vb[3]]; apply(); }
  });
  const end = () => { drag = null; };
  svg.addEventListener('pointerup', end); svg.addEventListener('pointerleave', end);
  svg.addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
  return {
    in: () => zoom(.8, vb[0] + vb[2] / 2, vb[1] + vb[3] / 2),
    out: () => zoom(1.25, vb[0] + vb[2] / 2, vb[1] + vb[3] / 2),
    reset: () => { vb = vb0.slice(); apply(); },
    set: v => { vb = v.slice(); apply(); }
  };
}

// ------------------------------------------------------------------ VISTA: ventaglio
function arcPath(r0, r1, a0, a1) {
  const rad = d => d * Math.PI / 180, p = (r, a) => [r * Math.cos(rad(a)), r * Math.sin(rad(a))];
  const big = (a1 - a0) > 180 ? 1 : 0;
  const [x0, y0] = p(r1, a0), [x1, y1] = p(r1, a1), [x2, y2] = p(r0, a1), [x3, y3] = p(r0, a0);
  return `M${x0},${y0} A${r1},${r1} 0 ${big} 1 ${x1},${y1} L${x2},${y2} A${r0},${r0} 0 ${big} 0 ${x3},${y3} Z`;
}
function arcLine(r, a0, a1, rev) {
  const rad = d => d * Math.PI / 180;
  const s = rev ? a1 : a0, e = rev ? a0 : a1;
  const x0 = r * Math.cos(rad(s)), y0 = r * Math.sin(rad(s)), x1 = r * Math.cos(rad(e)), y1 = r * Math.sin(rad(e));
  return `M${x0},${y0} A${r},${r} 0 ${Math.abs(a1 - a0) > 180 ? 1 : 0} ${rev ? 0 : 1} ${x1},${y1}`;
}
const RINGS = [[0, 50], [50, 110], [110, 170], [170, 235], [235, 345], [345, 455], [455, 565]];

function viewFan() {
  const root = FOCUS;

  const slots = [], vuoti = []; // {id, gen, idx}
  (function walk(id, gen, idx) {
    slots.push({ id, gen, idx });
    if (gen >= 6) return;
    const par = P(id).fc.length ? F(P(id).fc[0]) : null;
    if (par && par.f) walk(par.f, gen + 1, idx * 2); else vuoti.push({ gh: { cid: id, slot: 'father', fid: par && par.id }, gen: gen + 1, idx: idx * 2 });
    if (par && par.m) walk(par.m, gen + 1, idx * 2 + 1); else vuoti.push({ gh: { cid: id, slot: 'mother', fid: par && par.id }, gen: gen + 1, idx: idx * 2 + 1 });
  })(root, 0, 0);
  const maxGen = Math.max(...slots.map(s => s.gen), ...(OPZ.buchi !== 'no' ? vuoti.map(s => s.gen) : [0]));
  const R = RINGS[Math.min(maxGen, 6)][1] + 14;
  let svg = '', defs = '';
  slots.forEach(s => {
    const p = P(s.id);
    if (s.gen === 0) {
      svg += `<g class="center" data-go="${s.id}" style="cursor:pointer"><circle r="50" fill="var(--gold)"/><text text-anchor="middle" class="fantx" style="fill:var(--gold-ink)" font-size="12" font-weight="700" y="-3">${esc((p.n || '').split(' ')[0])}</text><text text-anchor="middle" class="fantx" style="fill:var(--gold-ink)" font-size="12" y="12">${esc(p.s || '')}</text></g>`;
      return;
    }
    const n = 2 ** s.gen, step = 360 / n, a0 = -90 + s.idx * step + .25, a1 = -90 + (s.idx + 1) * step - .25;
    const [r0, r1] = RINGS[s.gen], mid = (r0 + r1) / 2, ac = (a0 + a1) / 2;
    const cls = p.g === 'M' ? 'arcM' : p.g === 'F' ? 'arcF' : 'arcU';
    const op = Math.max(.28, .62 - s.gen * .06);
    svg += `<path class="arc ${cls}" data-go="${s.id}" d="${arcPath(r0, r1, a0, a1)}" fill-opacity="${op}"><title>${esc(fullName(p) + ' ' + lifeSpan(p))}</title></path>`;
    const given = p.n || '', sur = p.s || '', yrs = lifeSpan(p);
    if (s.gen <= 3) {
      const fs = s.gen === 1 ? 15 : s.gen === 2 ? 13 : 11;
      const arcLen = (a1 - a0) * Math.PI / 180 * mid;
      const maxc = Math.floor(arcLen / (fs * .55));
      const bottom = Math.sin(ac * Math.PI / 180) > 0;
      const gap = fs * 1.15;
      const lines = [given, sur, s.gen <= 2 ? yrs : ''].filter(Boolean);
      lines.forEach((t, i) => {
        // linea i dall'alto verso il basso (per chi legge)
        const off = (i - (lines.length - 1) / 2) * gap;
        const rLine = bottom ? mid + off : mid - off;
        const rBase = bottom ? rLine + fs * .33 : rLine - fs * .33;
        const id = `tp${s.gen}_${s.idx}_${i}`;
        defs += `<path id="${id}" d="${arcLine(rBase, a0, a1, bottom)}"/>`;
        const tx = t.length > maxc ? t.slice(0, Math.max(1, maxc - 1)) + '…' : t;
        svg += `<text class="fantx" font-size="${fs}" font-weight="${i === 0 ? 600 : 400}" opacity="${i === 2 ? .75 : 1}"><textPath href="#${id}" startOffset="50%" text-anchor="middle">${esc(tx)}</textPath></text>`;
      });
    } else {
      const fs = s.gen === 6 ? 9.5 : 11;
      const len = r1 - r0 - 12, maxc = Math.floor(len / (fs * .52));
      const flip = Math.cos(ac * Math.PI / 180) < 0;
      const deg = flip ? ac + 180 : ac, rr = flip ? -mid : mid;
      const t1 = given.length > maxc ? given.slice(0, maxc - 1) + '…' : given;
      const t2 = sur.length > maxc ? sur.slice(0, maxc - 1) + '…' : sur;
      const arcW = (a1 - a0) * Math.PI / 180 * mid;
      const two = arcW > fs * 2.6 && sur;
      svg += `<g transform="rotate(${deg}) translate(${rr},0)" class="fantx" font-size="${fs}" text-anchor="middle">` +
        `<text y="${two ? -fs * .3 : fs * .35}" font-weight="600">${esc(t1)}</text>${two ? `<text y="${fs * .95}">${esc(t2)}</text>` : ''}</g>`;
    }
  });
  // settori vuoti con il "+": si inserisce l'antenato mancante
  if (OPZ.buchi !== 'no') vuoti.forEach(s => {
    const step = 360 / 2 ** s.gen, a0 = -90 + s.idx * step + .25, a1 = -90 + (s.idx + 1) * step - .25;
    const [r0, r1] = RINGS[s.gen], mid = (r0 + r1) / 2, ac = (a0 + a1) / 2 * Math.PI / 180;
    svg += `<g class="arco-vuoto" data-ghost="${esc(JSON.stringify(s.gh))}"><path d="${arcPath(r0, r1, a0, a1)}"><title>Aggiungi ${s.gh.slot === 'father' ? 'padre' : 'madre'} di ${esc(fullName(P(s.gh.cid)))}</title></path><text x="${mid * Math.cos(ac)}" y="${mid * Math.sin(ac) + 5}" text-anchor="middle">+</text></g>`;
  });
  const hasAnc = slots.length > 1;
  return `
  <div class="card">
    <div class="panelhead"><div><h2>Ventaglio degli avi</h2><div class="hint">Antenati di ${esc(fullName(P(root)))}: il lato paterno parte a destra, quello materno a sinistra. Tocca un settore per spostare il centro.</div></div></div>
    <div class="stage" style="margin-top:8px">
      <svg id="fansvg" role="img" aria-label="Ventaglio genealogico" preserveAspectRatio="xMidYMid meet"><defs>${defs}</defs>${svg}</svg>
      <div class="zoom"><button data-z="in" aria-label="Ingrandisci">+</button><button data-z="out" aria-label="Riduci">−</button><button data-z="reset">Adatta</button>${tastoPieno()}</div>
    </div>
    ${hasAnc ? '' : '<div class="sec note">Per questa persona nei dati non risultano genitori: scegli un\'altra persona o apri la scheda Parenti.</div>'}
  </div>`;
}
// ---------------------------------------------------------------- albero a tutto schermo
let PIENO = false;
const tastoPieno = () => `<button data-pieno aria-pressed="${PIENO}">${PIENO ? '✕ Esci da schermo intero' : '⛶ Schermo intero'}</button>`;
function schermoIntero(v) {
  if (PIENO === v) return;
  PIENO = v;
  // dove il browser lo consente si nasconde anche la sua cornice; altrove (iPhone) basta il riquadro a tutta pagina
  const r = document.documentElement;
  try {
    if (v && r.requestFullscreen) r.requestFullscreen().catch(() => {});
    else if (!v && document.fullscreenElement) document.exitFullscreen().catch(() => {});
  } catch (e) { /* resta il riquadro a tutta pagina */ }
  VB = null; ULTIMA_CHIAVE = ''; render();
}
document.addEventListener('click', e => { if (e.target.closest('[data-pieno]')) schermoIntero(!PIENO); });
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) schermoIntero(false); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && PIENO && $('#dlg').hidden && !document.getElementById('ctx')) { e.preventDefault(); e.stopImmediatePropagation(); schermoIntero(false); }
}, true);

function afterFan() {
  const svg = $('#fansvg'); if (!svg) return;
  const slots = svg.querySelectorAll('.arc').length;
  let maxR = 130;
  svg.querySelectorAll('.arc,.arco-vuoto path').forEach(a => { /* raggio massimo dalla bbox */ const b = a.getBBox(); maxR = Math.max(maxR, Math.abs(b.x), Math.abs(b.y), Math.abs(b.x + b.width), Math.abs(b.y + b.height)); });
  const R = maxR + 12;
  const pz = panZoom(svg, [-R, -R, 2 * R, 2 * R]);
  $('.zoom').addEventListener('click', e => { const z = e.target.dataset.z; if (z) pz[z](); });
  svg.addEventListener('click', e => { const g = e.target.closest('[data-ghost]'); if (g) dlgBuco(JSON.parse(g.dataset.ghost)); });
}

// ------------------------------------------------------------------ VISTA: parenti
function groupBlock(title, ids, withLabel) {
  if (!ids.length) return '';
  return `<div class="grp"><h3>${esc(title)}</h3><div class="chips">${ids.map(i => chip(i)).join('')}</div></div>`;
}
function viewRel() {
  const id = FOCUS, p = P(id);
  const par = parentsOf(id);
  const gp = [...new Set(par.flatMap(parentsOf))];
  const ggp = [...new Set(gp.flatMap(parentsOf))];
  const sib = siblingsOf(id);
  const unc = [...new Set(par.flatMap(siblingsOf))];
  const cug = [...new Set(unc.flatMap(childrenOf))];
  const nip = [...new Set(sib.flatMap(childrenOf))];
  const kids = childrenOf(id);
  const gk = [...new Set(kids.flatMap(childrenOf))];
  const sp = spousesOf(id);
  const spFam = p.fs.map(fid => {
    const f = F(fid), o = f.f === id ? f.m : f.f;
    const ev = f.evd.find(e => e.t === 1);
    return `<div class="grp"><h3>${o ? 'Con ' + esc(fullName(P(o))) : 'Famiglia senza altro genitore'}${ev && ev.y ? ' · matrimonio ' + ev.y : ''}</h3><div class="chips">${o ? chip(o) : ''}${f.ch.map(c => chip(c)).join('') || '<span class="note">Nessun figlio registrato.</span>'}</div></div>`;
  }).join('');
  return `
  <div class="card sec">
    <h2>Intorno a ${esc(fullName(p))}</h2>
    <p class="lead">Le persone più vicine, raggruppate per grado. Un tocco su un nome sposta qui il centro.</p>
    ${groupBlock('Bisnonni', ggp)}
    ${groupBlock('Nonni', gp)}
    ${groupBlock('Genitori', par)}
    ${groupBlock('Zii', unc)}
    ${groupBlock('Fratelli e sorelle', sib)}
    ${groupBlock('Cugini', cug)}
    ${groupBlock('Nipoti (figli di fratelli)', nip)}
    ${spFam || (sp.length ? '' : '')}
    ${groupBlock('Nipoti (figli dei figli)', gk)}
    ${!par.length && !sib.length && !kids.length && !sp.length ? '<p class="note">Per questa persona i dati non riportano alcun legame.</p>' : ''}
  </div>`;
}

// ------------------------------------------------------------------ VISTA: calcolatore
function viewCalc() {
  const a = CALC.a || ME;
  let b = CALC.b || FOCUS;
  if (b === a) { // esempio di partenza: il parente piu' lontano per sangue
    let far = null;
    for (const id of Object.keys(DB.people)) { const x = bloodRel(a, id); if (x && !x.self && (!far || x.da + x.db > far.g)) far = { id, g: x.da + x.db }; }
    if (far) b = far.id;
  }
  const r = relate(a, b);
  let pathHtml = '';
  if (r.path && r.path.length > 1) {
    pathHtml = '<div class="path">' + r.path.map((id, i) =>
      (i ? '<span class="arrow">→</span>' : '') + chip(id).replace('class="chip', `class="chip${r.lca === id ? ' lca' : ''}`)).join('') + '</div>' +
      (r.lca ? `<div class="note" style="margin-top:8px">Antenato comune più vicino: ${esc(fullName(P(r.lca)))}.</div>` : '');
  }
  const sub = r.kind === 'blood' ? `Parentela per sangue, in linea ${r.linea}. Grado civile (art. 76 c.c.): ${r.grado}°.${r.bl.half ? '\nUn solo genitore in comune.' : ''}` : (r.sub || '');
  // elenco di tutti i parenti di A
  const rows = [];
  for (const id of Object.keys(DB.people)) {
    if (id === a) continue;
    const x = bloodRel(a, id);
    if (x) rows.push({ id, x, lab: labelOf(x.da, x.db, P(id).g, x.half), gr: x.da + x.db });
  }
  rows.sort((m, n) => m.gr - n.gr || m.x.da - n.x.da || fullName(P(m.id)).localeCompare(fullName(P(n.id))));
  const byG = {};
  rows.forEach(r2 => { (byG[r2.gr] = byG[r2.gr] || []).push(r2); });
  const tbl = Object.keys(byG).map(g => `<tr><td><b>${g}°</b></td><td><div class="chips">${byG[g].map(r2 => `<button class="chip" data-go="${r2.id}"><span class="dot ${dotCls(P(r2.id))}"></span>${esc(fullName(P(r2.id)))}<i>${esc(r2.lab)}</i></button>`).join('')}</div></td></tr>`).join('');
  return `
  <div class="card">
    <div class="sec" style="padding-bottom:6px"><h2>Gradi di parentela</h2><p class="lead">Scegli due persone: l'app trova l'antenato comune e dice che parentela le lega, con il grado civile.</p></div>
    <div class="calcgrid">
      <div><label for="ca">Persona A</label><div class="pick"><input id="ca" placeholder="${esc(fullName(P(a)))}" autocomplete="off"><div class="drop" id="cad" hidden></div></div></div>
      <div><label for="cb">Persona B</label><div class="pick"><input id="cb" placeholder="${esc(fullName(P(b)))}" autocomplete="off"><div class="drop" id="cbd" hidden></div></div></div>
    </div>
    <div class="verdict"><p>${esc(r.text)}</p>${sub ? `<small>${esc(sub)}</small>` : ''}${pathHtml}</div>
    <div class="sec"><h2 style="font-size:17px">Tutti i parenti di ${esc(fullName(P(a)))}</h2><p class="lead">Divisi per grado civile di parentela.</p>
      <div class="scroll" style="max-height:60vh"><table class="rl"><thead><tr><th style="width:56px">Grado</th><th>Persone</th></tr></thead><tbody>${tbl}</tbody></table></div></div>
  </div>`;
}
function afterCalc() {
  searchBox($('#ca'), $('#cad'), id => { CALC.a = id; render(); });
  searchBox($('#cb'), $('#cbd'), id => { CALC.b = id; render(); });
}

// ------------------------------------------------------------------ VISTA: linee di vita
function viewLife() {
  const NOW = new Date().getFullYear();
  const list = Object.values(DB.people).map(p => {
    const by = p.b && p.b.y, dy = p.d && p.d.y;
    if (!by && !dy) return null;
    const start = by || dy - 70, end = dy || (p.live ? NOW : Math.min(NOW, start + 70));
    return { p, start, end, estS: !by, estE: !dy && !p.live };
  }).filter(Boolean).sort((a, b) => a.start - b.start || a.end - b.end);
  if (!list.length) return '<div class="card sec"><h2>Linee di vita</h2><p class="note">Nei dati non ci sono date di nascita o morte utilizzabili.</p></div>';
  const y0 = Math.floor(Math.min(...list.map(x => x.start)) / 10) * 10, y1 = NOW + 4;
  const W = 900, L = 170, RW = W - L - 16, rowH = 17, H = list.length * rowH + 34;
  const X = y => L + (y - y0) / (y1 - y0) * RW;
  let s = '';
  for (let y = Math.ceil(y0 / 10) * 10; y <= y1; y += 10) s += `<line x1="${X(y)}" x2="${X(y)}" y1="22" y2="${H}" stroke="var(--line)" stroke-width="${y % 50 === 0 ? 1 : .5}"/>` + (y % 20 === 0 ? `<text x="${X(y)}" y="14" text-anchor="middle" font-size="11" fill="var(--mute)">${y}</text>` : '');
  list.forEach((it, i) => {
    const y = 30 + i * rowH, col = it.p.g === 'M' ? 'var(--m)' : it.p.g === 'F' ? 'var(--f)' : 'var(--u)';
    s += `<g class="mapnode" data-go="${it.p.id}"><rect x="0" y="${y - 4}" width="${W}" height="${rowH}" fill="transparent"/>` +
      `<text x="${L - 8}" y="${y + 8}" text-anchor="end" font-size="11.5" fill="var(--ink)">${esc((fullName(it.p)).slice(0, 28))}</text>` +
      `<rect x="${X(it.start)}" y="${y}" width="${Math.max(3, X(it.end) - X(it.start))}" height="10" rx="5" fill="${col}" opacity="${it.estS || it.estE ? .35 : .85}"><title>${esc(fullName(it.p) + ' ' + lifeSpan(it.p))}</title></rect></g>`;
  });
  return `<div class="card"><div class="sec" style="padding-bottom:0"><h2>Linee di vita</h2><p class="lead">Ogni barra va dalla nascita alla morte, o a oggi per chi è vivo. Le barre sfumate hanno una delle due date mancante.</p>
    <div class="legend"><span><span class="dot M"></span> uomini</span><span><span class="dot F"></span> donne</span></div></div>
    <div class="scroll lifewrap" style="padding:8px 8px 16px"><svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Linee di vita">${s}</svg></div></div>`;
}

// ------------------------------------------------------------------ VISTA: luoghi
function mergedPlaces() {
  const byKey = {};
  for (const pl of Object.values(DB.places)) {
    const k = norm(pl.name);
    (byKey[k] = byKey[k] || { name: pl.name, lat: pl.lat, lon: pl.lon, ids: [] }).ids.push(pl.id);
  }
  return Object.values(byKey);
}
function viewMap() {
  const places = mergedPlaces();
  places.forEach(pl => {
    pl.evs = [];
    for (const p of Object.values(DB.people)) for (const e of p.ev) if (e.p && pl.ids.includes(e.p)) pl.evs.push({ p, e });
  });
  const geo = places.filter(p => p.lat != null);
  let svg = '';
  if (geo.length) {
    const lats = geo.map(p => p.lat), lons = geo.map(p => p.lon);
    const la0 = Math.min(...lats) - 1, la1 = Math.max(...lats) + 1, lo0 = Math.min(...lons) - 1.5, lo1 = Math.max(...lons) + 1.5;
    const k = Math.cos((la0 + la1) / 2 * Math.PI / 180), W = 760, H = Math.min(620, W * (la1 - la0) / ((lo1 - lo0) * k) || 400);
    const X = lo => 20 + (lo - lo0) / (lo1 - lo0) * (W - 40), Y = la => 20 + (la1 - la) / (la1 - la0) * (H - 40);
    let g = '';
    for (let la = Math.ceil(la0); la <= la1; la++) g += `<line x1="0" x2="${W}" y1="${Y(la)}" y2="${Y(la)}" stroke="var(--line)" stroke-dasharray="3 5"/>`;
    for (let lo = Math.ceil(lo0); lo <= lo1; lo += 2) g += `<line y1="0" y2="${H}" x1="${X(lo)}" x2="${X(lo)}" stroke="var(--line)" stroke-dasharray="3 5"/>`;
    const cl = [];
    geo.slice().sort((a, b) => b.evs.length - a.evs.length).forEach(pl => {
      const c = cl.find(c => Math.hypot(X(c.lon) - X(pl.lon), Y(c.lat) - Y(pl.lat)) < 24);
      if (c) { c.items.push(pl); c.n += pl.evs.length; } else cl.push({ lon: pl.lon, lat: pl.lat, items: [pl], n: pl.evs.length });
    });
    const dots = cl.map(c => {
      const rr = 6 + Math.min(10, c.n * 1.4), nm = c.items[0].name.replace(/ \(.*\)/, '');
      const label = nm + (c.items.length > 1 ? ' e dintorni' : '');
      return `<g class="mapnode" data-place="${esc(c.items[0].name)}"><circle cx="${X(c.lon)}" cy="${Y(c.lat)}" r="${rr}" fill="var(--gold)" fill-opacity=".8" stroke="var(--panel)" stroke-width="2"/><text x="${X(c.lon) + rr + 6}" y="${Y(c.lat) + 4}" font-size="12.5" fill="var(--ink)">${esc(label)}</text><title>${esc(c.items.map(i => i.name).join(', '))}</title></g>`;
    }).join('');
    svg = `<div class="stage" style="margin:0 18px"><svg viewBox="0 0 ${W} ${H}" style="height:auto;max-height:70vh;cursor:default" role="img" aria-label="Luoghi della famiglia">${g}${dots}</svg></div><p class="note" style="margin:6px 18px 0">Posizioni approssimate dei luoghi nei dati; la mappa non ha sfondo geografico. Il raggio cresce con il numero di eventi.</p>`;
  }
  const list = places.slice().sort((a, b) => b.evs.length - a.evs.length || a.name.localeCompare(b.name)).map(pl => `
    <details id="pl-${esc(norm(pl.name).replace(/[^a-z0-9]+/g, '-'))}"><summary>${esc(pl.name)} <span class="note">· ${pl.evs.length} ${pl.evs.length === 1 ? 'evento' : 'eventi'}</span></summary>
    <div style="padding:8px 0;display:grid;gap:6px">${pl.evs.map(x => `<div><button class="chip" data-go="${x.p.id}"><span class="dot ${dotCls(x.p)}"></span>${esc(fullName(x.p))}<i>${esc(x.e.tn + ' · ' + fmtDate(x.e))}</i></button></div>`).join('') || '<span class="note">Nessun evento collegato.</span>'}</div></details>`).join('');
  return `<div class="card"><div class="sec" style="padding-bottom:10px"><h2>Luoghi</h2><p class="lead">Dove sono nati, vissuti e morti i parenti.</p></div>${svg}<div class="placelist" style="margin-top:14px">${list}</div></div>`;
}

// ------------------------------------------------------------------ VISTA: storie
function storyList() {
  const out = [];
  for (const p of Object.values(DB.people)) {
    for (const e of p.ev) { const d = e.desc.trim(); if (d) out.push({ p, e, d }); }
    for (const n of p.note) if (n.testo.trim()) out.push({ p, e: { tn: 'Nota', data: { mod: 'testo', testo: 'nota' } }, d: n.testo.trim() });
  }
  return out.sort((a, b) => (a.e.y || 9999) - (b.e.y || 9999));
}
function viewStory() {
  const st = storyList();
  return `<div class="card"><div class="sec" style="padding-bottom:6px"><h2>Storie di famiglia</h2><p class="lead">Le note scritte sugli eventi dell'albero, in ordine di data. Non sono rielaborate: restano come le hai annotate.</p></div>
    ${st.map(x => `<div class="story"><div class="meta">${esc(fmtDate(x.e))}${x.e.p ? ' · ' + esc(placeName(x.e.p)) : ''}</div><q data-nt>${esc(x.d)}</q><button class="chip" data-go="${x.p.id}"><span class="dot ${dotCls(x.p)}"></span>${esc(fullName(x.p))}<i>${esc(x.e.tn)}</i></button></div>`).join('') || '<div class="sec note">Nessuna nota descrittiva negli eventi.</div>'}</div>`;
}

