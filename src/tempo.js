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
  const SCELTE = { stile: 'notte', chi: 'tutto', segui: 'vivi', camera: 'regia', velocita: 1, zoom: 1, partenza: '', verso: 'avanti' };
  const FINE_UNIONE = ['Divorce', 'Separation', 'Annulment', 'Relationship End'];
  let M = null, T = null, gira = false, ultimo = 0, cv = null, reg = null, scena = null;   // scena: le persone dell'avvenimento in primo piano
  let piano = [], tratto = 0, inverso = false, finito = false;
  // un avvenimento per volta: ognuno ha il suo momento sullo schermo (secondi), gli anni vuoti scorrono in fretta
  const MOMENTO = 2.4, PER_ANNO = 0.12, PAUSA_MAX = 0.8, SICURA = { x0: 60, x1: L - 60, y0: 140, y1: 735 };   // riquadro libero da scritte
  // movimenti di camera: ingrandimento massimo e secondi per spostarsi da un avvenimento al successivo
  const CAMERE = {
    regia: { nome: 'regia: cambia a ogni avvenimento', max: 2.8, volo: 0.8 },
    avvicina: { nome: 'avvicinamento', max: 2.8, volo: 0.8 },
    allontana: { nome: 'allontanamento', max: 2.8, volo: 0.8 },
    carrello: { nome: 'carrellata laterale', max: 2.4, volo: 0.8 },
    giro: { nome: 'giro inclinato', max: 2.6, volo: 0.8 },
    drone: { nome: 'volo di drone', max: 2.2, volo: 1.1 },
    primi: { nome: 'primi piani', max: 3.6, volo: 0.6 },
    ampia: { nome: 'panoramica ampia', max: 1, volo: 1 },
    stacchi: { nome: 'stacchi da cinema', max: 2.8, volo: 0 }
  };
  const A_TURNO = ['avvicina', 'carrello', 'allontana', 'giro', 'stacchi'];
  const RITARDO = 1.7;                        // secondi: quanto aspetta chi nasce, mentre la camera scende dai genitori
  const stesso = (k, l) => [[k, l], [k, l]];
  const ALTRI = {                             // tipo: [per una persona, per più persone], ciascuno [senza luogo, con luogo]
    Engagement: [['{0} si fidanza', '{0} si fidanza a {1}'], ['{0} si fidanzano', '{0} si fidanzano a {1}']],
    Emigration: [['{0} emigra', '{0} emigra in {1}'], ['{0} emigrano', '{0} emigrano in {1}']],
    Immigration: [['{0} arriva da emigrante', '{0} arriva in {1}'], ['{0} arrivano da emigranti', '{0} arrivano in {1}']],
    Graduation: stesso('{0}: diploma o laurea', '{0}: diploma o laurea a {1}'),
    'Military Service': stesso('{0}: servizio militare', '{0}: servizio militare a {1}'),
    Retirement: [['{0} va in pensione', '{0} va in pensione a {1}'], ['{0} vanno in pensione', '{0} vanno in pensione a {1}']],
    Naturalization: stesso('{0}: nuova cittadinanza', '{0}: nuova cittadinanza, {1}')
  };
  const frase = e => e.v.reduce((s, v, i) => s.split('{' + i + '}').join(v), tr(e.k));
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
      nodi.set(id, { id, x: pos.x, y: pos.y * 1.35, nato, nP: !!(p.b && p.b.m), mP: !!(p.d && p.d.m), stimata: c.stimata.has(id), morto, sesso: p.g, nome: p.n || '?', cognome: p.s || '', anni: (c.stimata.has(id) ? '?' : String(p.b.y)) + (p.d ? ' – ' + (p.d.y || '?') : '') });
    }
    const legami = [];
    for (const f of Object.values(DB.families)) {
      const gen = [f.f, f.m].filter(x => nodi.has(x));
      let inizioCoppia = null;
      if (gen.length === 2) {
        const [a, b] = gen.map(x => nodi.get(x)), primo = f.evd.find(e => e.tipo === 'Marriage' && e.y) || f.evd.find(e => e.tipo === 'Relationship Start' && e.y);
        const nati = f.ch.filter(x => nodi.has(x) && f.figli[x] && f.figli[x].frel === 'Birth' && f.figli[x].mrel === 'Birth').map(x => nodi.get(x).nato);
        const da = primo ? quando(primo) : nati.length ? Math.min(...nati) - 0.8 : Math.max(a.nato, b.nato) + 25;
        const fine = f.evd.find(e => FINE_UNIONE.includes(e.tipo)), al = fine ? (quando(fine) != null ? quando(fine) : da + 5) : null;
        inizioCoppia = da;
        legami.push({ tipo: 'coppia', a: a.id, b: b.id, da, al, fine: fine && fine.tipo, daP: !!(primo && primo.m), alP: !!(fine && fine.m), stimato: !primo, sposi: !!(primo && primo.tipo === 'Marriage') });
      }
      for (const cid of f.ch) {
        const figlio = nodi.get(cid); if (!figlio) continue;
        for (const gid of gen) {
          const g = nodi.get(gid), rel = (f.figli[cid] || {})[gid === f.f ? 'frel' : 'mrel'] || 'Birth', bio = rel === 'Birth';
          const pl = DB.people[cid].ev.find(e => e.tipo === 'Parental Link' && e.desc === fullName(DB.people[gid])), d = pl && pl.data;
          let da = d && d.y && d.mod !== 'a' ? frazione(d.y, d.m, d.d) : null, al = null, daP = !!(d && d.m), alP = false;
          if (d) { if (d.mod === 'a' && d.y) { al = frazione(d.y, d.m, d.d); alP = !!d.m; } else if ((d.mod === 'dal' || d.mod === 'tra') && d.y2) { al = frazione(d.y2, d.m2, d.d2); alP = !!d.m2; } }
          const datato = da != null;
          if (da == null) {
            const adozione = rel === 'Adopted' && DB.people[cid].ev.find(e => e.tipo === 'Adopted' && e.y);
            da = bio ? figlio.nato : adozione ? quando(adozione) : inizioCoppia != null ? inizioCoppia : figlio.nato + 3;
            daP = !!(adozione && adozione.m);
          }
          legami.push({ tipo: 'figlio', a: gid, b: cid, da, al, daP, alP, stimato: !bio && !datato, datato, bio });
        }
      }
    }
    ordina(nodi, legami);
    const eventi = [], pieno = id => (nodi.get(id).nome + ' ' + nodi.get(id).cognome).trim();
    const metti = (t, c, chi, k, v, altro) => eventi.push(Object.assign({ t, c, chi, k, v }, altro));
    for (const x of legami) {
      const a = nodi.get(x.a), b = nodi.get(x.b), chi = [x.a, x.b], coppia = x.tipo === 'coppia';
      if (coppia) {
        const nomi = a.nome + ' & ' + b.nome;
        metti(x.da, '⚭', chi, x.sposi ? 'Si sposano {0}' : 'Insieme {0}', [nomi], { coppia });
        if (x.al != null) metti(x.al, '✂', chi, x.fine === 'Divorce' ? 'Divorziano {0}' : x.fine === 'Annulment' ? 'Matrimonio annullato: {0}' : 'Si separano {0}', [nomi], { coppia });
      } else {
        if (!x.bio && x.datato) metti(x.da, '❦', chi, 'Nuovo legame: {0}', [a.nome + ' & ' + b.nome]);
        if (x.al != null) metti(x.al, '✂', chi, 'Si scioglie il legame: {0}', [a.nome + ' & ' + b.nome]);
      }
    }
    for (const n of nodi.values()) {
      if (!n.stimata) {
        const genitori = [...new Set(legami.filter(x => x.tipo === 'figlio' && x.bio && x.b === n.id).map(x => x.a))].slice(0, 2);
        const figlio = n.sesso === 'F' ? 'figlia di' : n.sesso === 'M' ? 'figlio di' : 'da';
        const k = !genitori.length ? 'Nasce {0}' : 'Nasce {0}, ' + figlio + (genitori.length > 1 ? ' {1} e {2}' : ' {1}');
        metti(n.nato, '✶', [n.id, ...genitori], k, [pieno(n.id), ...genitori.map(pieno)], genitori.length ? { nasce: n.id, genitori } : null);
        if (genitori.length) n.rit = RITARDO;                       // prima i genitori, poi la linea, poi chi nasce
      }
      if (n.morto != null && quando(DB.people[n.id].d) != null) metti(n.morto, '†', [n.id], 'Muore {0}', [pieno(n.id)]);
    }
    // gli altri avvenimenti che raccontano qualcosa: chi li vive insieme ha una sola didascalia
    const altri = new Map();
    const annota = (e, ids) => {
      const testi = ALTRI[e.tipo]; if (!testi || !e.y) return;
      const luogo = e.p && DB.places[e.p] ? DB.places[e.p].name : '', k = e.tipo + '|' + quando(e) + '|' + luogo;
      const v = altri.get(k) || altri.set(k, { e, luogo, chi: new Set() }).get(k);
      ids.forEach(id => nodi.has(id) && v.chi.add(id));
    };
    for (const n of nodi.values()) for (const e of DB.people[n.id].ev) if (e.ruolo === 'Primary') annota(e, [n.id]);
    for (const fam of Object.values(DB.families)) for (const e of fam.evd) annota(e, [fam.f, fam.m].filter(Boolean));
    for (const { e, luogo, chi } of altri.values()) {
      const ids = [...chi]; if (!ids.length) continue;
      const nomi = ids.length === 1 ? pieno(ids[0]) : ids.map(id => nodi.get(id).nome).join(' & ');
      const [uno, tanti] = ALTRI[e.tipo], [k, kLuogo] = ids.length === 1 ? uno : tanti;
      const t = Math.max(quando(e), ...ids.map(id => nodi.get(id).nato + 0.1));
      metti(t, '•', ids, luogo ? kLuogo : k, [nomi, luogo]);
    }
    eventi.sort((a, b) => a.t - b.t);
    const tempi = [...[...nodi.values()].flatMap(n => [n.nato, n.morto]), ...legami.flatMap(x => [x.da, x.al])].filter(x => x != null);
    const da = Math.floor(Math.min(...tempi)) - 1, a = Math.ceil(Math.max(new Date().getFullYear(), ...tempi)) + 1;
    // l'orologio dello schermo: per ogni istante con un avvenimento un momento tutto suo
    const inizio = Number.isFinite(da) ? da : 1900, istanti = [...new Set(eventi.map(e => e.t))], anni = [inizio], secondi = [0];
    const segna = (t, s) => { anni.push(t); secondi.push(secondi[secondi.length - 1] + s); };
    const lungo = istanti.map(t => MOMENTO + (eventi.some(e => e.t === t && e.genitori) ? RITARDO : 0));
    istanti.forEach((t, i) => segna(t, i ? lungo[i - 1] + Math.min(PAUSA_MAX, (t - istanti[i - 1]) * PER_ANNO) : 1));
    segna(Math.max(a, anni[anni.length - 1] + 1), (lungo[lungo.length - 1] || MOMENTO) + 3);           // coda: si riguarda tutta la famiglia
    return { nodi, legami, eventi, istanti, anni, secondi, da: inizio, a: anni[anni.length - 1] };
  }
  /** avvenimenti dello stesso anno senza il mese: un ordine plausibile (nascite, unioni, nuovi legami, rotture, morti) */
  function ordina(nodi, legami) {
    const anni = new Map();
    const metti = (ogg, campo, preciso, rango) => {
      const v = ogg[campo]; if (v == null || preciso || !Number.isInteger(v)) return;
      const k = v + '|' + rango; (anni.get(k) || anni.set(k, []).get(k)).push([ogg, campo, v, rango]);
    };
    const inOrdine = [...nodi.values()].sort((a, b) => a.y - b.y || a.x - b.x);
    for (const n of inOrdine) { metti(n, 'nato', n.nP, 0); metti(n, 'morto', n.mP, 4); }
    for (const x of legami) { if (x.tipo === 'coppia') metti(x, 'da', x.daP, 1); else if (!x.bio) metti(x, 'da', x.daP, 2); metti(x, 'al', x.alP, 3); }
    const fasce = [[0, 0.34], [0.36, 0.54], [0.55, 0.65], [0.66, 0.78], [0.8, 0.98]];
    for (const gruppo of anni.values()) gruppo.forEach(([ogg, campo, v, r], i) => { ogg[campo] = v + fasce[r][0] + (fasce[r][1] - fasce[r][0]) * (i + 0.5) / gruppo.length; });
    // ogni legame compare dopo le persone e dura almeno un poco
    for (const n of nodi.values()) if (n.morto != null) n.morto = Math.max(n.morto, n.nato + 0.2);
    for (const x of legami) {
      const a = nodi.get(x.a), b = nodi.get(x.b);
      x.da = x.tipo === 'figlio' && x.bio ? Math.max(b.nato, a.nato + 0.15) : Math.max(x.da, a.nato + 0.15, b.nato + 0.15);
      if (x.al != null) x.al = Math.max(x.al, x.da + 0.2);
    }
  }

  // ---------------------------------------------------------------- orologio e inquadratura
  function fra(da, a, x) {                                            // interpolazione tra due scale parallele
    if (x <= da[0]) return a[0];
    let i = 0, j = da.length - 1;
    if (x >= da[j]) return a[j];
    while (j - i > 1) { const m = (i + j) >> 1; da[m] <= x ? i = m : j = m; }
    return a[i] + (a[j] - a[i]) * (x - da[i]) / (da[j] - da[i] || 1);
  }
  const orologio = anno => fra(M.anni, M.secondi, anno), annoDi = sec => fra(M.secondi, M.anni, sec);
  /** quanto è avanti un'animazione cominciata nell'anno `inizio`, misurata in secondi di schermo */
  const avanzato = (inizio, t, durata, dopo) => inizio > t ? 0 : dolce((orologio(t) - orologio(inizio) - (dopo || 0)) / (durata || 0.8));
  const comparsa = (n, t) => avanzato(n.nato, t, 0.8, n.rit);
  const unisci = (p, q) => !p ? q.slice() : !q ? p : [Math.min(p[0], q[0]), Math.max(p[1], q[1]), Math.min(p[2], q[2]), Math.max(p[3], q[3])];
  const casella = (n, m) => [n.x - m, n.x + CW + m, n.y - m, n.y + CH + m];
  const tutta = () => [...M.nodi.values()].reduce((r, n) => unisci(r, casella(n, 20)), null);
  const scala = r => Math.min((SICURA.x1 - SICURA.x0) / (r[1] - r[0]), (SICURA.y1 - SICURA.y0) / (r[3] - r[2]));
  /** l'avvenimento in primo piano: l'ultimo cominciato, o il prossimo mentre la camera gli va incontro */
  function primoPiano(t) {
    const u = orologio(t), volo = CAMERE[SCELTE.camera].volo;
    let i = -1;
    while (i + 1 < M.istanti.length && orologio(M.istanti[i + 1]) - volo <= u) i++;
    if (i < 0) return null;
    return { i, k: volo ? dolce((u - (orologio(M.istanti[i]) - volo)) / volo) : 1 };
  }
  const diAllora = i => M.eventi.filter(e => e.t === M.istanti[i]);
  const persone = i => [...new Set(diAllora(i).flatMap(e => e.chi))];
  /** l'inquadratura dell'avvenimento `i` quando ne è passata la frazione `h`: non taglia mai chi ne è protagonista */
  function vista(i, h) {
    const nome = SCELTE.camera === 'regia' ? A_TURNO[i % A_TURNO.length] : SCELTE.camera;
    let r = persone(i).reduce((q, id) => unisci(q, casella(M.nodi.get(id), 30)), null);
    if (diAllora(i).some(e => e.coppia)) r = [r[0], r[1], r[2], r[3] + 50];
    const hi = Math.min(CAMERE[SCELTE.camera].max, scala(r)), morbido = dolce(h);
    const v = { cx: (r[0] + r[1]) / 2, cy: (r[2] + r[3]) / 2, s: hi, rot: 0, r };
    const da = (a, b, k) => hi * (a + (b - a) * k);
    if (nome === 'avvicina') v.s = da(0.5, 1, morbido);
    else if (nome === 'allontana') v.s = da(1, 0.5, morbido);
    else if (nome === 'drone') v.s = da(0.65, 0.85, morbido);
    else if (nome === 'primi') v.s = da(0.88, 1, morbido);
    else if (nome === 'ampia') v.s = da(0.7, 1, morbido);
    else if (nome === 'stacchi') v.s = da(0.5, 1, h < 0.35 ? 0 : 1);
    else if (nome === 'giro') { v.s = da(0.62, 0.86, morbido); v.rot = -0.09 + 0.18 * morbido; }
    else if (nome === 'carrello') {
      v.s = da(0.8, 0.8, 0);
      const gioco = Math.max(0, ((SICURA.x1 - SICURA.x0) / v.s - (r[1] - r[0])) / 2), corsa = Math.min(gioco, 260 / v.s);
      v.cx += (i % 2 ? -1 : 1) * corsa * (2 * morbido - 1);
    }
    return v;
  }
  /** la nascita: i genitori, poi giù lungo la linea, poi la famiglia insieme. `sec` = secondi dall'arrivo */
  function vistaNascita(e, sec) {
    const max = CAMERE[SCELTE.camera].max, riq = ids => ids.reduce((q, id) => unisci(q, casella(M.nodi.get(id), 40)), null);
    const inq = (r, s) => ({ cx: (r[0] + r[1]) / 2, cy: (r[2] + r[3]) / 2, s: Math.min(max, scala(r), s || Infinity), rot: 0, r });
    const tutti = riq([e.nasce, ...e.genitori]), su = inq(riq(e.genitori), 2.2), giu = inq(riq([e.nasce]), su.s * 1.15), insieme = inq(tutti);
    const tra = (a, b, k) => ({ cx: a.cx + (b.cx - a.cx) * k, cy: a.cy + (b.cy - a.cy) * k, s: a.s + (b.s - a.s) * k, rot: 0, r: tutti });
    return sec < 2.1 ? tra(su, giu, dolce((sec - 0.6) / 1.3)) : tra(giu, insieme, dolce((sec - 2.1) / 1));
  }
  function inquadra(t) {
    const intera = tutta(), tutto = { cx: (intera[0] + intera[1]) / 2, cy: (intera[2] + intera[3]) / 2, s: Math.min(1.7, scala(intera)), rot: 0, r: intera };
    const tra = (a, b, k) => a + (b - a) * k;
    const misto = (a, b, k) => ({ cx: tra(a.cx, b.cx, k), cy: tra(a.cy, b.cy, k), s: tra(a.s, b.s, k), rot: tra(a.rot, b.rot, k) });
    let v = tutto;
    const f = SCELTE.segui === 'vivi' && primoPiano(t);
    if (f) {
      const C = CAMERE[SCELTE.camera], u = orologio(t), arrivo = orologio(M.istanti[f.i]);
      const nascita = i => diAllora(i).find(e => e.genitori);
      const sosta = (i, h, sec) => nascita(i) ? vistaNascita(nascita(i), sec) : vista(i, h);
      if (f.k < 1) {                                                  // in volo dal precedente
        const a = f.i ? sosta(f.i - 1, 1, 99) : tutto, b = sosta(f.i, 0, 0);
        v = misto(a, b, f.k);
        // se il salto è lungo la camera si alza a metà del volo; il drone sale fino a vedere tutti
        const alto = SCELTE.camera === 'drone' ? tutto.s : Math.min(a.s, b.s, Math.max(tutto.s, scala(unisci(a.r, b.r))));
        v.s = tra(v.s, alto, 4 * f.k * (1 - f.k) * (SCELTE.camera === 'drone' ? 1 : 0.75));
      } else {
        const poi = f.i + 1 < M.istanti.length ? orologio(M.istanti[f.i + 1]) - C.volo : arrivo + MOMENTO;
        v = sosta(f.i, tra01((u - arrivo) / Math.max(0.3, poi - arrivo)), u - arrivo);
      }
      const fine = dolce((u - (orologio(M.a) - 2.5)) / 2);
      v = misto(v, tutto, fine);
    }
    const s2 = v.s * SCELTE.zoom;
    return { s: s2, rot: v.rot, dx: (SICURA.x0 + SICURA.x1) / 2 - v.cx * s2, dy: (SICURA.y0 + SICURA.y1) / 2 - v.cy * s2 };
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
    const a = M.nodi.get(x.a), b = M.nodi.get(x.b), nascita = x.tipo === 'figlio' && x.bio && b.rit && x.da === b.nato, cresce = nascita ? avanzato(x.da, t, 1.2, 0.6) : avanzato(x.da, t), rotto = x.al != null && t >= x.al;
    const dopo = rotto ? avanzato(x.al, t, 2) : 0;
    g.save();
    g.lineCap = 'round';
    g.globalAlpha = rotto ? 0.85 - 0.6 * dopo : 0.9;
    g.strokeStyle = rotto ? S.rotto : x.tipo === 'coppia' ? S.oro : (a.sesso === 'F' ? S.F : a.sesso === 'M' ? S.M : S.U);
    g.lineWidth = x.tipo === 'coppia' ? 5 : 3;
    if (x.stimato || (x.tipo === 'figlio' && !x.bio)) g.setLineDash([9, 8]);
    if (x.tipo === 'coppia') {
      const [s, d] = a.x <= b.x ? [a, b] : [b, a], p = [s.x + CW / 2, s.y + CH], q = [d.x + CW / 2, d.y + CH];
      const sotto = Math.max(p[1], q[1]) + Math.min(84, 58 + (q[0] - p[0]) * 0.03), mezzo = [(p[0] + q[0]) / 2, sotto];
      const punto = u => { const v = 1 - u; return [v * v * p[0] + 2 * v * u * mezzo[0] + u * u * q[0], v * v * p[1] + 2 * v * u * mezzo[1] + u * u * q[1]]; };
      const traccia = (u0, u1) => { g.beginPath(); for (let i = 0; i <= 24; i++) { const [px, py] = punto(u0 + (u1 - u0) * i / 24); i ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); };
      g.lineWidth = 7;
      if (rotto) { const vuoto = 0.08 + 0.2 * dopo; traccia(0, 0.5 - vuoto); traccia(0.5 + vuoto, 1); }
      else traccia(0, cresce);
      if (cresce > 0.5) {
        const [mx, my] = punto(0.5);
        g.setLineDash([]); g.fillStyle = S.carta; g.beginPath(); g.arc(mx, my, 17, 0, 7); g.fill(); g.lineWidth = 2.5; g.stroke();
        g.fillStyle = g.strokeStyle; g.font = '24px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(rotto ? '✂' : '⚭', mx, my + 1);
      }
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
    const spento = n.morto != null ? avanzato(n.morto, t) : 0, nuovo = 1 - avanzato(n.nato, t, 2.5, n.rit), colore = S[n.sesso] || S.U;
    const k = 0.6 + 0.4 * c + 0.1 * Math.sin(Math.PI * c);
    g.save();
    g.translate(n.x + CW / 2, n.y + CH / 2); g.scale(k, k); g.translate(-CW / 2, -CH / 2);
    const acceso = scena && scena.has(n.id);
    g.globalAlpha = c * (1 - 0.62 * spento) * (scena && !acceso ? 0.5 : 1);
    if (nuovo > 0) { g.shadowColor = colore; g.shadowBlur = 40 * nuovo; }
    tondo(g, 0, 0, CW, CH, 14); g.fillStyle = S.carta; g.fill();
    g.shadowBlur = 0;
    g.lineWidth = 2.5; g.strokeStyle = spento > 0.5 ? S.tenue : colore; g.stroke();
    if (spento > 0) {                                                // lutto: una cornice nera sfumata intorno
      g.save(); g.globalAlpha = 0.85 * spento * c;
      g.shadowColor = '#000'; g.shadowBlur = 14; g.strokeStyle = '#050505'; g.lineWidth = 9; tondo(g, -6, -6, CW + 12, CH + 12, 18); g.stroke();
      g.shadowBlur = 0; g.strokeStyle = 'rgba(190,190,200,.35)'; g.lineWidth = 1.2; tondo(g, -11.5, -11.5, CW + 23, CH + 23, 22); g.stroke();
      g.restore();
    }
    g.fillStyle = spento > 0.5 ? S.tenue : colore; tondo(g, 7, 9, 5, CH - 18, 2.5); g.fill();
    if (acceso) { g.lineWidth = 3; g.strokeStyle = S.oro; g.shadowColor = S.oro; g.shadowBlur = 18; tondo(g, -5, -5, CW + 10, CH + 10, 17); g.stroke(); g.shadowBlur = 0; g.globalAlpha = c; }
    if (n.id === SCELTE.partenza) { g.lineWidth = 4; g.strokeStyle = S.oro; tondo(g, -7, -7, CW + 14, CH + 14, 19); g.stroke(); }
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
      const f = primoPiano(T), fresco = f && orologio(T) - orologio(M.istanti[f.i]) < MOMENTO + PAUSA_MAX;
      scena = fresco ? new Set(persone(f.i)) : null;
      const v = inquadra(T);
      const mx = (SICURA.x0 + SICURA.x1) / 2, my = (SICURA.y0 + SICURA.y1) / 2;
      g.save(); g.translate(mx, my); g.rotate(v.rot); g.translate(v.dx - mx, v.dy - my); g.scale(v.s, v.s);
      for (const x of M.legami) legame(g, x, T, S);
      for (const n of M.nodi.values()) persona(g, n, T, S);
      g.restore();
    }
    for (const [y0, y1] of [[0, 150], [A, A - 190]]) {                    // veli: le scritte restano leggibili
      const velo = g.createLinearGradient(0, y0, 0, y1), c = S.cielo[y0 ? 1 : 0];
      velo.addColorStop(0, c); velo.addColorStop(0.6, c + 'd0'); velo.addColorStop(1, c + '00');
      g.fillStyle = velo; g.fillRect(0, Math.min(y0, y1), L, Math.abs(y1 - y0));
    }
    const f = primoPiano(T);
    if (f && scena) {
      const font = 'italic 30px Georgia, serif';
      g.font = font; g.textAlign = 'center';
      const righe = diAllora(f.i).slice(0, 2).flatMap(e => aCapo(Math.floor(e.t) + ' · ' + frase(e), 820, font)).slice(0, 3);
      g.font = font;
      const largo = Math.max(...righe.map(r => g.measureText(r).width)) + 56, alto = righe.length * 38 + 16;
      g.globalAlpha = 0.82 * f.k; g.fillStyle = S.carta; tondo(g, (L - largo) / 2, 62, largo, alto, 18); g.fill();
      g.globalAlpha = f.k; g.lineWidth = 1.5; g.strokeStyle = S.oro; g.stroke();
      g.fillStyle = S.testo; g.textBaseline = 'alphabetic';
      righe.forEach((r, i) => g.fillText(r, L / 2, 98 + i * 38));
      g.globalAlpha = 1;
    }
    g.fillStyle = S.oro; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.font = 'bold 74px Georgia, serif'; g.fillText(String(Math.floor(T)), 36, 88);
    const vivi = [...M.nodi.values()].filter(n => n.nato <= T && (n.morto == null || n.morto > T)).length;
    g.font = 'italic 21px Georgia, serif'; g.fillStyle = S.tenue; g.fillText(tr('In vita: ' + vivi), 40, 122);
    g.textAlign = 'right'; g.font = 'italic 26px Georgia, serif';
    g.fillText(tr('La famiglia nel tempo'), L - 36, 52);
    lineaDelTempo(g, T, S);
  }

  // ---------------------------------------------------------------- percorso e comandi
  /** i tratti da percorrere: dall'inizio o dalla persona scelta, in avanti, indietro o entrambi */
  function percorso() {
    const p = M.nodi.get(SCELTE.partenza), b = p ? annoDi(orologio(p.nato) + (p.rit || 0) + 1) : null, v = SCELTE.verso;
    const avanti = { da: b != null ? b : M.da, a: M.a }, indietro = { da: b != null ? b : M.a, a: M.da };
    return v === 'avanti' ? [avanti] : v === 'indietro' ? [indietro] : v === 'ia' ? [indietro, avanti] : [avanti, indietro];
  }
  function prepara() { piano = percorso(); tratto = 0; finito = false; inverso = false; T = piano[0].da; }
  const durata = () => percorso().reduce((s, x) => s + Math.abs(orologio(x.a) - orologio(x.da)), 0) / SCELTE.velocita;
  function aggiornaComandi() {
    const s = document.getElementById('tplay'); if (!s) return;
    s.textContent = gira && !inverso ? '⏸ Pausa' : '▶ Play';
    document.getElementById('tinv').textContent = gira && inverso ? '⏸ Pausa' : '◀ Indietro';
    document.getElementById('tbarra').value = T;
    const a = document.getElementById('tanno'); if (document.activeElement !== a) a.value = Math.floor(T);
  }
  function vai(anno) { T = Math.min(M.a, Math.max(M.da, +anno || M.da)); finito = false; disegna(); aggiornaComandi(); }
  function passo(ora) {
    if (!gira) return;
    if (!cv || !cv.isConnected) return ferma();
    const dt = Math.min(0.1, (ora - ultimo) / 1000); ultimo = ora;
    const x = piano[tratto], verso = inverso ? -1 : Math.sign(x.a - x.da) || 1, meta = inverso ? M.da : x.a;
    T = annoDi(orologio(T) + verso * dt * SCELTE.velocita);
    const arrivato = verso > 0 ? T >= meta : T <= meta;
    if (arrivato) T = meta;
    disegna(); aggiornaComandi();
    if (arrivato) {
      if (!inverso && tratto + 1 < piano.length) T = piano[++tratto].da;
      else { gira = false; finito = !inverso; aggiornaComandi(); if (reg) setTimeout(() => reg && reg.stop(), 1500); return; }
    }
    requestAnimationFrame(passo);
  }
  const avvia = () => { gira = true; ultimo = performance.now(); aggiornaComandi(); requestAnimationFrame(passo); };
  function play() {
    if (gira && !inverso) return;
    if (finito) prepara();
    inverso = false;
    if (!gira) avvia(); else aggiornaComandi();
  }
  function indietro() {
    if (gira && inverso) return pausa();
    inverso = true; finito = false;
    if (T <= M.da) T = M.a;
    if (!gira) avvia(); else aggiornaComandi();
  }
  function pausa() { gira = false; aggiornaComandi(); }
  function ferma() {
    gira = false;
    if (reg) { const r = reg; reg = null; r.annullata = true; r.stop(); }
  }
  function intero(si) {
    const c = document.querySelector('.card.tempo'); if (!c) return;
    c.classList.toggle('intero', si);
    const b = document.getElementById('tintero'); b.textContent = si ? '✕ Esci da schermo intero' : '⛶ Schermo intero'; b.setAttribute('aria-pressed', si);
    try {
      if (si && c.requestFullscreen) c.requestFullscreen().catch(() => {});
      else if (!si && document.fullscreenElement) document.exitFullscreen();
    } catch (e) { /* resta comunque a tutta finestra */ }
  }
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && document.querySelector('.card.tempo.intero')) intero(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.querySelector('.card.tempo.intero')) { e.stopPropagation(); intero(false); } }, true);

  /** registra il filmato dall'inizio alla fine; resta tutto nel browser */
  function esporta(opz) {
    opz = opz || {};
    if (reg) return Promise.reject(new Error('Sto già registrando.'));
    if (typeof MediaRecorder === 'undefined' || !cv.captureStream) return Promise.reject(new Error('Questo browser non sa registrare video.'));
    const tipo = ['video/mp4;codecs=avc1.42E01F', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(x => MediaRecorder.isTypeSupported(x));
    const rec = new MediaRecorder(cv.captureStream(30), Object.assign({ videoBitsPerSecond: 8e6 }, tipo ? { mimeType: tipo } : {})), pezzi = [], prima = SCELTE.velocita;
    if (opz.velocita) SCELTE.velocita = opz.velocita;
    pausa(); prepara(); disegna();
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
        <div class="hint">Un avvenimento per volta: le persone compaiono alla nascita, i legami quando cominciano; se finiscono si spezzano, e chi muore sbiadisce. Le linee tratteggiate hanno date stimate.</div>
        <div class="opz">
          ${sc('tchi', 'Chi mostrare', SCELTE.chi, [['tutto', 'tutti'], ['nuclei', 'la famiglia della persona scelta']])}
          <label>Parti da <select id="tpart"><option value="">l’inizio della storia</option></select></label>
          ${sc('tverso', 'Verso', SCELTE.verso, [['avanti', 'avanti nel tempo'], ['indietro', 'indietro nel tempo'], ['ia', 'prima indietro, poi avanti'], ['ai', 'prima avanti, poi indietro']])}
          ${sc('tsegui', 'Inquadratura', SCELTE.segui, [['vivi', 'da vicino, segue gli avvenimenti'], ['tutti', 'tutta la famiglia']])}
          ${sc('tcam', 'Movimento di camera', SCELTE.camera, Object.entries(CAMERE).map(([k, c]) => [k, c.nome]))}
          <label>Zoom <input type="range" id="tzoom" min="0.5" max="2" step="0.05" value="${SCELTE.zoom}"></label>
          ${sc('tvel', 'Velocità', SCELTE.velocita, [[0.6, 'lenta'], [1, 'normale'], [2, 'veloce'], [4, 'velocissima']])}
          ${sc('tstile', 'Stile', SCELTE.stile, Object.entries(STILI).map(([k, s]) => [k, s.nome]))}
          <button class="btn" id="tvideo">🎬 Esporta video</button>
        </div></div></div>
      <div class="tcomandi"><button class="btn primary" id="tplay">▶ Play</button><button class="btn" id="tinv">◀ Indietro</button>
        <input type="range" id="tbarra" step="0.05" aria-label="Scorri nel tempo">
        <label>Anno <input type="number" id="tanno" class="nn"></label>
        <button class="btn" id="tintero" aria-pressed="false">⛶ Schermo intero</button></div>
      <canvas id="tcanvas" width="${L}" height="${A}" role="img" aria-label="La famiglia nel tempo"></canvas>
    </div>`;
  }
  function collega() {
    ferma();
    cv = document.getElementById('tcanvas');
    if (SCELTE.partenza && !DB.people[SCELTE.partenza]) SCELTE.partenza = '';
    M = modello();
    const part = document.getElementById('tpart');
    const riempi = () => {
      part.length = 1;
      [...M.nodi.values()].sort((a, b) => (a.cognome + a.nome).localeCompare(b.cognome + b.nome)).forEach(n => { const o = new Option(n.nome + ' ' + n.cognome, n.id, false, n.id === SCELTE.partenza); o.setAttribute('data-nt', ''); part.add(o); });
      part.value = M.nodi.has(SCELTE.partenza) ? SCELTE.partenza : '';
    };
    riempi();
    const barra = document.getElementById('tbarra'); barra.min = M.da; barra.max = M.a;
    const tenuto = T; prepara(); if (tenuto != null && tenuto >= M.da && tenuto <= M.a) T = tenuto;
    document.getElementById('tplay').onclick = () => gira && !inverso ? pausa() : play();
    document.getElementById('tinv').onclick = indietro;
    document.getElementById('tintero').onclick = () => intero(!document.querySelector('.card.tempo.intero'));
    barra.oninput = () => { const v = barra.value; pausa(); vai(v); };
    const anno = document.getElementById('tanno'); anno.min = M.da; anno.max = M.a;
    anno.onchange = () => { const v = anno.value; pausa(); vai(v); };
    for (const [id, k] of [['tchi', 'chi'], ['tpart', 'partenza'], ['tverso', 'verso'], ['tsegui', 'segui'], ['tcam', 'camera'], ['tvel', 'velocita'], ['tstile', 'stile']])
      document.getElementById(id).onchange = e => {
        SCELTE[k] = k === 'velocita' ? +e.target.value : e.target.value;
        if (k === 'chi') { M = modello(); riempi(); barra.min = M.da; barra.max = M.a; }
        if (k === 'chi' || k === 'partenza' || k === 'verso') { pausa(); prepara(); }
        disegna(); aggiornaComandi();
      };
    document.getElementById('tzoom').oninput = e => { SCELTE.zoom = +e.target.value; disegna(); };
    document.getElementById('tvideo').onclick = () => {
      if (reg) { ferma(); pausa(); document.getElementById('tvideo').textContent = '🎬 Esporta video'; return; }
      setBanner('Registro il video: circa ' + Math.ceil(durata() + 2) + ' secondi. Lascia questa pagina in primo piano.');
      esporta().catch(e => setBanner(e.message, true));
    };
    disegna(); aggiornaComandi();
  }
  /** dove cade una casella nel fotogramma (per le prove e per chi vuole verificare l'inquadratura) */
  const riquadroDi = (id, t) => { const v = inquadra(t), n = M.nodi.get(id); return n && { x0: v.dx + n.x * v.s, x1: v.dx + (n.x + CW) * v.s, y0: v.dy + n.y * v.s, y1: v.dy + (n.y + CH) * v.s, s: v.s }; };
  return { vistaHtml, collega, ferma, vai, play, indietro, pausa, esporta, percorso, riquadroDi, orologio: a => orologio(a), primoPiano: t => { const f = primoPiano(t); return f && persone(f.i); }, durata, camere: Object.keys(CAMERE), sicura: SICURA, scegli: o => { Object.assign(SCELTE, o); }, stato: () => ({ T, gira, inverso, da: M && M.da, a: M && M.a }), dati: () => M };
})();
