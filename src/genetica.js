/* ====================================================================================
   LINEA GENETICA: chi ha trasmesso DNA alla persona selezionata e chi ne condivide,
   con la percentuale media attesa (parentela biologica, senza limiti di generazione).
   Spenta di partenza; contano solo i legami di nascita.
   ==================================================================================== */
const GEN = (function () {
  let attiva = false, percento = false, memo = null;

  function calcola(id) {
    if (memo && memo.db === DB && memo.id === id) return memo;
    const gen = new Map(), figli = new Map();
    for (const f of Object.values(DB.families)) for (const c of f.ch) for (const [g, rel] of [[f.f, 'frel'], [f.m, 'mrel']]) {
      if (!g || !DB.people[c] || !DB.people[g] || ((f.figli[c] || {})[rel] || 'Birth') !== 'Birth') continue;
      const l = gen.get(c) || []; if (l.includes(g)) continue;
      l.push(g); gen.set(c, l); (figli.get(g) || figli.set(g, []).get(g)).push(c);
    }
    const prof = new Map(), profondita = x => {
      if (prof.has(x)) return prof.get(x);
      prof.set(x, 0);                                  // ripara da eventuali cicli nei dati
      const p = Math.max(0, ...(gen.get(x) || []).map(g => profondita(g) + 1)); prof.set(x, p); return p;
    };
    const cache = new Map();
    // coefficiente di parentela: si risale sempre da chi è più giovane di generazione
    function phi(a, b) {
      if (profondita(a) < profondita(b)) [a, b] = [b, a];
      const k = a + '|' + b;
      if (cache.has(k)) return cache.get(k);
      const g = gen.get(a) || [];
      const v = a === b ? 0.5 * (1 + (g.length === 2 ? phi(g[0], g[1]) : 0)) : g.reduce((s, x) => s + 0.5 * phi(x, b), 0);
      cache.set(k, v); return v;
    }
    const scorri = (da, mappa) => { const visti = new Set(), q = [da]; while (q.length) for (const y of mappa.get(q.pop()) || []) if (!visti.has(y)) { visti.add(y); q.push(y); } return visti; };
    const avi = scorri(id, gen), prole = scorri(id, figli), quota = new Map();
    if (DB.people[id]) {
      // consanguinei: chi discende da sé o da un proprio antenato
      const tutti = new Set([...avi, ...prole]);
      for (const a of avi) for (const d of scorri(a, figli)) tutti.add(d);
      tutti.delete(id);
      for (const x of tutti) { const r = Math.min(1, 2 * phi(id, x)); if (r > 0) quota.set(x, r); }
    }
    return memo = { db: DB, id, quota, avi, prole };
  }
  const testo = r => { const p = r * 100; return (p >= 10 ? +p.toFixed(1) : +p.toPrecision(2)).toLocaleString(I18N.codice) + '%'; };
  const inUso = () => attiva && !deselezionato() && !!DB.people[FOCUS];
  const di = pid => inUso() ? (pid === FOCUS ? 1 : calcola(FOCUS).quota.get(pid) || 0) : null;

  function pannello(id) {
    let h = `<div class="gen"><label class="chk"><input type="checkbox" id="gon"${attiva ? ' checked' : ''}> 🧬 Evidenzia la linea genetica</label>`;
    if (attiva) {
      const m = calcola(id), lista = [...m.quota].sort((a, b) => b[1] - a[1] || fullName(P(a[0])).localeCompare(fullName(P(b[0]))));
      const che = x => m.avi.has(x) ? 'antenato' : m.prole.has(x) ? 'discendente' : 'collaterale';
      h += `<label class="chk"><input type="checkbox" id="gpc"${percento ? ' checked' : ''}> Mostra le percentuali di DNA</label>
        <p class="note">${[['Antenati', x => m.avi.has(x)], ['Discendenti', x => m.prole.has(x)], ['Altri consanguinei', x => !m.avi.has(x) && !m.prole.has(x)]].map(([n, f]) => `<span>${n}</span>: <b data-nt>${lista.filter(x => f(x[0])).length}</b>`).join(' · ')}</p>
        <p class="note">Contano solo i legami di nascita. Le percentuali sono medie attese: 50% esatto solo tra genitore e figlio; molto lontano, un antenato può non aver lasciato alcun DNA.</p>
        <details class="genl"><summary>Elenco dei consanguinei</summary><ul>${lista.map(([x, r]) => `<li><button class="linkino" data-go="${x}" data-nt>${esc(fullName(P(x)))}</button> <small>${che(x)}</small>${percento ? `<b data-nt>${testo(r)}</b>` : ''}</li>`).join('') || '<li>Nessun consanguineo registrato.</li>'}</ul></details>`;
    }
    return h + '</div>';
  }
  function collega() {
    const a = document.getElementById('gon'), b = document.getElementById('gpc');
    if (a) a.onchange = () => { attiva = a.checked; if (!attiva) percento = false; ULTIMA_CHIAVE = ''; render(); };
    if (b) b.onchange = () => { percento = b.checked; render(); };
  }
  return { pannello, collega, calcola, di, inUso, testo, percentuali: () => percento, attiva: () => attiva, spegni: () => { attiva = percento = false; } };
})();
