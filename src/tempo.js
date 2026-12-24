/* ====================================================================================
   LA FAMIGLIA NEL TEMPO: le persone compaiono alla nascita, i legami quando nascono
   (sempre dopo le persone), si spezzano se finiscono, e chi muore sbiadisce.
   Tutto è disegnato su un canvas: lo stesso disegno si registra come video, qui nel browser.
   ==================================================================================== */
const TEMPO = (function () {
  const L = 1600, A = 900, RIGA = 190;                       // misure del fotogramma e della linea del tempo
  const STILI = {
    notte: { nome: 'Notte stellata', cielo: ['#0b1024', '#1b1440'], testo: '#f5f1e6', tenue: '#8f8fb3', oro: '#f2c14e', carta: '#1c2147', M: '#63a4ff', F: '#ff7eb6', U: '#f2c14e', rotto: '#ff6b5e', stelle: true },
    pergamena: { nome: 'Pergamena', cielo: ['#f7edd5', '#e6d3a8'], testo: '#3b2a17', tenue: '#8a7350', oro: '#9a6b12', carta: '#fffaec', M: '#2f5f9e', F: '#a8406b', U: '#9a6b12', rotto: '#a3271a', stelle: false }
  };
  const SCELTE = { stile: 'notte', chi: 'tutto', segui: 'vivi', velocita: 5 };
  const FINE_UNIONE = ['Divorce', 'Annulment', 'Relationship End'];
  let M = null, T = null, gira = false, ultimo = 0, cv = null, reg = null;

  const tr = s => (typeof I18N !== 'undefined' ? I18N.t(s) : s);
  const frazione = (y, m, d) => y + (((m || 1) - 1) + ((d || 1) - 1) / 31) / 12;
  const quando = e => e && e.y ? frazione(e.y, e.m, e.d) : null;
  const tra01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
  const dolce = x => { x = tra01(x); return x * x * (3 - 2 * x); };

  // ---------------------------------------------------------------- dai dati ai tempi
  /** chi non ha la data di nascita la riceve stimata dai parenti (e viene segnata «?») */
  function nascite(ids) {
    const n = new Map(), stimata = new Set();
    for (const id of ids) { const v = quando(DB.people[id].b); if (v != null) n.set(id, v); else stimata.add(id); }
    for (let giro = 0; giro < 12 && n.size < ids.length; giro++) for (const id of ids) {
      if (n.has(id)) continue;
      const figli = childrenOf(id).map(x => n.get(x)).filter(x => x != null), gen = parentsOf(id).map(x => n.get(x)).filter(x => x != null),
        pari = [...spousesOf(id), ...siblingsOf(id)].map(x => n.get(x)).filter(x => x != null), morte = quando(DB.people[id].d);
      if (figli.length) n.set(id, Math.min(...figli) - 28);
      else if (gen.length) n.set(id, Math.max(...gen) + 28);
      else if (pari.length) n.set(id, pari[0]);
      else if (morte != null) n.set(id, morte - 70);
    }
    const noti = [...n.values()].sort((a, b) => a - b), mezzo = noti.length ? noti[noti.length >> 1] : 1950;
    for (const id of ids) if (!n.has(id)) n.set(id, mezzo);
    return { n, stimata };
  }

  function modello() {
    const vecchio = OPZ.buchi; OPZ.buchi = 'no';
    let grafo, l;
    try { if (!CENTRO || !DB.people[CENTRO]) CENTRO = ME; grafo = costruisciGrafo(SCELTE.chi === 'nuclei' ? 'nuclei' : 'tutto'); l = disponi(grafo); }
    finally { OPZ.buchi = vecchio; }
    const ids = [...grafo.nodi.values()].filter(x => x.pid).map(x => x.pid), c = nascite(ids), nodi = new Map();
    const righe = Math.max(2, ...ids.map(id => aCapo((DB.people[id].n || '?') + ' ' + (DB.people[id].s || ''), CW - 28, 'bold 15px Georgia, serif').length));
    if (CH0 + 17 * (righe - 2) > CH) { CH = CH0 + 17 * (righe - 2); l = disponi(grafo); }
    for (const id of ids) {
      const p = DB.people[id], nato = c.n.get(id), pos = l.pos.get(id);
      const morto = p.d ? Math.max(quando(p.d) != null ? quando(p.d) : nato + 80, nato + 0.3) : null;
      nodi.set(id, { id, x: pos.x, y: pos.y * 1.35, nato, stimata: c.stimata.has(id), morto, sesso: p.g, nome: p.n || '?', cognome: p.s || '', anni: (c.stimata.has(id) ? '?' : String(p.b.y)) + (p.d ? ' – ' + (p.d.y || '?') : '') });
    }
    const legami = [], eventi = [];
    for (const f of Object.values(DB.families)) {
      const gen = [f.f, f.m].filter(x => nodi.has(x));
      let inizioCoppia = null;
      if (gen.length === 2) {
        const [a, b] = gen.map(x => nodi.get(x)), primo = f.evd.find(e => e.tipo === 'Marriage' && e.y) || f.evd.find(e => e.tipo === 'Relationship Start' && e.y);
        const nati = f.ch.filter(x => nodi.has(x) && f.figli[x] && f.figli[x].frel === 'Birth' && f.figli[x].mrel === 'Birth').map(x => nodi.get(x).nato);
        let da = primo ? quando(primo) : nati.length ? Math.min(...nati) - 0.8 : Math.max(a.nato, b.nato) + 25;
        da = Math.max(da, a.nato + 0.5, b.nato + 0.5);                 // il legame compare DOPO le persone
        const fine = f.evd.find(e => FINE_UNIONE.includes(e.tipo)), al = fine ? Math.max(quando(fine) != null ? quando(fine) : da + 5, da + 0.5) : null;
        inizioCoppia = da;
        legami.push({ tipo: 'coppia', a: a.id, b: b.id, da, al, stimato: !primo });
        const chi = a.nome + ' & ' + b.nome;
        eventi.push({ t: da, c: '⚭', s: (primo && primo.tipo === 'Marriage' ? 'Si sposano ' : 'Insieme ') + chi });
        if (al != null) eventi.push({ t: al, c: '✂', s: 'Si separano ' + chi });
      }
      for (const cid of f.ch) {
        const figlio = nodi.get(cid); if (!figlio) continue;
        for (const gid of gen) {
          const g = nodi.get(gid), rel = (f.figli[cid] || {})[gid === f.f ? 'frel' : 'mrel'] || 'Birth', bio = rel === 'Birth';
          const pl = DB.people[cid].ev.find(e => e.tipo === 'Parental Link' && e.desc === fullName(DB.people[gid])), d = pl && pl.data;
          let da = d && d.y && d.mod !== 'a' ? frazione(d.y, d.m, d.d) : null, al = null;
          if (d) { if (d.mod === 'a' && d.y) al = frazione(d.y, d.m, d.d); else if ((d.mod === 'dal' || d.mod === 'tra') && d.y2) al = frazione(d.y2, d.m2, d.d2); }
          const datato = da != null;
          if (da == null) {
            const adozione = rel === 'Adopted' && DB.people[cid].ev.find(e => e.tipo === 'Adopted' && e.y);
            da = bio ? figlio.nato : adozione ? quando(adozione) : inizioCoppia != null ? inizioCoppia : figlio.nato + 3;
          }
          da = Math.max(da, figlio.nato + (bio ? 0 : 0.5), g.nato + 0.5);
          if (al != null) al = Math.max(al, da + 0.5);
          legami.push({ tipo: 'figlio', a: gid, b: cid, da, al, stimato: !bio && !datato, bio });
          if (!bio && datato) eventi.push({ t: da, c: '❦', s: 'Nuovo legame: ' + g.nome + ' e ' + figlio.nome });
          if (al != null) eventi.push({ t: al, c: '✂', s: 'Si scioglie il legame: ' + g.nome + ' e ' + figlio.nome });
        }
      }
    }
    for (const n of nodi.values()) {
      if (!n.stimata) eventi.push({ t: n.nato, c: '✶', s: 'Nasce ' + n.nome + ' ' + n.cognome });
      if (n.morto != null && quando(DB.people[n.id].d) != null) eventi.push({ t: n.morto, c: '†', s: 'Muore ' + n.nome + ' ' + n.cognome });
    }
    eventi.sort((a, b) => a.t - b.t);
    for (const n of nodi.values()) n.legami = legami.filter(x => x.a === n.id || x.b === n.id);
    const tempi = [...[...nodi.values()].flatMap(n => [n.nato, n.morto]), ...legami.flatMap(x => [x.da, x.al])].filter(x => x != null);
    const da = Math.floor(Math.min(...tempi)) - 1, a = Math.ceil(Math.max(new Date().getFullYear(), ...tempi)) + 1;
    return { nodi, legami, eventi, da: Number.isFinite(da) ? da : 1900, a };
  }

  // ---------------------------------------------------------------- inquadratura
  const comparsa = (n, t) => dolce((t - n.nato) / 1.5);
  /** quanto «succede» intorno a una persona in quel momento: sale qualche anno prima, poi si spegne piano */
  const vivacita = (e, t) => e == null ? 0 : dolce((t - e + 3) / 6) * Math.exp(-Math.max(0, t - e) / 14);
  function tutta() {
    const n = [...M.nodi.values()], x = n.map(p => p.x), y = n.map(p => p.y);
    return riquadro(Math.min(...x), Math.max(...x) + CW, Math.min(...y), Math.max(...y) + CH);
  }
  function riquadro(x0, x1, y0, y1) {
    const s = Math.min(1.7, (L - 120) / (x1 - x0), (A - RIGA - 130) / (y1 - y0));
    return { s, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  }
  /** «segue»: da vicino, dove stanno succedendo le cose (nomi leggibili); alla fine si allarga a tutta la famiglia */
  function inquadra(t) {
    const intera = tutta();
    let v = intera;
    if (SCELTE.segui === 'vivi') {
      let somma = 0, sx = 0, sy = 0;
      const pesi = [...M.nodi.values()].map(n => {
        let w = Math.max(vivacita(n.nato, t), vivacita(n.morto, t));
        for (const l of n.legami) w = Math.max(w, vivacita(l.da, t), vivacita(l.al, t));
        w = w * w + 1e-6; somma += w; sx += w * (n.x + CW / 2); sy += w * (n.y + CH / 2);
        return [n, w];
      });
      const cx = sx / somma, cy = sy / somma;
      const dx = Math.sqrt(pesi.reduce((q, [n, w]) => q + w * (n.x + CW / 2 - cx) ** 2, 0) / somma), dy = Math.sqrt(pesi.reduce((q, [n, w]) => q + w * (n.y + CH / 2 - cy) ** 2, 0) / somma);
      const s = Math.max(intera.s, 0.68, Math.min(1.35, (L - 120) / (4 * dx + 2 * CW), (A - RIGA - 130) / (3 * dy + 2 * CH)));
      const finale = dolce((t - (M.a - 7)) / 6), tra = (a, b) => a + (b - a) * finale;
      v = { s: tra(s, intera.s), cx: tra(cx, intera.cx), cy: tra(cy, intera.cy) };
    }
    return { s: v.s, dx: L / 2 - v.cx * v.s, dy: (A - RIGA) / 2 + 30 - v.cy * v.s };
  }

  // ---------------------------------------------------------------- disegno
  function tondo(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  /** ramo da genitore a figlio, che cresce da 0 a 1 */
  function ramo(g, a, b, cresce) {
    const ym = (a[1] + b[1]) / 2;
    g.beginPath(); g.moveTo(a[0], a[1]);
    for (let i = 1; i <= 24; i++) {
      const u = cresce * i / 24, v = 1 - u;
      g.lineTo((v * v * v + 3 * v * v * u) * a[0] + (3 * v * u * u + u * u * u) * b[0], v * v * v * a[1] + 3 * v * v * u * ym + 3 * v * u * u * ym + u * u * u * b[1]);
    }
    g.stroke();
  }

  function legame(g, x, t, S) {
    if (t < x.da) return;
    const a = M.nodi.get(x.a), b = M.nodi.get(x.b), cresce = dolce((t - x.da) / 1.5), rotto = x.al != null && t >= x.al;
    const dopo = rotto ? dolce((t - x.al) / 3) : 0;
    g.save();
    g.lineCap = 'round';
    g.globalAlpha = rotto ? 0.85 - 0.6 * dopo : 0.9;
    g.strokeStyle = rotto ? S.rotto : x.tipo === 'coppia' ? S.oro : (a.sesso === 'F' ? S.F : a.sesso === 'M' ? S.M : S.U);
    g.lineWidth = x.tipo === 'coppia' ? 5 : 3;
    if (x.stimato || (x.tipo === 'figlio' && !x.bio)) g.setLineDash([9, 8]);
    if (x.tipo === 'coppia') {
      const [s, d] = a.x <= b.x ? [a, b] : [b, a], p = [s.x + CW, s.y + CH / 2], q = [d.x, d.y + CH / 2];
      const vicini = q[0] > p[0] && q[0] - p[0] < CW && p[1] === q[1];
      const punto = vicini ? u => [p[0] + (q[0] - p[0]) * u, p[1]] : u => {           // lontani: un arco sopra le caselle
        const x0 = s.x + CW / 2, x1 = d.x + CW / 2, v = 1 - u, alto = Math.min(s.y, d.y) - 46;
        return [v * v * x0 + 2 * v * u * (x0 + x1) / 2 + u * u * x1, v * v * s.y + 2 * v * u * alto + u * u * d.y];
      };
      const traccia = (u0, u1) => { g.beginPath(); for (let i = 0; i <= 20; i++) { const [px, py] = punto(u0 + (u1 - u0) * i / 20); i ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); };
      if (rotto) { const vuoto = 0.08 + 0.2 * dopo; traccia(0, 0.5 - vuoto); traccia(0.5 + vuoto, 1); }
      else traccia(0, cresce);
      const [mx, my] = punto(0.5);
      g.setLineDash([]); g.fillStyle = g.strokeStyle; g.font = '22px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      if (cresce > 0.6) g.fillText(rotto ? '✂' : '⚭', mx, my - (vicini ? 14 : 8));
    } else {
      const p = [a.x + CW / 2, a.y + CH], q = [b.x + CW / 2, b.y];
      if (rotto) { g.setLineDash([3, 12]); ramo(g, p, q, 1); } else ramo(g, p, q, cresce);
    }
    g.restore();
  }

  function scritta(g, testo, x, y, largo) {
    let s = testo;
    while (s.length > 3 && g.measureText(s).width > largo) s = s.slice(0, -2) + '…';
    g.fillText(s, x, y);
  }

  function persona(g, n, t, S) {
    const c = comparsa(n, t);
    if (!c) return;
    const spento = n.morto != null ? dolce((t - n.morto) / 1.5) : 0, nuovo = 1 - tra01((t - n.nato) / 3), colore = S[n.sesso] || S.U;
    const k = 0.6 + 0.4 * c + 0.08 * Math.sin(Math.PI * tra01((t - n.nato) / 1.5));
    g.save();
    g.translate(n.x + CW / 2, n.y + CH / 2); g.scale(k, k); g.translate(-CW / 2, -CH / 2);
    g.globalAlpha = c * (1 - 0.62 * spento);
    if (nuovo > 0) { g.shadowColor = colore; g.shadowBlur = 40 * nuovo; }
    tondo(g, 0, 0, CW, CH, 14); g.fillStyle = S.carta; g.fill();
    g.shadowBlur = 0;
    g.lineWidth = 2.5; g.strokeStyle = spento > 0.5 ? S.tenue : colore; g.stroke();
    g.fillStyle = spento > 0.5 ? S.tenue : colore; tondo(g, 7, 9, 5, CH - 18, 2.5); g.fill();
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillStyle = spento > 0.5 ? S.tenue : S.testo;
    g.font = 'bold 15px Georgia, serif';
    aCapo(n.nome + ' ' + n.cognome, CW - 28, 'bold 15px Georgia, serif').forEach((r, i) => g.fillText(r, 20, 21 + 17 * i));
    g.font = '12px Georgia, serif'; g.fillStyle = S.tenue;
    scritta(g, spento > 0 ? n.anni + ' †' : n.anni.split(' – ')[0], 20, CH - 7, CW - 28);
    g.restore();
  }

  function lineaDelTempo(g, t, S) {
    const base = A - 62, px = 17;
    g.save();
    g.strokeStyle = S.tenue; g.fillStyle = S.tenue; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, base); g.lineTo(L, base); g.stroke();
    g.textAlign = 'center'; g.font = '17px Georgia, serif';
    for (let y = Math.floor(t - L / 2 / px); y <= t + L / 2 / px; y++) {
      const x = L / 2 + (y - t) * px, grande = y % 10 === 0, medio = y % 5 === 0;
      g.globalAlpha = 1 - 0.75 * Math.abs(x - L / 2) / (L / 2);
      g.beginPath(); g.moveTo(x, base); g.lineTo(x, base + (grande ? 16 : medio ? 11 : 6)); g.stroke();
      if (medio) g.fillText(String(y), x, base + 36);
    }
    const pile = new Map();
    for (const e of M.eventi) {
      const x = L / 2 + (e.t - t) * px; if (x < -10 || x > L + 10) continue;
      const k = Math.round(e.t), h = pile.get(k) || 0; if (h > 3) continue; pile.set(k, h + 1);
      g.globalAlpha = (e.t <= t ? 1 : 0.3) * (1 - 0.7 * Math.abs(x - L / 2) / (L / 2));
      g.fillStyle = e.c === '✂' ? S.rotto : e.c === '†' ? S.tenue : S.oro; g.font = '16px Georgia, serif'; g.fillText(e.c, x, base - 9 - h * 16);
    }
    g.globalAlpha = 1;
    g.strokeStyle = S.oro; g.fillStyle = S.oro; g.lineWidth = 3;
    g.beginPath(); g.moveTo(L / 2, base - 78); g.lineTo(L / 2, base + 16); g.stroke();
    g.beginPath(); g.moveTo(L / 2 - 9, base - 88); g.lineTo(L / 2 + 9, base - 88); g.lineTo(L / 2, base - 76); g.fill();
    // l'ultimo avvenimento, in parole
    const ultimi = M.eventi.filter(e => e.t <= t && t - e.t < 4).slice(-3);
    ultimi.forEach((e, i) => {
      g.globalAlpha = (1 - (t - e.t) / 4) * (i === ultimi.length - 1 ? 1 : 0.6);
      g.fillStyle = i === ultimi.length - 1 ? S.testo : S.tenue; g.font = 'italic 24px Georgia, serif';
      g.fillText(Math.floor(e.t) + ' · ' + tr(e.s), L / 2, base - 108 - (ultimi.length - 1 - i) * 30);
    });
    g.restore();
  }

  function disegna() {
    if (!cv || !M) return;
    const g = cv.getContext('2d'), S = STILI[SCELTE.stile], cielo = g.createLinearGradient(0, 0, 0, A);
    cielo.addColorStop(0, S.cielo[0]); cielo.addColorStop(1, S.cielo[1]);
    g.fillStyle = cielo; g.fillRect(0, 0, L, A);
    if (S.stelle) {                                       // sempre le stesse stelle, scorrono appena col tempo
      g.fillStyle = '#fff';
      for (let i = 0; i < 160; i++) { g.globalAlpha = 0.12 + (i % 7) / 16; g.fillRect((i * 977 + 31 - (T - M.da) * (1 + i % 3)) % L + (((i * 977 + 31 - (T - M.da) * (1 + i % 3)) % L) < 0 ? L : 0), (i * 541) % (A - RIGA), 1 + i % 2, 1 + i % 2); }
      g.globalAlpha = 1;
    }
    if (M.nodi.size) {
      const v = inquadra(T);
      g.save(); g.translate(v.dx, v.dy); g.scale(v.s, v.s);
      for (const x of M.legami) legame(g, x, T, S);
      for (const n of M.nodi.values()) persona(g, n, T, S);
      g.restore();
    }
    g.fillStyle = S.oro; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.font = 'bold 74px Georgia, serif'; g.fillText(String(Math.floor(T)), 36, 88);
    const vivi = [...M.nodi.values()].filter(n => n.nato <= T && (n.morto == null || n.morto > T)).length;
    g.font = 'italic 21px Georgia, serif'; g.fillStyle = S.tenue; g.fillText(tr('In vita: ' + vivi), 40, 122);
    g.textAlign = 'right'; g.font = 'italic 26px Georgia, serif';
    g.fillText(tr('La famiglia nel tempo'), L - 36, 52);
    lineaDelTempo(g, T, S);
  }

  // ---------------------------------------------------------------- comandi
  function aggiornaComandi() {
    const s = document.getElementById('tplay'); if (!s) return;
    s.textContent = gira ? '⏸ Pausa' : '▶ Play';
    document.getElementById('tbarra').value = T;
    const a = document.getElementById('tanno'); if (document.activeElement !== a) a.value = Math.floor(T);
  }
  function vai(anno) { T = Math.min(M.a, Math.max(M.da, +anno || M.da)); disegna(); aggiornaComandi(); }
  function passo(ora) {
    if (!gira) return;
    if (!cv || !cv.isConnected) return ferma();
    const dt = Math.min(0.1, (ora - ultimo) / 1000); ultimo = ora;
    T = Math.min(M.a, T + dt * SCELTE.velocita);
    disegna(); aggiornaComandi();
    if (T >= M.a) { gira = false; aggiornaComandi(); if (reg) setTimeout(() => reg && reg.stop(), 1500); return; }
    requestAnimationFrame(passo);
  }
  function play() {
    if (gira) return;
    if (T >= M.a) T = M.da;
    gira = true; ultimo = performance.now(); aggiornaComandi(); requestAnimationFrame(passo);
  }
  function pausa() { gira = false; aggiornaComandi(); }
  function ferma() {
    gira = false;
    if (reg) { const r = reg; reg = null; r.annullata = true; r.stop(); }
  }

  /** registra il filmato dall'inizio alla fine; resta tutto nel browser */
  function esporta(opz) {
    opz = opz || {};
    if (reg) return Promise.reject(new Error('Sto già registrando.'));
    if (typeof MediaRecorder === 'undefined' || !cv.captureStream) return Promise.reject(new Error('Questo browser non sa registrare video.'));
    const tipo = ['video/mp4;codecs=avc1.42E01F', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(x => MediaRecorder.isTypeSupported(x));
    const rec = new MediaRecorder(cv.captureStream(30), Object.assign({ videoBitsPerSecond: 8e6 }, tipo ? { mimeType: tipo } : {})), pezzi = [], prima = SCELTE.velocita;
    if (opz.velocita) SCELTE.velocita = opz.velocita;
    pausa(); vai(M.da);
    return new Promise(ok => {
      rec.ondataavailable = e => { if (e.data.size) pezzi.push(e.data); };
      rec.onstop = () => {
        SCELTE.velocita = prima; reg = null;
        const b = document.getElementById('tvideo'); if (b) b.textContent = '🎬 Esporta video';
        if (rec.annullata) return ok(null);
        const blob = new Blob(pezzi, { type: rec.mimeType || 'video/webm' });
        if (opz.scarica !== false) {
          const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
          a.download = 'famiglia-nel-tempo.' + (/mp4/.test(blob.type) ? 'mp4' : 'webm'); a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 60000);
          setBanner('Video salvato tra i download.');
        }
        ok(blob);
      };
      reg = rec; rec.start(500);
      const b = document.getElementById('tvideo'); if (b) b.textContent = '✕ Annulla registrazione';
      play();
    });
  }

  function vistaHtml() {
    const sc = (id, et, v, opz) => `<label>${et} <select id="${id}">${opz.map(([k, n]) => `<option value="${k}"${String(v) === String(k) ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`;
    return `<div class="card tempo">
      <div class="panelhead"><div><h2>La famiglia nel tempo</h2>
        <div class="hint">Le persone compaiono alla nascita, i legami quando cominciano; se finiscono si spezzano, e chi muore sbiadisce. Le linee tratteggiate hanno date stimate.</div>
        <div class="opz">
          ${sc('tchi', 'Chi mostrare', SCELTE.chi, [['tutto', 'tutti'], ['nuclei', 'la famiglia della persona scelta']])}
          ${sc('tsegui', 'Inquadratura', SCELTE.segui, [['vivi', 'da vicino, segue gli avvenimenti'], ['tutti', 'tutta la famiglia']])}
          ${sc('tvel', 'Velocità', SCELTE.velocita, [[2, 'lenta'], [5, 'normale'], [10, 'veloce'], [20, 'velocissima']])}
          ${sc('tstile', 'Stile', SCELTE.stile, Object.entries(STILI).map(([k, s]) => [k, s.nome]))}
          <button class="btn" id="tvideo">🎬 Esporta video</button>
        </div></div></div>
      <div class="tcomandi"><button class="btn primary" id="tplay">▶ Play</button>
        <input type="range" id="tbarra" step="0.1" aria-label="Scorri nel tempo">
        <label>Anno <input type="number" id="tanno" class="nn"></label></div>
      <canvas id="tcanvas" width="${L}" height="${A}" role="img" aria-label="La famiglia nel tempo"></canvas>
    </div>`;
  }
  function collega() {
    ferma();
    cv = document.getElementById('tcanvas'); M = modello();
    const barra = document.getElementById('tbarra'); barra.min = M.da; barra.max = M.a;
    if (T == null || T < M.da || T > M.a) T = M.da;
    document.getElementById('tplay').onclick = () => gira ? pausa() : play();
    barra.oninput = () => { const v = barra.value; pausa(); vai(v); };
    const anno = document.getElementById('tanno'); anno.min = M.da; anno.max = M.a;
    anno.onchange = () => { const v = anno.value; pausa(); vai(v); };
    for (const [id, k] of [['tchi', 'chi'], ['tsegui', 'segui'], ['tvel', 'velocita'], ['tstile', 'stile']])
      document.getElementById(id).onchange = e => { SCELTE[k] = k === 'velocita' ? +e.target.value : e.target.value; if (k === 'chi') M = modello(); disegna(); };
    document.getElementById('tvideo').onclick = () => {
      if (reg) { ferma(); pausa(); document.getElementById('tvideo').textContent = '🎬 Esporta video'; return; }
      const secondi = Math.ceil((M.a - M.da) / SCELTE.velocita + 2);
      setBanner('Registro il video: circa ' + secondi + ' secondi. Lascia questa pagina in primo piano.');
      esporta().catch(e => setBanner(e.message, true));
    };
    disegna(); aggiornaComandi();
  }
  return { vistaHtml, collega, ferma, vai, play, pausa, esporta, stato: () => ({ T, gira, da: M && M.da, a: M && M.a }), dati: () => M };
})();
