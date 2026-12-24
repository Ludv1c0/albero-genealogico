/* ====================================================================================
   STAMPE D'ARTE: albero illustrato, costellazione, ventaglio, attestati, pergamena.
   Ogni stampa è un SVG autonomo (colori e caratteri scritti dentro il disegno), così
   quello che si vede è quello che si scarica o si stampa. Niente risorse esterne.
   ==================================================================================== */
const STAMPE = (function () {
'use strict';
const TIPI = {
  albero: ['Albero illustrato', 'gli antenati tra rami e foglie'],
  costellazione: ['Costellazione di famiglia', 'ogni antenato è una stella'],
  ventaglio: ['Ventaglio d\'autore', 'gli antenati a raggiera'],
  attestato: ['Attestato di famiglia', 'nascita, genitori, nonni'],
  nozze: ['Ricordo di nozze', 'per matrimoni e anniversari'],
  vita: ['Pergamena della vita', 'le tappe in ordine di tempo'],
  legame: ['Il filo che ci lega', 'la parentela tra due persone'],
  fiume: ['Il fiume del tempo', 'le vite una accanto all\'altra'],
  casa: ['La casa delle generazioni', 'un piano per ogni generazione'],
  calendario: ['Calendario di famiglia', 'compleanni e ricorrenze'],
  carte: ['Carte da collezione', 'nove figurine da ritagliare'],
  nomi: ['I nomi che tornano', 'più grandi i più usati'],
  oca: ['Gioco dell\'oca di famiglia', 'si gioca con le tappe di casa']
};
const TEMI = {
  pergamena: { nome: 'Pergamena', carta: '#f4ead2', carta2: '#e3d0a4', inchiostro: '#3b2b18', tenue: '#7d6744', oro: '#9a7428', foglia: '#6f7d3c', legno: '#6b4a2a', tinte: ['#a0522d', '#6f7d3c', '#8a6d1f', '#4f6d7a'] },
  botanico: { nome: 'Botanico', carta: '#fbfaf4', carta2: '#e8efe1', inchiostro: '#1f3326', tenue: '#5d7263', oro: '#8c7a2e', foglia: '#4f8a5b', legno: '#5a4632', tinte: ['#4f8a5b', '#b5654a', '#3f7f8c', '#8a7a2e'] },
  notte: { nome: 'Notte stellata', carta: '#0f1838', carta2: '#070b1c', inchiostro: '#f3ecd6', tenue: '#a9b2d6', oro: '#e6c36a', foglia: '#6fa8a0', legno: '#8d7a5c', tinte: ['#e6c36a', '#7fb8d8', '#d88fb0', '#8fd0a8'] },
  miniatura: { nome: 'Medievale · codice miniato', stile: 'medievale', carta: '#efdcae', carta2: '#b98f52', inchiostro: '#2a140a', tenue: '#6e4a26', oro: '#8a1f14', oro2: '#c9962c', foglia: '#3f5d33', legno: '#4a2c14', tinte: ['#8a1f14', '#1f3f7a', '#2f6b3a', '#8a6412'] },
  araldico: { nome: 'Medievale · blu e oro', stile: 'medievale', carta: '#17244f', carta2: '#090f26', inchiostro: '#f6e7bd', tenue: '#c2ae77', oro: '#d9a93a', oro2: '#f3d275', foglia: '#8a2b2b', legno: '#b98d35', tinte: ['#c23b3b', '#3f6fd1', '#3c9a62', '#d9a93a'] },
  neon: { nome: 'Futuro · neon', stile: 'futuro', carta: '#0b0f1f', carta2: '#030409', inchiostro: '#eafcff', tenue: '#7fb4c9', oro: '#22e3ff', oro2: '#ff3fd0', foglia: '#7c5cff', legno: '#22e3ff', tinte: ['#22e3ff', '#ff3fd0', '#7c5cff', '#4dffa8'] },
  progetto: { nome: 'Futuro · progetto tecnico', stile: 'futuro', carta: '#f3f7fb', carta2: '#dbe7f3', inchiostro: '#0b2545', tenue: '#4a6789', oro: '#1565c0', oro2: '#e4572e', foglia: '#1565c0', legno: '#13315c', tinte: ['#1565c0', '#e4572e', '#0f8b8d', '#6a4c93'] },
  china: { nome: 'China (bianco e nero)', carta: '#ffffff', carta2: '#ffffff', inchiostro: '#111111', tenue: '#555555', oro: '#222222', foglia: '#777777', legno: '#222222', tinte: ['#222222', '#555555', '#3a3a3a', '#6a6a6a'] }
};
const OP = { tipo: 'albero', tema: 'pergamena', id: null, gen: 3, id2: null, chi: 'tutti', date: 'entrambe', nozze: true, carta: 'A4', titolo: '', dedica: '' };
/** lato lungo del foglio stampabile, in millimetri */
const CARTE = { A4: 285, A3: 408, A2: 582 };
const PROFONDITA = ['', 'genitori', 'fino ai nonni', 'fino ai bisnonni', 'fino ai trisavoli', 'cinque generazioni'];
const massima = () => ({ albero: 4, costellazione: 5, ventaglio: 5, attestato: 2, fiume: 4, casa: 3, oca: 4 })[OP.tipo] || 0;
/** testi del programma dentro il disegno (nomi, luoghi e dediche restano come sono) */
const tr = s => typeof I18N === 'undefined' ? s : I18N.t(s);
const unisciNomi = l => l.join(' ' + tr('e') + ' ');
const SERIF = "'Iowan Old Style','Palatino Linotype',Palatino,'Book Antiqua',Georgia,serif";
/* i caratteri in src/caratteri/ sono incorporati dal build; gli altri nomi sono ripieghi */
const STILI = {
  classico: { titolo: "'Dancing Script','Snell Roundhand','Segoe Script',cursive", testo: SERIF, passo: .5 },
  medievale: { titolo: "'UnifrakturMaguntia','Luminari','Cloister Black','Old English Text MT',fantasy", nomi: "'Uncial Antiqua','Luminari',Papyrus,fantasy", testo: SERIF, passo: .55 },
  futuro: { titolo: "'Orbitron','Futura','Century Gothic','Trebuchet MS',sans-serif", testo: "'Orbitron','Avenir Next','Century Gothic','Trebuchet MS',sans-serif", passo: .62 }
};
let T = TEMI.pergamena;                                   // tema che si sta disegnando
const stile = () => STILI[T.stile || 'classico'];

const r1 = n => Math.round(n * 10) / 10;
const caso = seme => () => (seme = (seme * 16807) % 2147483647) / 2147483647;   // sempre lo stesso disegno
const soggetto = () => DB.people[OP.id] ? OP.id : DB.people[FOCUS] ? FOCUS : ME || Object.keys(DB.people)[0];
const nome = id => fullName(P(id));
/** data compatta con il giorno, quando il file lo conosce: 3/10/1938, altrimenti il solo anno */
const giorno = e => !e || !e.y ? '' : e.m && e.d ? new Date(2000, e.m - 1, e.d).toLocaleDateString(typeof I18N === 'undefined' ? 'it' : I18N.codice, { day: 'numeric', month: 'numeric' }) + '/' + e.y : String(e.y);
const anni = id => { const p = DB.people[id], a = giorno(p.b), m = giorno(p.d); return a && m ? a + ' – ' + m : a ? tr('n. ' + a) : m ? '† ' + m : ''; };
const quando = e => { if (!e) return ''; const d = tr(fmtDate(e)), l = placeName(e.p); return [d, l].filter(Boolean).join(', '); };

/** scritta che si restringe per stare in `larg` */
function testo(x, y, s, corpo, colore, o) {
  o = o || {};
  const st = stile(), passo = o.passo || st.passo, titolo = o.font === 'titolo';
  const famiglia = titolo ? st.titolo : o.nome && st.nomi ? st.nomi : st.testo;
  s = String(s == null ? '' : s);
  if (!o.mio) s = tr(s);
  if (titolo && T.stile === 'futuro') s = s.toUpperCase();
  // ideogrammi e kana occupano circa il doppio di una lettera latina
  const n = s.length + (s.match(/[\u3000-\u9fff\uff00-\uffef]/g) || []).length;
  const c = o.larg ? Math.max(o.min || 6, Math.min(corpo, o.larg / Math.max(1, n * passo))) : corpo;
  const stringi = o.larg && n * c * passo > o.larg ? ` textLength="${r1(o.larg)}" lengthAdjust="spacingAndGlyphs"` : '';
  return `<text x="${r1(x)}" y="${r1(y)}" font-family="${famiglia}" font-size="${r1(c)}" fill="${colore}" text-anchor="${o.anchor || 'middle'}"${o.peso ? ` font-weight="${o.peso}"` : ''}${o.stile ? ` font-style="${o.stile}"` : ''}${o.spazio ? ` letter-spacing="${o.spazio}"` : ''}${stringi}${o.tr ? ` transform="${o.tr}"` : ''}>${esc(s)}</text>`;
}
const foglia = (x, y, l, ang, col, op) => T.stile === 'futuro'
  ? `<g transform="translate(${r1(x)} ${r1(y)})" opacity="${op}"><rect x="${r1(-l / 8)}" y="${r1(-l / 8)}" width="${r1(l / 4)}" height="${r1(l / 4)}" fill="${col}" transform="rotate(45)"/><path d="M0 0 h ${r1(l * .5)} l ${r1(l * .2)} ${r1(-l * .2)}" fill="none" stroke="${col}" stroke-width="1"/></g>`
  : `<path d="M0 0 C ${l * .3} ${-l * .42} ${l * .75} ${-l * .3} ${l} 0 C ${l * .75} ${l * .3} ${l * .3} ${l * .42} 0 0 Z" fill="${col}" opacity="${op}" transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(ang)})"/>`;
function fregio(x, y, l, t) {   // ghirigoro centrale
  const m = l / 2;
  return `<g fill="none" stroke="${t.oro}" stroke-width="1.6"><path d="M${x - m} ${y} C ${x - m * .6} ${y} ${x - m * .4} ${y - 14} ${x - 14} ${y} M${x + m} ${y} C ${x + m * .6} ${y} ${x + m * .4} ${y - 14} ${x + 14} ${y}"/><path d="M${x - m * .55} ${y + 4} q ${m * .2} 12 ${m * .42} 0 M${x + m * .55} ${y + 4} q ${-m * .2} 12 ${-m * .42} 0"/></g><path d="M${x} ${y - 9} L ${x + 9} ${y} L ${x} ${y + 9} L ${x - 9} ${y} Z" fill="${t.oro}"/>`;
}
/** sfondo proprio di ogni stile, sotto il disegno */
function sfondo(W, H, t) {
  const rnd = caso(97);
  if (t.stile === 'medievale') {                          // pelle macchiata e bordi bruniti
    let s = '';
    for (let i = 0; i < 90; i++) s += `<ellipse cx="${r1(rnd() * W)}" cy="${r1(rnd() * H)}" rx="${r1(8 + rnd() * 80)}" ry="${r1(5 + rnd() * 50)}" fill="${t.carta2}" opacity="${r1(.05 + rnd() * .1)}"/>`;
    return s + `<rect width="${W}" height="${H}" fill="url(#bruno)"/>`;
  }
  if (t.stile === 'futuro') {                             // griglia in prospettiva e bagliori
    let s = `<circle cx="${W * .2}" cy="${H * .25}" r="${W * .35}" fill="url(#alone1)"/><circle cx="${W * .82}" cy="${H * .7}" r="${W * .35}" fill="url(#alone2)"/><g stroke="${t.oro}" stroke-width=".7" opacity=".16">`;
    for (let x = 0; x <= W; x += 40) s += `<line x1="${x}" y1="0" x2="${x}" y2="${H}"/>`;
    for (let y = 0; y <= H; y += 40) s += `<line x1="0" y1="${y}" x2="${W}" y2="${y}"/>`;
    s += '</g><g opacity=".3">';
    for (let x = -6; x <= 6; x++) s += `<line x1="${W / 2 + x * 30}" y1="${H * .8}" x2="${W / 2 + x * W * .2}" y2="${H}" stroke="${t.oro2}" stroke-width="1.2"/>`;
    for (let i = 0, y = H * .8; y < H; i++, y += 8 + i * 7) s += `<line x1="0" y1="${r1(y)}" x2="${W}" y2="${r1(y)}" stroke="${t.oro2}" stroke-width="1.2"/>`;
    return s + '</g>';
  }
  return '';
}
function cornice(W, H, t) {
  if (t.stile === 'medievale') {                          // fascia a intreccio con borchie
    let s = `<g fill="none" stroke="${t.oro2}" stroke-width="2.4">`;
    const onda = (x0, y0, dx, dy, n, px, py) => { let a = `M${x0} ${y0}`, b = `M${x0} ${y0}`; for (let i = 0; i < n; i++) { const x = x0 + dx * i, y = y0 + dy * i; a += ` Q ${r1(x + dx / 2 + px)} ${r1(y + dy / 2 + py)} ${r1(x + dx)} ${r1(y + dy)}`; b += ` Q ${r1(x + dx / 2 - px)} ${r1(y + dy / 2 - py)} ${r1(x + dx)} ${r1(y + dy)}`; } return `<path d="${a}"/><path d="${b}"/>`; };
    const nx = Math.round((W - 108) / 34), ny = Math.round((H - 108) / 34), dx = (W - 108) / nx, dy = (H - 108) / ny;
    s += onda(54, 38, dx, 0, nx, 0, 17) + onda(54, H - 38, dx, 0, nx, 0, 17) + onda(38, 54, 0, dy, ny, 17, 0) + onda(W - 38, 54, 0, dy, ny, 17, 0) + '</g>';
    s += `<g fill="none" stroke="${t.oro}" stroke-width="4"><rect x="22" y="22" width="${W - 44}" height="${H - 44}"/><rect x="56" y="56" width="${W - 112}" height="${H - 112}" stroke-width="1.5"/></g>`;
    for (const [x, y] of [[39, 39], [W - 39, 39], [39, H - 39], [W - 39, H - 39]]) s += `<circle cx="${x}" cy="${y}" r="21" fill="${t.oro}" stroke="${t.oro2}" stroke-width="3"/><path d="M${x} ${y - 15} L ${x + 5} ${y - 5} L ${x + 15} ${y} L ${x + 5} ${y + 5} L ${x} ${y + 15} L ${x - 5} ${y + 5} L ${x - 15} ${y} L ${x - 5} ${y - 5} Z" fill="${t.oro2}"/>`;
    return s;
  }
  if (t.stile === 'futuro') {                             // squadre da interfaccia
    const L = 130, sq = (x, y, sx, sy) => `<g transform="translate(${x} ${y}) scale(${sx} ${sy})"><path d="M0 ${L} V 24 L 24 0 H ${L}" fill="none" stroke="${t.oro}" stroke-width="5"/><path d="M14 ${L * .7} V 30 L 30 14 H ${L * .7}" fill="none" stroke="${t.oro2}" stroke-width="1.5"/><circle cx="${L + 12}" cy="0" r="4" fill="${t.oro2}"/><circle cx="0" cy="${L + 12}" r="4" fill="${t.oro2}"/></g>`;
    let tacche = ''; for (let x = 200; x < W - 200; x += 14) tacche += `M${x} 30 v ${(x - 200) % 70 ? 6 : 12} `;
    return `<rect x="30" y="30" width="${W - 60}" height="${H - 60}" fill="none" stroke="${t.oro}" stroke-width="1" opacity=".55"/><path d="${tacche}" stroke="${t.oro}" stroke-width="1"/>` + sq(30, 30, 1, 1) + sq(W - 30, 30, -1, 1) + sq(30, H - 30, 1, -1) + sq(W - 30, H - 30, -1, -1);
  }
  const ang = (x, y, sx, sy) => `<g transform="translate(${x} ${y}) scale(${sx} ${sy})" fill="none" stroke="${t.oro}" stroke-width="2"><path d="M0 70 C 0 30 30 0 70 0 M14 58 C 18 34 34 18 58 14 M0 0 C 26 6 34 22 26 34 C 20 42 10 36 16 28"/>${foglia(30, 30, 34, 45, t.oro, .8)}</g>`;
  return `<rect x="26" y="26" width="${W - 52}" height="${H - 52}" fill="none" stroke="${t.oro}" stroke-width="3"/><rect x="38" y="38" width="${W - 76}" height="${H - 76}" fill="none" stroke="${t.oro}" stroke-width="1"/>`
    + ang(48, 48, 1, 1) + ang(W - 48, 48, -1, 1) + ang(48, H - 48, 1, -1) + ang(W - 48, H - 48, -1, -1);
}
/** antenati in ordine di Ahnentafel: 1 = soggetto, 2n = padre, 2n+1 = madre */
function avi(id, gen) {
  const a = { 1: id };
  for (let n = 1; n < 2 ** gen; n++) {
    if (!a[n]) continue;
    const fc = DB.people[a[n]].fc.map(F), f = fc.find(x => x.f) || {}, m = fc.find(x => x.m) || {};
    if (f.f) a[2 * n] = f.f;
    if (m.m) a[2 * n + 1] = m.m;
  }
  return a;
}
/** il cartiglio di un nome: pergamena arrotondata, stendardo o pannello smussato */
function targa(x, y, w, h, t, forte) {
  const a = x - w / 2, b = x + w / 2, c = y - h / 2, d = y + h / 2, sp = forte ? 3 : 1.5;
  const pieno = `fill="${t.carta}" stroke="${t.oro}" stroke-width="${sp}"`;
  if (t.stile === 'futuro') return `<path d="M${r1(a + 12)} ${r1(c)} H ${r1(b)} V ${r1(d - 12)} L ${r1(b - 12)} ${r1(d)} H ${r1(a)} V ${r1(c + 12)} Z" ${pieno}/><path d="M${r1(a)} ${r1(d + 5)} h ${r1(w * .35)}" stroke="${t.oro2}" stroke-width="2"/>`;
  if (t.stile === 'medievale') return `<path d="M${r1(a)} ${r1(c)} H ${r1(b)} L ${r1(b - 7)} ${r1(y)} L ${r1(b)} ${r1(d)} H ${r1(a)} L ${r1(a + 7)} ${r1(y)} Z" ${pieno}/><path d="M${r1(a + 10)} ${r1(c + 4)} H ${r1(b - 10)} M${r1(a + 10)} ${r1(d - 4)} H ${r1(b - 10)}" stroke="${t.oro2}" stroke-width="1"/>`;
  return `<rect x="${r1(a)}" y="${r1(c)}" width="${r1(w)}" height="${h}" rx="${r1(h / 2.4)}" ${pieno}/>`;
}
const genDi = n => Math.floor(Math.log2(n));
const titoloDi = predef => OP.titolo.trim() || tr(predef);

// ------------------------------------------------------------------ le sei stampe
function albero(t, id) {
  const W = 1414, H = 1000, G = Math.min(OP.gen, 4), a = avi(id, G), rnd = caso(7 + Object.keys(a).length);
  const yG = g => 790 - g * (560 / G);
  const xN = n => { const g = genDi(n), q = 2 ** g, i = n - q; return g === 0 ? W / 2 : 90 + (W - 180) * (i + .5) / q; };
  let s = '', chioma = '';
  for (let i = 0; i < 520; i++) {                                   // chioma
    const ang = rnd() * Math.PI * 2, r = Math.sqrt(rnd()), x = W / 2 + Math.cos(ang) * r * 640, y = 430 + Math.sin(ang) * r * 290;
    chioma += foglia(x, y, 14 + rnd() * 18, rnd() * 360, i % 5 ? t.foglia : t.oro, r1(.1 + rnd() * .22));
  }
  // tronco, radici e rami
  s += `<path d="M${W / 2 - 74} 912 C ${W / 2 - 30} 880 ${W / 2 - 28} 850 ${W / 2 - 22} ${yG(0)} L ${W / 2 + 22} ${yG(0)} C ${W / 2 + 28} 850 ${W / 2 + 30} 880 ${W / 2 + 74} 912 C ${W / 2 + 30} 900 ${W / 2 + 14} 908 ${W / 2} 920 C ${W / 2 - 14} 908 ${W / 2 - 30} 900 ${W / 2 - 74} 912 Z" fill="${t.legno}"/>`;
  for (let n = 1; n < 2 ** G; n++) for (const f of [2 * n, 2 * n + 1]) {
    if (!a[f]) continue;
    const g = genDi(n), x1 = xN(n), y1 = yG(g), x2 = xN(f), y2 = yG(g + 1), my = (y1 + y2) / 2;
    const curva = t.stile === 'futuro' ? `V ${r1(my + 14)} L ${r1(x1 + Math.sign(x2 - x1) * 14)} ${r1(my)} H ${r1(x2 - Math.sign(x2 - x1) * 14)} L ${r1(x2)} ${r1(my - 14)} V ${r1(y2)}` : `C ${r1(x1)} ${r1(my - 10)} ${r1(x2)} ${r1(my + 10)} ${r1(x2)} ${r1(y2)}`;
    s += `<path d="M${r1(x1)} ${r1(y1)} ${curva}" fill="none" stroke="${t.legno}" stroke-width="${Math.max(2, t.stile === 'futuro' ? 8 - g * 2 : 20 - g * 5.5)}" stroke-linecap="round"/>`;
    s += foglia((x1 + x2) / 2, my, 22, rnd() * 360, t.foglia, .85);
  }
  const larg = (W - 180) / 2 ** G;
  for (const k of Object.keys(a)) {
    const n = +k, g = genDi(n), x = xN(n), y = yG(g), w = g === 0 ? 300 : Math.min(230, (W - 180) / 2 ** g - 6), alto = g >= 4 ? 70 : 58, p = DB.people[a[n]];
    s += targa(x, y, w, alto, t, g === 0);
    if (g >= 4) s += testo(x, y - 12, p.n || '?', 14, t.inchiostro, { larg: w - 10 }) + testo(x, y + 5, p.s || '', 14, t.inchiostro, { larg: w - 10, peso: 700 }) + testo(x, y + 23, anni(a[n]), 11, t.tenue, { larg: w - 10 });
    else s += testo(x, y - 2, nome(a[n]), g === 0 ? 24 : 18, t.inchiostro, { nome: true, larg: w - 18, peso: g === 0 ? 700 : 500 }) + testo(x, y + 18, anni(a[n]), 13, t.tenue, { larg: w - 18 });
  }
  return { W, H, corpo: chioma + s + cornice(W, H, t)
    + testo(W / 2, 112, titoloDi('L\'albero di ' + (DB.people[id].n || nome(id))), 58, t.inchiostro, { font: 'titolo', mio: true, larg: W - 300 })
    + fregio(W / 2, 142, 420, t)
    + testo(W / 2, 954, OP.dedica.trim(), 20, t.tenue, { stile: 'italic', mio: true, larg: W - 200 }) };
}
function costellazione(t, id) {
  const W = 1000, H = 1414, G = Math.min(OP.gen, 5), a = avi(id, G), cx = W / 2, cy = 1060, rnd = caso(31);
  const pos = n => {
    const g = genDi(n); if (!g) return [cx, cy];
    const q = (n - 2 ** g + .5) / 2 ** g;
    return [70 + (W - 140) * q, cy - g * (740 / G) - Math.sin(q * Math.PI) * 45 + (g >= 4 ? (n % 2) * (g === 4 ? 46 : 30) : 0)];
  };
  let s = '';
  for (let i = 0; i < 420; i++) s += `<circle cx="${r1(50 + rnd() * (W - 100))}" cy="${r1(50 + rnd() * (H - 100))}" r="${r1(.4 + rnd() * 1.4)}" fill="${t.inchiostro}" opacity="${r1(.15 + rnd() * .5)}"/>`;
  for (let g = 1; g <= G; g++) s += `<path d="M 60 ${r1(cy - g * (740 / G))} Q ${cx} ${r1(cy - g * (740 / G) - 90)} ${W - 60} ${r1(cy - g * (740 / G))}" fill="none" stroke="${t.tenue}" stroke-width=".6" stroke-dasharray="2 8" opacity=".45"/>`;
  for (let n = 1; n < 2 ** G; n++) for (const f of [2 * n, 2 * n + 1]) if (a[f]) { const [x1, y1] = pos(n), [x2, y2] = pos(f); s += `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}" stroke="${t.oro}" stroke-width="1.2" opacity=".75"/>`; }
  const stella = (x, y, R) => { let d = ''; for (let i = 0; i < 8; i++) { const r = i % 2 ? R * .28 : R, th = i * Math.PI / 4; d += (i ? 'L' : 'M') + r1(x + Math.sin(th) * r) + ' ' + r1(y - Math.cos(th) * r); } return `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(R * .9)}" fill="${t.oro}" opacity=".16"/><path d="${d}Z" fill="${t.oro}"/>`; };
  for (const k of Object.keys(a)) {
    const n = +k, g = genDi(n), [x, y] = pos(n), lw = [360, 330, 200, 108, 100, 56][g];
    s += stella(x, y, Math.max(6, 24 - g * 4));
    if (g === 5) { s += testo(x, y - 9, initiali(a[n]), 11, t.inchiostro, {}); continue; }
    s += testo(x, y + 32 - g * 3, g >= 3 ? (DB.people[a[n]].n || '').split(' ')[0] : nome(a[n]), g === 0 ? 30 : 19 - g * 2, t.inchiostro, { larg: lw, peso: g === 0 ? 700 : 400 });
    if (g >= 3) s += testo(x, y + 45 - g * 3, DB.people[a[n]].s || '', 17 - g * 2, t.inchiostro, { larg: lw });
    else s += testo(x, y + 50 - g * 3, anni(a[n]), 15 - g, t.tenue, { larg: lw });
  }
  // i figli: stelle sotto al soggetto
  const figli = childrenOf(id).slice(0, 8);
  figli.forEach((c, i) => { const x = cx + (i - (figli.length - 1) / 2) * Math.min(150, 760 / figli.length), y = cy + 130 + (i % 2) * 34; s += `<line x1="${cx}" y1="${cy + 62}" x2="${r1(x)}" y2="${r1(y)}" stroke="${t.oro}" stroke-width="1" opacity=".6"/>` + stella(x, y, 12) + testo(x, y + 30, (DB.people[c].n || '?').split(' ')[0], 18, t.inchiostro, { larg: 120 }); });
  return { W, H, corpo: s + cornice(W, H, t)
    + testo(cx, 150, titoloDi('Il cielo di ' + (DB.people[id].n || nome(id))), 62, t.inchiostro, { font: 'titolo', mio: true, larg: W - 200 })
    + fregio(cx, 186, 360, t)
    + testo(cx, 1318, OP.dedica.trim() || tr('Le stelle da cui veniamo'), 24, t.tenue, { stile: 'italic', mio: true, larg: W - 180 }) };
}
const initiali = id => [DB.people[id].n, DB.people[id].s].filter(Boolean).map(x => x[0] + '.').join(' ');
function ventaglio(t, id) {
  const W = 1200, H = 1100, G = Math.min(OP.gen, 5), a = avi(id, G), cx = W / 2, cy = 640, R0 = 105, dr = (470 - R0) / G, APE = 270;
  const pt = (r, g) => [cx + r * Math.sin(g * Math.PI / 180), cy - r * Math.cos(g * Math.PI / 180)];
  let s = '';
  for (let n = 2; n < 2 ** (G + 1); n++) {
    const g = genDi(n), q = 2 ** g, i = n - q, a0 = -APE / 2 + APE * i / q, a1 = a0 + APE / q, ri = R0 + (g - 1) * dr, re = ri + dr;
    let ramo = n; while (ramo > 7) ramo >>= 1;                      // colore per nonno
    const col = t.tinte[g === 1 ? (n - 2) * 2 : ramo - 4];
    const [x1, y1] = pt(re, a0), [x2, y2] = pt(re, a1), [x3, y3] = pt(ri, a1), [x4, y4] = pt(ri, a0), gr = a1 - a0 > 180 ? 1 : 0;
    s += `<path d="M${r1(x1)} ${r1(y1)} A ${re} ${re} 0 ${gr} 1 ${r1(x2)} ${r1(y2)} L ${r1(x3)} ${r1(y3)} A ${ri} ${ri} 0 ${gr} 0 ${r1(x4)} ${r1(y4)} Z" fill="${col}" fill-opacity="${a[n] ? r1(.3 - g * .035) : .04}" stroke="${t.oro}" stroke-width="1.2"/>`;
    if (!a[n]) continue;
    const mid = (a0 + a1) / 2, rm = (ri + re) / 2, [x, y] = pt(rm, mid);
    if (g <= 2) {                                                   // testo di traverso
      const rot = mid > 90 || mid < -90 ? mid + 180 : mid, w = Math.min(rm * (a1 - a0) * Math.PI / 180 - 14, 260);
      s += `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(rot)})">${testo(0, -2, nome(a[n]), 19, t.inchiostro, { larg: w, peso: 600 })}${testo(0, 18, anni(a[n]), 13, t.tenue, { larg: w })}</g>`;
    } else {                                                        // testo lungo il raggio
      const rot = mid > 0 ? mid - 90 : mid + 90;
      s += `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(rot)})">${testo(0, g >= 5 ? 3 : -1, nome(a[n]), g >= 5 ? 9.5 : 13, t.inchiostro, { larg: dr - 8, min: 5 })}${g < 5 ? testo(0, 13, anni(a[n]), 9.5, t.tenue, { larg: dr - 8 }) : ''}</g>`;
    }
  }
  s += `<circle cx="${cx}" cy="${cy}" r="${R0 - 6}" fill="${t.carta}" stroke="${t.oro}" stroke-width="3"/><circle cx="${cx}" cy="${cy}" r="${R0 - 13}" fill="none" stroke="${t.oro}" stroke-width=".8"/>`
    + testo(cx, cy - 8, DB.people[id].n || '?', 26, t.inchiostro, { larg: 150, peso: 700 }) + testo(cx, cy + 20, DB.people[id].s || '', 22, t.inchiostro, { larg: 150 }) + testo(cx, cy + 46, anni(id), 14, t.tenue, { larg: 130 });
  return { W, H, corpo: s + cornice(W, H, t)
    + testo(cx, 118, titoloDi('Gli antenati di ' + nome(id)), 50, t.inchiostro, { font: 'titolo', mio: true, larg: W - 260 }) + fregio(cx, 148, 380, t)
    + testo(cx, 1035, OP.dedica.trim(), 22, t.tenue, { stile: 'italic', mio: true, larg: W - 200 }) };
}
/** disclaimer sempre presente: è un ricordo, non un certificato */
const AVVISO = 'Ricordo di famiglia · documento decorativo, senza alcun valore legale';
const sigillo = (x, y, t, sigla) => {
  if (t.stile === 'medievale') {                          // ceralacca con nastri
    const rnd = caso(5); let d = '';
    for (let i = 0; i < 28; i++) { const th = i * Math.PI / 14, r = 54 + rnd() * 11; d += (i ? 'Q ' + r1(x + Math.cos(th - .11) * (r + 9)) + ' ' + r1(y + Math.sin(th - .11) * (r + 9)) + ' ' : 'M') + r1(x + Math.cos(th) * r) + ' ' + r1(y + Math.sin(th) * r) + ' '; }
    return `<path d="M${x - 30} ${y + 30} L ${x - 62} ${y + 104} L ${x - 40} ${y + 92} L ${x - 24} ${y + 112} L ${x - 4} ${y + 40} Z M${x + 30} ${y + 30} L ${x + 62} ${y + 104} L ${x + 40} ${y + 92} L ${x + 24} ${y + 112} L ${x + 4} ${y + 40} Z" fill="${t.oro2}"/><path d="${d}Z" fill="#8c1c13"/><circle cx="${x}" cy="${y}" r="42" fill="none" stroke="#5e0f0a" stroke-width="5"/>` + testo(x, y + 17, sigla, 50, '#f2c9a0', { font: 'titolo', larg: 66 });
  }
  if (t.stile === 'futuro') {
    const es = r => Array.from({ length: 6 }, (_, i) => r1(x + Math.cos(i * Math.PI / 3) * r) + ',' + r1(y + Math.sin(i * Math.PI / 3) * r)).join(' ');
    return `<polygon points="${es(66)}" fill="none" stroke="${t.oro2}" stroke-width="1.5"/><polygon points="${es(54)}" fill="${t.carta}" stroke="${t.oro}" stroke-width="4"/>` + testo(x, y + 14, sigla, 40, t.oro, { font: 'titolo', larg: 60 });
  }
  let s = ''; for (let i = 0; i < 36; i++) s += foglia(x + Math.cos(i * Math.PI / 18) * 52, y + Math.sin(i * Math.PI / 18) * 52, 17, i * 10 + 55, t.oro, .85);
  return s + `<circle cx="${x}" cy="${y}" r="48" fill="${t.carta}" stroke="${t.oro}" stroke-width="3"/><circle cx="${x}" cy="${y}" r="40" fill="none" stroke="${t.oro}" stroke-width=".8"/>` + testo(x, y + 14, sigla, 40, t.oro, { font: 'titolo', larg: 66 });
};
function foglioNobile(t, W, H) { return cornice(W, H, t) + testo(W / 2, H - 62, AVVISO, 14, t.tenue, { spazio: 1 }); }
function attestato(t, id) {
  const W = 1000, H = 1414, p = DB.people[id], c = W / 2, a = avi(id, Math.min(OP.gen, 2) + 1);
  let s = testo(c, 190, titoloDi('Attestato di famiglia'), 66, t.inchiostro, { font: 'titolo', mio: true, larg: W - 220 }) + fregio(c, 232, 460, t)
    + testo(c, 322, 'SI RICORDA CHE', 20, t.tenue, { spazio: 6 })
    + testo(c, 410, nome(id), 56, t.inchiostro, { nome: true, larg: W - 200, peso: 700 });
  let y = 500;
  const riga = (et, v) => { if (!v) return; s += testo(c, y, et, 17, t.tenue, { stile: 'italic' }) + testo(c, y + 34, v, 27, t.inchiostro, { larg: W - 220 }); y += 118; };
  riga(p.g === 'F' ? 'nata' : p.g === 'M' ? 'nato' : 'nascita', quando(p.b));
  riga(p.g === 'F' ? 'figlia di' : p.g === 'M' ? 'figlio di' : 'di', unisciNomi([a[2], a[3]].filter(Boolean).map(nome)));
  const nonni = (OP.gen < 2 ? [] : [[a[4], a[5]], [a[6], a[7]]]).map(c => unisciNomi(c.filter(Boolean).map(nome))).filter(Boolean);
  if (nonni.length) { s += testo(c, y, 'nipote di', 17, t.tenue, { stile: 'italic' }); nonni.forEach((n, i) => s += testo(c, y + 34 + i * 36, n, 25, t.inchiostro, { larg: W - 220 })); y += 74 + nonni.length * 36; }
  riga(p.g === 'F' ? 'morta' : p.g === 'M' ? 'morto' : 'morte', quando(p.d));
  s += testo(c, 1110, OP.dedica.trim(), 24, t.tenue, { stile: 'italic', mio: true, larg: W - 220 })
    + sigillo(c, 1196, t, (p.s || p.n || '✦')[0]);
  return { W, H, corpo: s + foglioNobile(t, W, H) };
}
function nozze(t, id) {
  const W = 1414, H = 1000, c = W / 2;
  const fam = DB.people[id].fs.map(F).find(f => f.f && f.m) || DB.people[id].fs.map(F)[0];
  const due = fam ? [fam.f, fam.m].filter(Boolean) : [id];
  const ev = fam && fam.evd.find(e => e.tipo === 'Marriage');
  let s = testo(c, 190, titoloDi(due.length > 1 ? 'Oggi e per sempre' : 'Ricordo di famiglia'), 72, t.inchiostro, { font: 'titolo', mio: true, larg: W - 300 }) + fregio(c, 232, 520, t);
  // due fedi intrecciate
  s += `<g fill="none" stroke="${t.oro}" stroke-width="9"><circle cx="${c - 34}" cy="335" r="52"/><circle cx="${c + 34}" cy="335" r="52"/><path d="M${c} 374 A 52 52 0 0 0 ${c + 18} 335"/></g>`;
  due.forEach((x, i) => { const px = due.length > 1 ? c + (i ? 330 : -330) : c; s += testo(px, 500, DB.people[x].n || '?', 52, t.inchiostro, { larg: 520, font: 'titolo' }) + testo(px, 552, DB.people[x].s || '', 30, t.inchiostro, { larg: 520, peso: 700, spazio: 3, passo: .6 }) + testo(px, 594, anni(x), 20, t.tenue, {}); });
  if (due.length > 1) s += testo(c, 530, '&', 76, t.oro, { font: 'titolo' });
  if (ev) s += testo(c, 674, 'uniti in matrimonio', 20, t.tenue, { stile: 'italic' }) + testo(c, 716, quando(ev), 30, t.inchiostro, { larg: W - 300 });
  const figli = fam ? fam.ch.filter(x => DB.people[x]) : [];
  if (figli.length) s += testo(c, 782, figli.length > 1 ? 'con i figli' : 'con', 18, t.tenue, { stile: 'italic' }) + testo(c, 818, figli.map(x => DB.people[x].n || '?').join('  ·  '), 28, t.inchiostro, { larg: W - 260 });
  const giu = figli.length ? 0 : ev ? 40 : 100;
  return { W, H, corpo: `<g transform="translate(0 ${giu})">${s}</g>` + testo(c, 886, OP.dedica.trim(), 24, t.tenue, { stile: 'italic', mio: true, larg: W - 300 }) + foglioNobile(t, W, H) };
}
function tappeDi(id) {
  const NOMI = { Birth: 'Nascita', Death: 'Morte', Marriage: 'Matrimonio', Separation: 'Separazione', Baptism: 'Battesimo', Christening: 'Battesimo', Residence: 'Residenza', Occupation: 'Lavoro', Education: 'Studi', Emigration: 'Emigrazione', Immigration: 'Arrivo', Burial: 'Sepoltura', Divorce: 'Divorzio', Engagement: 'Fidanzamento', 'Military Service': 'Servizio militare', Census: 'Censimento' };
  const p = DB.people[id];
  const tappe = p.ev.map(e => ({ y: e.y, m: e.m, d: e.d, tipo: e.tipo, a: NOMI[e.tipo] || e.tipo, b: [placeName(e.p), e.desc].filter(Boolean).join(' · '), q: tr(fmtDate(e)) }));
  p.fs.map(F).forEach(f => {
    f.evd.forEach(e => tappe.push({ y: e.y, m: e.m, d: e.d, tipo: e.tipo, a: NOMI[e.tipo] || e.tipo, b: [f.f === id ? f.m && nome(f.m) : f.f && nome(f.f), placeName(e.p)].filter(Boolean).join(' · '), q: tr(fmtDate(e)) }));
    f.ch.forEach(x => { const b = DB.people[x] && DB.people[x].b; if (b && b.y) tappe.push({ y: b.y, m: b.m, d: b.d, tipo: 'Figlio', a: 'Nasce ' + (DB.people[x].n || ''), b: placeName(b.p), q: tr(fmtDate(b)) }); });
  });
  tappe.sort((a, b) => (a.y || 9999) - (b.y || 9999) || (a.m || 0) - (b.m || 0) || (a.d || 0) - (b.d || 0));
  return tappe;
}
function vita(t, id) {
  const W = 1000, H = 1414, c = W / 2, p = DB.people[id];
  const tappe = tappeDi(id);
  const l = tappe.slice(0, 14), passo = Math.min(190, 850 / Math.max(1, l.length)), y0 = 345 + Math.max(0, 850 - passo * l.length) / 2;
  let s = testo(c, 160, titoloDi('La vita di'), 46, t.tenue, { font: 'titolo', mio: true, larg: W - 250 }) + testo(c, 232, nome(id), 52, t.inchiostro, { nome: true, larg: W - 200, peso: 700 }) + fregio(c, 268, 440, t)
    + (l.length ? `<path d="M${c} ${r1(y0 - 40)} V ${r1(y0)} ${l.slice(1).map((_, i) => `Q ${c + (i % 2 ? 30 : -30)} ${r1(y0 + i * passo + passo / 2)} ${c} ${r1(y0 + (i + 1) * passo)}`).join(' ')} v 40" fill="none" stroke="${t.legno}" stroke-width="3"/>` : '');
  l.forEach((e, i) => { const y = y0 + i * passo, dx = i % 2 ? 1 : -1, x = c + dx * 44, an = dx > 0 ? 'start' : 'end';
    s += foglia(c, y, 38, dx > 0 ? -18 : 198, t.foglia, .9) + `<circle cx="${c}" cy="${r1(y)}" r="7" fill="${t.carta}" stroke="${t.oro}" stroke-width="3"/>`
      + testo(x, y - 8, e.a, 27, t.inchiostro, { anchor: an, larg: 380, peso: 600 }) + testo(x, y + 17, e.q || '', 17, t.oro, { anchor: an, larg: 380 }) + testo(x, y + 38, e.b, 16, t.tenue, { anchor: an, larg: 380, stile: 'italic' }); });
  if (!l.length) s += testo(c, 600, 'Nessuna tappa registrata', 26, t.tenue, { stile: 'italic' });
  s += testo(c, 1282, OP.dedica.trim(), 24, t.tenue, { stile: 'italic', mio: true, larg: W - 220 });
  return { W, H, corpo: s + foglioNobile(t, W, H) };
}

// ------------------------------------------------------------------ altre sette creazioni
const annoDi = e => (e && e.y) || 0;
const primoNome = id => (DB.people[id].n || '?').split(' ')[0];
/** persone dalla più vicina alla più lontana dal soggetto */
function vicini(id) {
  const visti = new Set([id]); let q = [id];
  while (q.length) {
    const nq = [];
    for (const x of q) for (const y of [...spousesOf(x), ...parentsOf(x), ...childrenOf(x), ...siblingsOf(x)]) if (DB.people[y] && !visti.has(y)) { visti.add(y); nq.push(y); }
    q = nq;
  }
  for (const x of Object.keys(DB.people)) visti.add(x);
  return [...visti];
}
/** la seconda persona del filo: quella scelta, o un antenato lontano, o il parente più vicino */
function secondo(id) {
  if (DB.people[OP.id2] && OP.id2 !== id) return OP.id2;
  const a = avi(id, 4), n = Object.keys(a).map(Number).filter(n => n > 1);
  return n.length ? a[Math.max(...n)] : vicini(id)[1] || id;
}
const testata = (W, t, predef, corpo) => testo(W / 2, 140, titoloDi(predef), corpo || 56, t.inchiostro, { font: 'titolo', mio: true, larg: W - 260 }) + fregio(W / 2, 172, 420, t);
const dedica = (x, y, W, t, predef) => testo(x, y, OP.dedica.trim() || (predef ? tr(predef) : ''), 22, t.tenue, { stile: 'italic', mio: true, larg: W - 220 });

function legame(t, id) {
  const W = 1000, H = 1414, c = W / 2, b = secondo(id), r = relate(id, b), filo = t.stile === 'futuro' ? t.oro2 : '#b3261e';
  const scheda = (x, y, w, p, forte) => {
    const q = p === id ? '' : relate(id, p).label || '';
    return targa(x, y, w, 76, t, forte) + testo(x, y - 8, nome(p), 23, t.inchiostro, { nome: true, larg: w - 30, peso: 600 }) + testo(x, y + 12, anni(p), 14, t.tenue, { larg: w - 30 }) + testo(x, y + 29, q, 14, t.oro, { larg: w - 30, stile: 'italic' });
  };
  const linea = pt => `<path d="M${pt.map(([x, y], i) => i ? `C ${r1(pt[i - 1][0] + 26)} ${r1((pt[i - 1][1] + y) / 2)} ${r1(x - 26)} ${r1((pt[i - 1][1] + y) / 2)} ${r1(x)} ${r1(y)}` : `${r1(x)} ${r1(y)}`).join(' ')}" fill="none" stroke="${filo}" stroke-width="4" stroke-linecap="round"/>`;
  let s = '', nodi = '';
  if (r.kind === 'blood' && r.bl.da && r.bl.db) {                  // due rami che salgono all'antenato comune
    const sin = chain(r.bl.A, id, r.bl.lca), des = chain(r.bl.B, b, r.bl.lca);
    const righe = Math.max(sin.length, des.length) - 1, passo = Math.min(190, 760 / righe), y0 = 320;
    const comuni = [...r.bl.A.dist].filter(([x, d]) => !x.startsWith('?') && d === r.bl.da && r.bl.B.dist.get(x) === r.bl.db).map(([x]) => x).slice(0, 2);
    nodi += comuni.length ? comuni.map((x, i) => scheda(comuni.length > 1 ? c + (i ? 215 : -215) : c, y0, 390, x, true)).join('') : targa(c, y0, 300, 76, t, true) + testo(c, y0 + 7, '?', 30, t.inchiostro, {});
    [[sin, c - 235], [des, c + 235]].forEach(([l, x]) => {
      const lungo = l.length - 1, pt = [[c, y0 + 38]];
      for (let i = lungo - 1; i >= 0; i--) { const y = y0 + (lungo - i) * passo; pt.push([x, y - 38], [x, y + 38]); if (!l[i].startsWith('?')) nodi += scheda(x, y, 380, l[i], i === 0); }
      s += linea(pt.slice(0, -1));
    });
    s += `<circle cx="${c}" cy="${y0 + 38}" r="11" fill="${filo}"/>`;
  } else if (r.path.length > 1) {                                   // linea diretta, o legame per matrimonio
    const l = r.kind === 'blood' && r.bl.da === 0 ? r.path : r.path.slice().reverse();
    const passo = Math.min(200, 800 / Math.max(1, l.length - 1)), y0 = l.length < 4 ? 420 : 310;
    const pt = [];
    l.forEach((p, i) => { const y = y0 + i * passo; if (i) pt.push([c, y - 38]); if (i < l.length - 1) pt.push([c, y + 38]); nodi += scheda(c, y, 460, p, p === id || p === b); });
    s += linea(pt);
  } else nodi += scheda(c, 500, 460, id, true) + scheda(c, 760, 460, b, true);
  return { W, H, corpo: s + nodi + cornice(W, H, t) + testata(W, t, 'Il filo che ci lega')
    + testo(c, 1212, r.text, 30, t.inchiostro, { larg: W - 180, peso: 600 })
    + (r.kind === 'blood' && r.grado ? testo(c, 1250, 'grado civile ' + r.grado, 18, t.tenue, {}) : '')
    + dedica(c, 1318, W, t) };
}

function fiume(t, id) {
  const W = 1414, H = 1000, a = avi(id, Math.min(OP.gen, 4) + 1), oggi = new Date().getFullYear();
  const insieme = new Set([...Object.values(a), ...siblingsOf(id), ...spousesOf(id), ...childrenOf(id)]);
  const l = [...insieme].filter(x => DB.people[x] && annoDi(DB.people[x].b)).sort((x, y) => DB.people[x].b.y - DB.people[y].b.y).slice(0, 40);
  if (!l.length) return { W, H, corpo: cornice(W, H, t) + testata(W, t, 'Il fiume del tempo') + testo(W / 2, 520, 'Servono gli anni di nascita', 30, t.tenue, { stile: 'italic' }) };
  const fine = x => { const p = DB.people[x]; return annoDi(p.d) || (p.d || oggi - p.b.y > 105 ? Math.min(oggi, p.b.y + 70) : oggi); };
  const da = Math.floor(DB.people[l[0]].b.y / 25) * 25, al = Math.max(...l.map(fine)) + 2;
  const X = y => 90 + (W - 360) * (y - da) / (al - da), passo = Math.min(46, 690 / l.length), alto = passo * .66, Y = i => 225 + (690 - passo * l.length) / 2 + i * passo;
  let s = '';
  for (let y = da; y <= al; y += 25) s += `<line x1="${r1(X(y))}" y1="205" x2="${r1(X(y))}" y2="925" stroke="${t.tenue}" stroke-width=".7" stroke-dasharray="2 7" opacity=".55"/>` + testo(X(y), 945, String(y), 15, t.tenue, {});
  const riga = new Map(l.map((x, i) => [x, i]));
  l.forEach((x, i) => parentsOf(x).forEach(g => { if (riga.has(g)) { const x0 = X(DB.people[x].b.y), y0 = Y(riga.get(g)) + alto / 2, y1 = Y(i) + alto / 2; s += `<path d="M${r1(x0 - 22)} ${r1(y0)} C ${r1(x0)} ${r1(y0)} ${r1(x0 - 26)} ${r1(y1)} ${r1(x0)} ${r1(y1)}" fill="none" stroke="${t.legno}" stroke-width="1.2" opacity=".5"/>`; } }));
  l.forEach((x, i) => {
    const p = DB.people[x], x1 = X(p.b.y), x2 = Math.max(x1 + 8, X(fine(x))), col = t.tinte[(p.s || '').length % t.tinte.length];
    s += `<rect x="${r1(x1)}" y="${r1(Y(i))}" width="${r1(x2 - x1)}" height="${r1(alto)}" rx="${t.stile === 'futuro' ? 2 : r1(alto / 2)}" fill="${col}" fill-opacity="${x === id ? .75 : .3}" stroke="${col}" stroke-width="${p.d ? 1.2 : .6}"${annoDi(p.d) ? '' : ' stroke-dasharray="6 4"'}/>`
      + testo(x2 + 9, Y(i) + alto * .76, nome(x) + '  ' + anni(x), Math.min(16, alto * .72), t.inchiostro, { anchor: 'start', larg: W - x2 - 80, min: 7 });
  });
  return { W, H, corpo: s + cornice(W, H, t) + testata(W, t, 'Il fiume del tempo', 50) + dedica(W / 2, 972, W, t) };
}

function casa(t, id) {
  const W = 1000, H = 1414, G = Math.min(OP.gen, 3), a = avi(id, G + 1);
  const piani = [];
  if (childrenOf(id).length) piani.push(childrenOf(id));
  piani.push([id, ...spousesOf(id), ...siblingsOf(id)]);
  for (let g = 1; g <= G; g++) { const l = []; for (let n = 2 ** g; n < 2 ** (g + 1); n++) if (a[n]) l.push(a[n]); if (l.length) piani.push(l); }
  const base = 1250, alto = Math.min(200, 800 / piani.length), tetto = base - alto * piani.length;
  let s = `<path d="M70 ${r1(tetto)} L ${W / 2} ${r1(tetto - 190)} L ${W - 70} ${r1(tetto)} Z" fill="${t.legno}" fill-opacity=".85" stroke="${t.oro}" stroke-width="3"/><rect x="${W * .72}" y="${r1(tetto - 150)}" width="46" height="90" fill="${t.legno}"/>`
    + `<circle cx="${W / 2}" cy="${r1(tetto - 68)}" r="34" fill="${t.carta}" stroke="${t.oro}" stroke-width="4"/>` + testo(W / 2, tetto - 55, (DB.people[id].s || DB.people[id].n || '?')[0], 38, t.inchiostro, { font: 'titolo', mio: true });
  piani.forEach((l, i) => {
    const y = base - (i + 1) * alto, tutti = l.slice(0, 8), w = 800 / tutti.length;
    s += `<rect x="100" y="${r1(y)}" width="800" height="${r1(alto)}" fill="${t.carta2}" fill-opacity=".45" stroke="${t.legno}" stroke-width="3"/>`;
    tutti.forEach((p, j) => {
      const x = 100 + w * (j + .5), lw = Math.min(150, w - 14), h = alto - 74;
      s += `<path d="M${r1(x - lw / 2)} ${r1(y + 14 + h)} V ${r1(y + 34)} Q ${r1(x)} ${r1(y + 4)} ${r1(x + lw / 2)} ${r1(y + 34)} V ${r1(y + 14 + h)} Z" fill="${t.carta}" stroke="${t.oro}" stroke-width="${p === id ? 4 : 1.8}"/><path d="M${r1(x)} ${r1(y + 20)} V ${r1(y + 14 + h)}" stroke="${t.oro}" stroke-width=".8" opacity=".5"/>`
        + testo(x, y + 34 + h * .42, (DB.people[p].n || '?').split(' ')[0].slice(0, 1), Math.min(44, h * .5), t.tenue, { font: 'titolo', mio: true })
        + testo(x, y + alto - 42, primoNome(p), 19, t.inchiostro, { nome: true, larg: w - 8, peso: 600 }) + testo(x, y + alto - 25, DB.people[p].s || '', 15, t.inchiostro, { larg: w - 8 }) + testo(x, y + alto - 9, anni(p), 12, t.tenue, { larg: w - 8 });
    });
    if (l.length > 8) s += testo(930, y + alto / 2, '+' + (l.length - 8), 16, t.tenue, {});
  });
  s += `<line x1="60" y1="${base}" x2="${W - 60}" y2="${base}" stroke="${t.foglia}" stroke-width="7" stroke-linecap="round"/>`;
  return { W, H, corpo: s + cornice(W, H, t) + testata(W, t, 'La casa delle generazioni') + dedica(W / 2, 1316, W, t) };
}

function calendario(t, id) {
  const W = 1414, H = 1000, mesi = Array.from({ length: 12 }, () => []), ordine = vicini(id);
  const va = x => OP.chi === 'tutti' || (OP.chi === 'vivi') === !!P(x).live;
  // dei defunti si può mostrare la nascita, la morte o entrambe; i vivi hanno il compleanno
  const morte = OP.chi !== 'vivi' && OP.date !== 'nascita', soloMorte = OP.date === 'morte';
  const metti = (e, segno, chi, peso) => { if (e && e.m >= 1 && e.m <= 12 && e.d) mesi[e.m - 1].push({ d: e.d, testo: segno + ' ' + chi + (e.y ? ' (' + giorno(e) + ')' : ''), peso }); };
  ordine.forEach((x, i) => {
    const p = DB.people[x];
    p.fs.map(F).forEach(f => { if (OP.nozze && !f.evd.some(e => ['Divorce', 'Separation', 'Annulment', 'Relationship End'].includes(e.tipo)) && (f.f === x || !f.f) && [f.f, f.m].filter(Boolean).every(va)) f.evd.filter(e => e.tipo === 'Marriage').forEach(e => metti(e, '⚭', [f.f, f.m].filter(Boolean).map(primoNome).join(' & '), i + 2 * ordine.length)); });
    if (!va(x)) return;
    if (p.live || !soloMorte) metti(p.b, '✶', nome(x), i);
    if (!p.live && morte) metti(p.d, '†', nome(x), i + (soloMorte ? 0 : ordine.length));
  });
  // le righe si stringono quando il mese è affollato
  const QUANTE = 18, righe = Math.max(10, Math.min(QUANTE, Math.max(...mesi.map(l => l.length)))), passo = 180 / righe, corpo = Math.min(14, passo - 1);
  let s = '';
  mesi.forEach((l, m) => {
    const x = 80 + (m % 4) * 316, y = 205 + Math.floor(m / 4) * 244, scelti = l.sort((a, b) => a.peso - b.peso).slice(0, QUANTE).sort((a, b) => a.d - b.d);
    s += `<rect x="${x}" y="${y}" width="304" height="232" rx="${t.stile === 'futuro' ? 3 : 14}" fill="${t.carta}" fill-opacity=".72" stroke="${t.oro}" stroke-width="1.5"/>` + testo(x + 152, y + 29, MESI[m], 24, t.oro, { font: 'titolo', mio: true, larg: 260 });
    scelti.forEach((e, i) => { const yy = y + 50 + i * passo; s += testo(x + 32, yy, String(e.d), corpo, t.oro, { anchor: 'end', peso: 700 }) + testo(x + 42, yy, e.testo, corpo, t.inchiostro, { anchor: 'start', larg: 254, mio: true, min: 7 }); });
    if (l.length > QUANTE) s += testo(x + 290, y + 24, '+' + (l.length - QUANTE), 12, t.tenue, { anchor: 'end' });
  });
  const legenda = [OP.chi !== 'morti' || !soloMorte ? '✶ ' + tr('nascita') : '', OP.nozze ? '⚭ ' + tr('matrimonio') : '', morte ? '† ' + tr('ricordo') : ''].filter(Boolean).join('    ');
  return { W, H, corpo: s + cornice(W, H, t) + testata(W, t, 'Calendario dei compleanni', 50) + testo(W / 2, 954, OP.dedica.trim() || legenda, 17, t.tenue, { mio: true }) };
}

function carte(t, id) {
  const W = 1000, H = 1414, l = vicini(id).slice(0, 9), oggi = new Date().getFullYear();
  let s = '';
  l.forEach((x, i) => {
    const p = DB.people[x], cx = 200 + (i % 3) * 300, y = 215 + Math.floor(i / 3) * 364, col = t.tinte[i % t.tinte.length], nato = annoDi(p.b), eta = nato && (annoDi(p.d) || !p.d) ? (annoDi(p.d) || oggi) - nato : null;
    s += `<rect x="${cx - 140}" y="${y}" width="280" height="350" rx="${t.stile === 'futuro' ? 4 : 18}" fill="${t.carta}" stroke="${t.oro}" stroke-width="3"/><rect x="${cx - 128}" y="${y + 12}" width="256" height="146" rx="8" fill="${col}" fill-opacity=".22" stroke="${col}" stroke-width="1.2"/>`
      + `<path d="M${cx - 48} ${y + 38} H ${cx + 48} V ${y + 96} Q ${cx + 48} ${y + 128} ${cx} ${y + 146} Q ${cx - 48} ${y + 128} ${cx - 48} ${y + 96} Z" fill="${t.carta}" stroke="${col}" stroke-width="3"/>`
      + testo(cx, y + 108, ((p.n || '?')[0]) + ((p.s || '')[0] || ''), 46, t.inchiostro, { font: 'titolo', mio: true, larg: 86 })
      + testo(cx, y + 194, primoNome(x), 27, t.inchiostro, { nome: true, larg: 252, peso: 700 }) + testo(cx, y + 222, p.s || '', 19, t.inchiostro, { larg: 252 })
      + `<line x1="${cx - 100}" y1="${y + 238}" x2="${cx + 100}" y2="${y + 238}" stroke="${t.oro}" stroke-width="1"/>`;
    [['Figli', String(childrenOf(x).length)], ['Età', eta != null && eta >= 0 && eta < 121 ? String(eta) : '?'], ['Nato a', placeName(p.b && p.b.p) || '?']].forEach(([k, v], j) => {
      const yy = y + 265 + j * 29; s += testo(cx - 118, yy, k, 16, t.tenue, { anchor: 'start', stile: 'italic', larg: 90 }) + testo(cx + 118, yy, v, 17, t.inchiostro, { anchor: 'end', peso: 700, mio: true, larg: 160 });
    });
  });
  return { W, H, corpo: s + cornice(W, H, t) + testata(W, t, 'Carte da collezione', 50) + dedica(W / 2, 1345, W, t) };
}

function nomi(t, id) {
  const W = 1000, H = 1414, conta = new Map(), rnd = caso(11);
  for (const p of Object.values(DB.people)) { const n = (p.n || '').trim().split(/\s+/)[0]; if (n.length > 1 && n !== '?') conta.set(n, (conta.get(n) || 0) + 1); }
  const l = [...conta].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 90), max = l.length ? l[0][1] : 1;
  const presi = [], mio = primoNome(id), passo = stile().passo + .06;
  let s = '';
  l.forEach(([n, q], i) => {
    let c = 17 + 70 * Math.pow(q / max, .8);
    const w = n.length * c * passo, h = c * 1.1;
    for (let k = 0; k < 2500; k++) {                               // spirale dal centro
      const ang = k * .23, r = 1.1 * ang, x = W / 2 + Math.cos(ang) * r * 1.35, y = 750 + Math.sin(ang) * r * 1.9, box = [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
      if (box[0] < 80 || box[2] > W - 80 || box[1] < 225 || box[3] > 1270) continue;
      if (presi.some(p => box[0] < p[2] && box[2] > p[0] && box[1] < p[3] && box[3] > p[1])) continue;
      presi.push(box);
      s += testo(x, y + c * .34, n, c, n === mio ? t.oro : i % 3 ? t.inchiostro : t.tinte[Math.floor(rnd() * t.tinte.length)], { nome: true, mio: true, larg: w, peso: q > 1 ? 700 : 400 });
      break;
    }
  });
  return { W, H, corpo: s + cornice(W, H, t) + testata(W, t, 'I nomi che tornano') + dedica(W / 2, 1326, W, t) };
}

function oca(t, id) {
  const W = 1414, H = 1000, a = avi(id, Math.min(OP.gen, 4) + 1);
  const viste = new Set(), tappe = [];
  for (const x of new Set(Object.values(a))) for (const e of tappeDi(x)) {
    if (!e.y || e.tipo === 'Death' || e.tipo === 'Burial' || e.tipo === 'Figlio') continue;
    const chi = e.tipo === 'Marriage' ? '' : primoNome(x), k = e.tipo + e.y + (chi || e.b.split(' · ').pop());
    if (!viste.has(k)) { viste.add(k); tappe.push(Object.assign({ chi: chi || primoNome(x) }, e)); }
  }
  tappe.sort((a, b) => a.y - b.y);
  const salto = Math.max(1, tappe.length / 38), scelte = Array.from({ length: Math.min(38, tappe.length) }, (_, i) => tappe[Math.floor(i * salto)]);
  const EFFETTI = { Birth: 'tira ancora', Marriage: 'avanza di 2', Emigration: 'avanza di 3', Immigration: 'avanza di 3', Residence: 'torna indietro di 1', Occupation: 'fermo un turno' };
  const celle = [{ inizio: 'PARTENZA' }, ...scelte, { inizio: 'ARRIVO' }], COL = 8, lw = 156, lh = Math.min(132, 700 / Math.ceil(celle.length / COL));
  const posto = i => { const r = Math.floor(i / COL), k = i % COL, col = r % 2 ? COL - 1 - k : k; return [83 + col * lw, 215 + r * lh]; };
  let s = `<path d="${celle.map((_, i) => { const [x, y] = posto(i); return (i ? 'L' : 'M') + r1(x + lw / 2) + ' ' + r1(y + lh / 2); }).join(' ')}" fill="none" stroke="${t.legno}" stroke-width="14" stroke-linejoin="round" opacity=".35"/>`;
  celle.forEach((e, i) => {
    const [x, y] = posto(i), c = x + lw / 2, col = t.tinte[i % t.tinte.length];
    s += `<rect x="${r1(x + 6)}" y="${r1(y + 6)}" width="${lw - 12}" height="${r1(lh - 12)}" rx="${t.stile === 'futuro' ? 3 : 16}" fill="${t.carta}" stroke="${col}" stroke-width="3"/>` + testo(x + 20, y + 24, String(i), 14, col, { peso: 700 });
    if (e.inizio) { s += testo(c, y + lh / 2 + 4, e.inizio, 24, t.oro, { font: 'titolo', larg: lw - 30 }) + (i ? testo(c, y + lh / 2 + 30, primoNome(id), 17, t.inchiostro, { larg: lw - 24, mio: true }) : ''); return; }
    s += testo(c, y + lh * .34, e.a, 16, t.inchiostro, { larg: lw - 40, peso: 700 }) + testo(c, y + lh * .5, e.chi + " · " + giorno(e), 14, t.inchiostro, { larg: lw - 24, mio: true }) + testo(c, y + lh * .65, e.b.split(' · ').pop(), 12, t.tenue, { larg: lw - 24, mio: true })
      + (EFFETTI[e.tipo] ? testo(c, y + lh - 17, EFFETTI[e.tipo], 13, col, { stile: 'italic', larg: lw - 24 }) : '');
  });
  return { W, H, corpo: s + cornice(W, H, t) + testata(W, t, 'Gioco dell\'oca di famiglia', 50) + dedica(W / 2, 954, W, t, 'Un dado, un segnalino a testa: vince chi arriva per primo.') };
}

/** solo i caratteri incorporati che il disegno usa davvero: viaggiano dentro SVG e PNG */
function caratteriUsati(corpo) {
  const css = Object.entries(typeof CARATTERI === 'undefined' ? {} : CARATTERI).filter(([n]) => corpo.includes(`font-family="'${n}'`)).map(([n, d]) => `@font-face{font-family:'${n}';src:url(data:font/ttf;base64,${d})}`).join('');
  return css ? `<style>${css}</style>` : '';
}
const FN = { albero, costellazione, ventaglio, attestato, nozze, vita, legame, fiume, casa, calendario, carte, nomi, oca };
/** SVG autonomo della stampa scelta */
function disegna() {
  const t = T = TEMI[OP.tema], id = soggetto(), d = FN[OP.tipo](t, id);
  return { W: d.W, H: d.H, nome: (tr(TIPI[OP.tipo][0]) + '_' + nome(id)).replace(/[^\p{L}\p{N}]+/gu, '_'),
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${d.W} ${d.H}" width="${d.W}" height="${d.H}"><defs>${caratteriUsati(d.corpo)}<radialGradient id="bruno" cx="50%" cy="50%" r="72%"><stop offset="62%" stop-color="#3a1d08" stop-opacity="0"/><stop offset="100%" stop-color="#3a1d08" stop-opacity=".55"/></radialGradient><radialGradient id="alone1"><stop offset="0" stop-color="${t.oro}" stop-opacity=".2"/><stop offset="1" stop-color="${t.oro}" stop-opacity="0"/></radialGradient><radialGradient id="alone2"><stop offset="0" stop-color="${t.oro2 || t.oro}" stop-opacity=".18"/><stop offset="1" stop-color="${t.oro2 || t.oro}" stop-opacity="0"/></radialGradient><radialGradient id="carta" cx="50%" cy="45%" r="75%"><stop offset="55%" stop-color="${t.carta}"/><stop offset="100%" stop-color="${t.carta2}"/></radialGradient></defs><rect width="${d.W}" height="${d.H}" fill="url(#carta)"/>${sfondo(d.W, d.H, t)}${d.corpo}</svg>` };
}
function imposta(o) {
  if (o.tipo && !TIPI[o.tipo]) throw new Error('Tipo di stampa sconosciuto: ' + Object.keys(TIPI).join(', '));
  if (o.tema && !TEMI[o.tema]) throw new Error('Tema sconosciuto: ' + Object.keys(TEMI).join(', '));
  for (const k of ['tipo', 'tema', 'titolo', 'dedica', 'id', 'id2']) if (o[k] != null) OP[k] = o[k];
  if (o.generazioni) OP.gen = Math.max(1, Math.min(5, o.generazioni));
  if (o.carta && CARTE[o.carta]) OP.carta = o.carta;
  if (['tutti', 'vivi', 'morti'].includes(o.chi)) OP.chi = o.chi;
  if (['nascita', 'morte', 'entrambe'].includes(o.date_defunti)) OP.date = o.date_defunti;
  if (o.anniversari != null) OP.nozze = !!o.anniversari;
}
const scaricaStampaSvg = () => { const d = disegna(); scaricaBlob(new Blob([d.svg], { type: 'image/svg+xml' }), d.nome + '.svg'); };
/** PNG ad alta risoluzione (circa A3 a 200 punti) */
function png() {
  const d = disegna(), k = 3200 / Math.max(d.W, d.H);
  return new Promise((ok, no) => {
    const img = new Image();
    img.onload = () => { const c = document.createElement('canvas'); c.width = Math.round(d.W * k); c.height = Math.round(d.H * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); c.toBlob(b => b ? ok({ blob: b, nome: d.nome + '.png' }) : no(new Error('Immagine non creata.')), 'image/png'); };
    img.onerror = () => no(new Error('Immagine non creata.'));
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(d.svg);
  });
}
const scaricaStampaPng = async () => { const r = await png(); scaricaBlob(r.blob, r.nome); };
function stampa() {
  const d = disegna(), vecchio = $('#foglioStampa'); if (vecchio) vecchio.remove();
  const f = document.createElement('div'); f.id = 'foglioStampa';
  f.innerHTML = `<style>@page{size:${OP.carta} ${d.W > d.H ? 'landscape' : 'portrait'};margin:6mm}</style>${d.svg}`;
  document.body.appendChild(f);
  window.addEventListener('afterprint', () => f.remove(), { once: true });
  window.print();
}

/** altezza del testo più piccolo sulla carta scelta, per non stampare cose illeggibili */
function leggibilita() {
  const d = disegna(), corpi = [...d.svg.matchAll(/<text [^>]*font-size="([\d.]+)"/g)].map(m => +m[1]);
  const mm = Math.min(...corpi) * CARTE[OP.carta] / Math.max(d.W, d.H);
  const testo = 'Testo più piccolo su ' + OP.carta + ': circa ' + mm.toFixed(1).replace('.', ',') + ' mm';
  return { mm, html: mm < 1.8 ? `<b>⚠ ${testo}: si legge male.</b> Scegli meno generazioni o un foglio più grande.` : testo + ' · si legge bene' };
}
function vistaHtml() {
  const id = soggetto(), persone = Object.keys(DB.people).map(i => [i, nome(i) + (anni(i) ? ' (' + anni(i) + ')' : '')]).sort((a, b) => a[1].localeCompare(b[1]));
  const opz = (l, v) => l.map(([k, t]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(t)}</option>`).join('');
  return `<div class="stampe"><h2>Stampe d'arte</h2><p class="sub">Da incorniciare o regalare: scegli il disegno, la persona e il colore. <b>Tutto viene creato su questo computer.</b></p>
    <div class="tessere">${Object.entries(TIPI).map(([k, [n, s]]) => `<button class="tessera${k === OP.tipo ? ' on' : ''}" data-st="${k}"><b>${esc(n)}</b><small>${esc(s)}</small></button>`).join('')}</div>
    <div class="stbar"><label>Persona <select id="stp">${opz(persone, id)}</select></label>
      ${OP.tipo === 'legame' ? `<label>Seconda persona <select id="stp2">${opz(persone, secondo(id))}</select></label>` : ''}
      ${OP.tipo === 'calendario' ? `<label>Chi <select id="stchi">${opz([['tutti', 'Tutti'], ['vivi', 'Solo i vivi'], ['morti', 'Solo i defunti']], OP.chi)}</select></label>${OP.chi === 'vivi' ? '' : `<label>Date dei defunti <select id="stmorte">${opz([['nascita', 'Solo la nascita'], ['morte', 'Solo la morte'], ['entrambe', 'Nascita e morte']], OP.date)}</select></label>`}<label>Anniversari di nozze <select id="stnozze">${opz([['si', 'Sì'], ['no', 'No']], OP.nozze ? 'si' : 'no')}</select></label>` : ''}
      <label>Colore <select id="stt">${opz(Object.entries(TEMI).map(([k, t]) => [k, t.nome]), OP.tema)}</select></label>
      ${massima() ? `<label>Profondità <select id="stg">${opz(PROFONDITA.slice(1, massima() + 1).map((n, i) => [String(i + 1), (i + 1) + ' · ' + n]), String(Math.min(OP.gen, massima())))}</select></label>` : ''}
      <label>Foglio <select id="stc">${opz(Object.keys(CARTE).map(k => [k, k]), OP.carta)}</select></label>
      <label>Titolo <input id="sti" value="${esc(OP.titolo)}" placeholder="lascia vuoto per quello consigliato"></label>
      <label>Dedica <input id="std" value="${esc(OP.dedica)}" placeholder="es. Per i tuoi 80 anni"></label></div>
    <div class="stbar"><button class="btn pri" id="stampa">🖨 Stampa (o salva in PDF)</button><button class="btn" id="stpng">Scarica PNG</button><button class="btn" id="stsvg">Scarica SVG</button></div>
    <p class="muted" id="stmisura">${leggibilita().html}</p>
    <div id="stanteprima">${disegna().svg}</div></div>`;
}
function collega() {
  if (!$('#stanteprima')) return;
  const rifai = () => { $('#stanteprima').innerHTML = disegna().svg; $('#stmisura').innerHTML = leggibilita().html; };
  $('#stc').onchange = e => { OP.carta = e.target.value; rifai(); };
  document.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { OP.tipo = b.dataset.st; OP.titolo = ''; render(); });
  $('#stp').onchange = e => { OP.id = e.target.value; rifai(); };
  if ($('#stp2')) $('#stp2').onchange = e => { OP.id2 = e.target.value; rifai(); };
  if ($('#stchi')) $('#stchi').onchange = e => { OP.chi = e.target.value; render(); };
  if ($('#stmorte')) $('#stmorte').onchange = e => { OP.date = e.target.value; rifai(); };
  if ($('#stnozze')) $('#stnozze').onchange = e => { OP.nozze = e.target.value === 'si'; rifai(); };
  $('#stt').onchange = e => { OP.tema = e.target.value; rifai(); };
  if ($('#stg')) $('#stg').onchange = e => { OP.gen = +e.target.value; rifai(); };
  $('#sti').oninput = e => { OP.titolo = e.target.value; rifai(); };
  $('#std').oninput = e => { OP.dedica = e.target.value; rifai(); };
  $('#stampa').onclick = stampa;
  $('#stsvg').onclick = scaricaStampaSvg;
  $('#stpng').onclick = () => scaricaStampaPng().catch(e => setBanner(e.message, true));
}
/** un database nuovo: la persona scelta prima non vale più */
function azzera() { OP.id = OP.id2 = null; OP.titolo = OP.dedica = ''; }

return { TIPI, TEMI, OP, leggibilita, imposta, disegna, png, stampa, scaricaStampaSvg, scaricaStampaPng, vistaHtml, collega, azzera };
})();
