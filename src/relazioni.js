/* ====================================================================================
   PERSONA PRINCIPALE, TUTTE LE RELAZIONI, RICERCA ONLINE
   ==================================================================================== */

// ---------------------------------------------------------------- persona principale
/** salvata nel file come "persona predefinita" di Gramps (people home) */
function rendiPrincipale(id) {
  if (!DB.people[id]) return;
  esegui('Persona principale: ' + fullName(P(id)), () => G.op.predefinita(id), () => {
    ME = CENTRO = FOCUS = id; CALC = { a: null, b: null }; VB = null; ULTIMA_CHIAVE = ''; aggiorna();
  });
}
function dlgPrincipale() {
  dlg('Persona principale dell\'albero', `<p class="note">Alberi e parentele partono da questa persona. Si può cambiare quando vuoi. In Gramps è la «persona predefinita».</p>
    ${selettore('sel', 'Scegli')}<div class="azioni"><button class="btn primary" id="ok">Imposta</button></div>`,
  () => { montaSelettore('sel'); $('#ok').onclick = () => { const id = val('selv'); if (id) rendiPrincipale(id); }; });
}

// ---------------------------------------------------------------- tutte le relazioni
/** percorso piu' breve nella rete familiare, per chi non e' parente ne' affine stretto */
function percorsi(da) {
  const via = new Map([[da, []]]), coda = [da];
  while (coda.length) {
    const x = coda.shift(), g = P(x);
    const passi = [
      ...parentsOf(x).map(i => [i, sx(P(i).g, 'padre', 'madre', 'genitore')]),
      ...spousesOf(x).map(i => [i, sx(P(i).g, 'marito/compagno', 'moglie/compagna', 'partner')]),
      ...childrenOf(x).map(i => [i, sx(P(i).g, 'figlio', 'figlia', 'figlio/a')]),
      ...siblingsOf(x).map(i => [i, sx(P(i).g, 'fratello', 'sorella', 'fratello/sorella')])
    ];
    for (const [i, nome] of passi) if (!via.has(i)) { via.set(i, [...via.get(x), { id: i, nome }]); coda.push(i); }
  }
  return via;
}
/** [{id, tipo: 'sangue'|'affinità'|'indiretto'|'nessuno', relazione, grado}] */
function tutteLeRelazioni(da) {
  const via = percorsi(da), out = [];
  for (const id of Object.keys(DB.people)) {
    if (id === da) continue;
    const r = relate(da, id);
    let v;
    if (r.kind === 'blood') v = { tipo: 'sangue', relazione: r.label, grado: r.grado };
    else if (r.kind === 'aff') v = { tipo: 'affinità', relazione: r.label };
    else if (via.has(id)) v = { tipo: 'indiretto', relazione: via.get(id).map(s => s.nome).join(' → ') };
    else v = { tipo: 'nessuno', relazione: 'nessun legame nei dati' };
    out.push(Object.assign({ id, passi: via.has(id) ? via.get(id).length : 999 }, v));
  }
  return out.sort((a, b) => a.passi - b.passi || fullName(P(a.id)).localeCompare(fullName(P(b.id))));
}
const REL = { q: '', tipo: '' };
function righeRelazioni() {
  const q = norm(REL.q);
  const l = tutteLeRelazioni(FOCUS).filter(r => (REL.tipo ? r.tipo === REL.tipo : r.tipo !== 'nessuno') && (!q || norm(fullName(P(r.id)) + ' ' + r.relazione).includes(q)));
  return { n: l.length, html: tabella(['<th>Persona</th>', '<th>Relazione</th>', '<th>Legame</th>', '<th>Grado</th>'],
    l.map(r => `<tr class="riga" data-go="${r.id}"><td><span class="dot ${dotCls(P(r.id))}"></span> ${esc(fullName(P(r.id)))}</td><td>${esc(r.relazione)}</td><td>${r.tipo}</td><td>${r.grado ? r.grado + '°' : ''}</td></tr>`)) };
}
function viewRelazioni() {
  const r = righeRelazioni();
  return viewRel() + `<div class="card" style="margin-top:14px"><div class="sec" style="padding-bottom:8px"><h2>Tutte le relazioni di ${esc(fullName(P(FOCUS)))}</h2>
    <div class="filtri"><input id="rq" type="search" placeholder="Cerca per nome o relazione (es. cugino, zia…)" value="${esc(REL.q)}">
    <select id="rt">${[['', 'Tutti i collegati'], ['sangue', 'Parenti di sangue'], ['affinità', 'Affini'], ['indiretto', 'Legami indiretti'], ['nessuno', 'Senza legame']].map(([k, t]) => `<option value="${k}"${k === REL.tipo ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
    <p class="note" id="rn">${r.n} persone</p></div><div id="rtab">${r.html}</div></div>`;
}
function afterRelazioni() {
  const rifai = () => { const r = righeRelazioni(); $('#rtab').innerHTML = r.html; $('#rn').textContent = r.n + ' persone'; };
  $('#rq').addEventListener('input', e => { REL.q = e.target.value; rifai(); });
  $('#rt').addEventListener('change', e => { REL.tipo = e.target.value; rifai(); });
}

// ---------------------------------------------------------------- ricerca online
/* Solo collegamenti a siti pubblici: non parte nulla finché non si clicca, e al sito arrivano
   soltanto nome, cognome e anno della persona. Alcuni richiedono un account gratuito. */
const RICERCHE = [
  ['FamilySearch', 'archivio mondiale gratuito (account)', (n, s, y) => 'https://www.familysearch.org/search/record/results?' + new URLSearchParams(Object.assign({ 'q.givenName': n, 'q.surname': s }, y ? { 'q.birthLikeDate.from': y - 2, 'q.birthLikeDate.to': y + 2 } : {}))],
  ['Portale Antenati', 'stato civile italiano: scrivere il nome sul sito', () => 'https://antenati.cultura.gov.it/?type=name'],
  ['Geneanet', 'alberi e registri europei', (n, s) => 'https://en.geneanet.org/fonds/individus/?' + new URLSearchParams({ go: 1, nom: s, prenom: n })],
  ['Find a Grave', 'sepolture e lapidi', (n, s, y) => 'https://www.findagrave.com/memorial/search?' + new URLSearchParams(Object.assign({ firstname: n, lastname: s }, y ? { birthyear: y } : {}))],
  ['Ancestry', 'a pagamento', (n, s, y) => 'https://www.ancestry.com/search/?' + new URLSearchParams(Object.assign({ name: n + '_' + s }, y ? { birth: y } : {}))],
  ['MyHeritage', 'ricerca nei documenti', (n, s) => 'https://www.myheritage.it/research?' + new URLSearchParams({ qname: 'Name fn.' + n + ' ln.' + s })],
  ['Cognomix', 'dove è diffuso il cognome in Italia', (n, s) => 'https://www.cognomix.it/mappe-dei-cognomi-italiani/' + encodeURIComponent(s.toUpperCase())],
  ['Google', 'ricerca web generica', (n, s, y) => 'https://www.google.com/search?' + new URLSearchParams({ q: `"${n} ${s}"` + (y ? ' ' + y : '') })]
];
function linkRicerca(id) {
  const p = P(id), y = p.b && p.b.y, n = (p.n || '').trim(), s = (p.s || '').trim();
  return RICERCHE.map(([nome, nota, url]) => ({ nome, nota, url: url(n, s, y) }));
}
function bloccoRicerca(p) {
  if (p.vuota) return '';
  return `<details class="grp ricerca"><summary>🔎 Cerca online questa persona</summary>
    ${p.live ? '<p class="note">Persona vivente: il nome verrà comunicato al sito che apri.</p>' : ''}
    <ul class="evl">${linkRicerca(p.id).map(l => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.nome)}</a><small>${esc(l.nota)}</small></li>`).join('')}</ul></details>`;
}
