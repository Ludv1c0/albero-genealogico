/* ====================================================================================
   MASCHERE: aggiunta/collegamento parenti, modifica persona, famiglie, eventi, luoghi.
   Ogni salvataggio passa da G.tx: atomico e annullabile.
   ==================================================================================== */
function chiudiDlg() {
  // il campo su cui si sta scrivendo viene salvato prima di chiudere
  if (document.activeElement && $('#dlg').contains(document.activeElement)) document.activeElement.blur();
  $('#dlg').hidden = true; $('#dlg').innerHTML = ''; }
function dlg(titolo, html, monta) {
  const d = $('#dlg');
  d.innerHTML = `<div class="box card" role="dialog" aria-modal="true" aria-label="${esc(titolo)}"><div class="dh"><h2>${esc(titolo)}</h2><button class="x" aria-label="Chiudi">×</button></div><div class="db">${html}<p class="errore" id="derr" hidden></p></div></div>`;
  d.hidden = false;
  d.querySelector('.x').onclick = chiudiDlg;
  if (monta) monta(d);
  const f = d.querySelector('input:not([type=radio]):not([type=checkbox]),select'); if (f) f.focus();
}
/** esegue una modifica; in caso di errore lo mostra nella maschera */
function esegui(label, fn, poi) {
  let r;
  try { r = G.tx(label, fn); }
  catch (e) {
    const b = $('#derr');
    if (b) { b.textContent = e.message; b.hidden = false; b.scrollIntoView({ block: 'nearest' }); } else setBanner(e.message, true);
    return;
  }
  chiudiDlg();
  if (poi) poi(r);
}

// ---------------------------------------------------------------- campi riutilizzabili
const inp = (id, et, v, attr) => `<label>${et}<input id="${id}" value="${esc(v || '')}" ${attr || ''}></label>`;
const scelta = (id, et, v, opz) => `<label>${et}<select id="${id}">${opz.map(([k, t]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
const radio = (nome, v, opz) => `<div class="radio">${opz.map(([k, t]) => `<label><input type="radio" name="${nome}" value="${k}"${k === v ? ' checked' : ''}> ${t}</label>`).join('')}</div>`;
const val = id => { const e = document.getElementById(id); return e ? e.value.trim() : ''; };
const rad = nome => { const e = document.querySelector(`input[name="${nome}"]:checked`); return e ? e.value : ''; };
const listaLuoghi = () => `<datalist id="luoghi">${Object.values(DB.places).map(p => `<option value="${esc(p.name)}">`).join('')}</datalist>`;

function campiData(pre, d) {
  d = d || { mod: 'esatta', qual: '' };
  const terna = (s, y, m, g) => `<input id="${pre}d${s}" class="nn" type="number" min="1" max="31" placeholder="giorno" value="${g || ''}" aria-label="giorno">
    <select id="${pre}m${s}" aria-label="mese"><option value="">mese</option>${MESI.map((n, i) => `<option value="${i + 1}"${m === i + 1 ? ' selected' : ''}>${n}</option>`).join('')}</select>
    <input id="${pre}y${s}" class="nn" type="number" min="1" max="2200" placeholder="anno" value="${y || ''}" aria-label="anno">`;
  return `<div class="data" data-pre="${pre}">
    <select id="${pre}mod" aria-label="tipo di data">${[['esatta', 'esattamente'], ['circa', 'circa'], ['prima', 'prima del'], ['dopo', 'dopo il'], ['tra', 'tra … e'], ['dal', 'dal … al'], ['da', 'a partire da'], ['a', 'fino a'], ['testo', 'testo libero']].map(([k, t]) => `<option value="${k}"${d.mod === k ? ' selected' : ''}>${t}</option>`).join('')}</select>
    <span class="t1">${terna('', d.y, d.m, d.d)}</span><span class="t2">${terna('2', d.y2, d.m2, d.d2)}</span>
    <input id="${pre}testo" class="tl" placeholder="es. primavera del '43" value="${esc(d.testo || '')}">
    <select id="${pre}qual" aria-label="qualità">${[['', 'certa'], ['estimated', 'stimata'], ['calculated', 'calcolata']].map(([k, t]) => `<option value="${k}"${(d.qual || '') === k ? ' selected' : ''}>${t}</option>`).join('')}</select></div>`;
}
function montaDate(root) {
  root.querySelectorAll('.data').forEach(b => {
    const s = b.querySelector('select'), agg = () => {
      b.querySelector('.t2').hidden = !['tra', 'dal'].includes(s.value);
      b.querySelector('.t1').hidden = s.value === 'testo';
      b.querySelector('.tl').hidden = s.value !== 'testo';
    };
    s.onchange = agg; agg();
  });
}
const leggiCampiData = pre => ({ mod: val(pre + 'mod') || 'esatta', qual: val(pre + 'qual'), y: +val(pre + 'y') || null, m: +val(pre + 'm') || null, d: +val(pre + 'd') || null,
  y2: +val(pre + 'y2') || null, m2: +val(pre + 'm2') || null, d2: +val(pre + 'd2') || null, testo: val(pre + 'testo') });
const dataVuota = d => d.mod === 'testo' ? !d.testo : !d.y && !d.m && !d.d;

/** selettore di una persona esistente */
function selettore(id, et) { return `<label>${et}<div class="pick"><input id="${id}" placeholder="scrivi un nome…" autocomplete="off"><div class="drop" id="${id}d" hidden></div></div><input type="hidden" id="${id}v"></label>`; }
function montaSelettore(id) {
  searchBox($('#' + id), $('#' + id + 'd'), pid => { $('#' + id + 'v').value = pid; $('#' + id).value = fullName(P(pid)) + (lifeSpan(P(pid)) ? ' (' + lifeSpan(P(pid)) + ')' : ''); });
  $('#' + id).addEventListener('input', () => { $('#' + id + 'v').value = ''; });
}

// ---------------------------------------------------------------- aggiungi / collega un parente
const PARENTI = {
  padre: ['Padre', 'M'], madre: ['Madre', 'F'], fratello: ['Fratello', 'M'], sorella: ['Sorella', 'F'], partner: ['Partner', ''],
  figlio: ['Figlio', 'M'], figlia: ['Figlia', 'F'], fratellastro: ['Fratellastro / sorellastra', ''], nonno: ['Nonno', 'M'], nonna: ['Nonna', 'F'],
  zio: ['Zio', 'M'], zia: ['Zia', 'F'], cugino: ['Cugino', 'M'], cugina: ['Cugina', 'F'], nipotef: ['Nipote (figlio di un figlio)', ''], nipotez: ['Nipote (figlio di fratello/sorella)', ''],
  antenato: ['Antenato lontano', ''], discendente: ['Discendente lontano', '']
};
// scorciatoie per le situazioni meno lineari: [etichetta, legame, sesso, valori iniziali]
const SPECIALI = [
  ['Secondo partner (altro matrimonio)', 'partner', '', { unione: 'Married' }],
  ['Partner fuori dal matrimonio', 'partner', '', { unione: 'Unmarried' }],
  ['Padre biologico / illegittimo', 'padre', 'M', { tipo_genitore: 'Birth' }],
  ['Madre biologica', 'madre', 'F', { tipo_genitore: 'Birth' }],
  ['Padre adottivo o patrigno', 'padre', 'M', { tipo_genitore: 'Adopted' }],
  ['Madre adottiva o matrigna', 'madre', 'F', { tipo_genitore: 'Adopted' }],
  ['Figlio/a fuori dal matrimonio', 'figlio', 'U', { unione: 'Unmarried', con: '' }]
];
/** aggiunta "a stella": la persona al centro, i parenti intorno */
function dlgAggiungi(pid) {
  const p = P(pid), f = p.fc.length ? F(p.fc[0]) : null;
  const b = (k, area, testo, sotto) => `<button class="rel ${PARENTI[k][1]}" style="grid-area:${area}" data-k="${k}"><b>${testo || PARENTI[k][0]}</b>${sotto ? `<small>${esc(sotto)}</small>` : ''}</button>`;
  // il colore e il nome seguono il sesso della persona, non il posto: due padri o due madri vanno bene
  const comeE = id => P(id).g === 'M' ? 'Padre' : P(id).g === 'F' ? 'Madre' : 'Genitore';
  const gen = (k, id, area) => id ? `<div class="rel gia ${P(id).g === 'U' ? '' : P(id).g}" style="grid-area:${area}">${esc(fullName(P(id)))}<small>${comeE(id)} · già tra i genitori</small></div>` : b(k, area, 'Aggiungi ' + PARENTI[k][0].toLowerCase());
  const altri = parentsOf(pid).filter(i => !f || (i !== f.f && i !== f.m));
  const sp = spousesOf(pid);
  dlg('Tutti i parenti di ' + fullName(p), `
    <p class="note">I riquadri <b>tratteggiati e sbiaditi</b> sono già inseriti; gli altri si possono <b>aggiungere</b>.</p>
    <div class="stella">
      ${gen('padre', f && f.f, 'pa')}${gen('madre', f && f.m, 'ma')}
      ${b('fratello', 'fr', 'Aggiungi fratello')}${b('sorella', 'so', 'Aggiungi sorella')}
      <div class="rel centro" style="grid-area:io"><b>${esc(fullName(p))}</b><small>${esc(lifeSpan(p))}</small></div>
      ${b('partner', 'pt', sp.length ? 'Aggiungi altro partner' : 'Aggiungi partner', 'moglie, marito, compagno/a, ex…')}
      ${b('figlio', 'fi', 'Aggiungi figlio')}${b('figlia', 'fa', 'Aggiungi figlia')}
    </div>
    ${altri.length ? `<p class="note">Altri genitori: ${altri.map(i => `<b data-nt>${esc(fullName(P(i)))}</b>`).join(', ')}</p>` : ''}
    <p><button class="btn primary" id="altrog">+ Un altro genitore (adottivo, nuovo compagno/a di mamma o papà…)</button></p>
    <p class="note">Il sesso è solo un suggerimento di colore: due padri, due madri e partner dello stesso sesso si inseriscono allo stesso modo.</p>
    ${legamiPresenti(pid)}
    <h3>Situazioni particolari</h3><div class="relgrid">${SPECIALI.map((x, i) => `<button class="rel ${x[2] === 'U' ? '' : x[2]}" data-x="" data-sp="${i}">${x[0]}</button>`).join('')}</div>
    <h3>Parenti più lontani (le persone intermedie vengono create vuote)</h3><div class="relgrid">${['fratellastro', 'nonno', 'nonna', 'zio', 'zia', 'cugino', 'cugina', 'nipotef', 'nipotez', 'antenato', 'discendente'].map(k => `<button class="rel ${PARENTI[k][1]}" data-k="${k}">${PARENTI[k][0]}</button>`).join('')}</div>
    <div class="azioni"><button class="btn" id="coll">Collega una persona già presente…</button></div>`,
  d => {
    d.querySelectorAll('[data-k]').forEach(x => x.onclick = () => dlgParente(pid, x.dataset.k));
    d.querySelectorAll('[data-sp]').forEach(x => x.onclick = () => { const s = SPECIALI[+x.dataset.sp]; dlgParente(pid, s[1], { titolo: s[0], sesso: s[2], valori: s[3] }); });
    $('#coll').onclick = () => dlgCollega(pid);
    $('#altrog').onclick = () => dlgAltroGenitore(pid);
    d.querySelectorAll('[data-sciogli]').forEach(x => x.onclick = () => dlgSciogli(pid, ...x.dataset.sciogli.split('|')));
  });
}

const UNIONI = [['Married', 'matrimonio'], ['Unmarried', 'non sposati / relazione'], ['Civil Union', 'unione civile'], ['Unknown', 'non indicato']];
const TIPI_GEN = [['Birth', 'biologico (anche illegittimo)'], ['Adopted', 'adottivo'], ['Stepchild', 'patrigno / matrigna'], ['Foster', 'affidatario'], ['Unknown', 'non so']];
/** opzioni specifiche del legame (lato, partner, zio...) */
function extraLegame(pid, k, v) {
  const p = P(pid), lato = scelta('xlato', 'Da che parte', 'father', [['father', 'paterna'], ['mother', 'materna']]);
  const persone = ids => ids.map(i => [i, fullName(P(i))]);
  if (['padre', 'madre'].includes(k)) {
    const f = p.fc.length ? F(p.fc[0]) : null, occupato = f && (k === 'padre' ? f.f : f.m);
    return scelta('xtg', 'Che tipo di genitore', v.tipo_genitore || 'Birth', TIPI_GEN)
      + (occupato ? scelta('xtp', `${fullName(P(occupato))}, già registrato, resta`, '', [['', 'com\'è'], ['Adopted', 'genitore adottivo'], ['Stepchild', 'patrigno / matrigna'], ['Foster', 'affidatario'], ['Unknown', 'di tipo ignoto']]) : '');
  }
  if (['nonno', 'nonna', 'zio', 'zia'].includes(k)) return lato;
  if (['cugino', 'cugina'].includes(k)) {
    const zii = [...new Set(parentsOf(pid).flatMap(siblingsOf))];
    return lato + scelta('xzio', 'Figlio/a di', '', [['', 'uno zio non ancora inserito'], ...persone(zii)]);
  }
  if (k === 'fratellastro') return scelta('xlato', 'In comune hanno', 'father', [['father', 'il padre'], ['mother', 'la madre']]);
  if (k === 'partner') {
    const sola = p.fs.map(F).some(f => !(f.f && f.m) && f.ch.length);
    return scelta('xun', 'Tipo di unione', v.unione || 'Unknown', UNIONI)
      + (sola ? `<label class="chk"><input type="checkbox" id="xfc"> È anche genitore dei figli che ne hanno uno solo</label>` : '');
  }
  if (['figlio', 'figlia'].includes(k)) {
    const sp = spousesOf(pid);
    return scelta('xpar', 'Con', v.con != null ? v.con : sp[0] || '', [...persone(sp), ['', 'altro genitore non indicato']])
      + scelta('xun', 'Figlio nato da', v.unione || '', [['', 'non indicare'], ...UNIONI]);
  }
  if (k === 'nipotef') return scelta('xvia', 'Figlio/a di', childrenOf(pid)[0] || '', [...persone(childrenOf(pid)), ['', 'un figlio non ancora inserito']]);
  if (k === 'nipotez') return scelta('xvia', 'Figlio/a di', siblingsOf(pid)[0] || '', [...persone(siblingsOf(pid)), ['', 'un fratello non ancora inserito']]);
  if (k === 'antenato') return inp('xn', 'Quante generazioni sopra (1 = genitore)', '3', 'type="number" min="1" max="20"') + lato;
  if (k === 'discendente') return inp('xn', 'Quante generazioni sotto (1 = figlio)', '2', 'type="number" min="1" max="20"');
  return '';
}

function formNuova(g, cognome) {
  return `${radio('ng', g || 'U', [['M', 'Maschio'], ['F', 'Femmina'], ['U', 'Sconosciuto']])}
    <div class="g2">${inp('nn', 'Nome (e secondi nomi)', '')}${inp('ns', 'Cognome di nascita', cognome)}</div>
    ${inp('nsp', 'Cognome da sposato/a (facoltativo)', '')}
    <h3>Nascita</h3>${campiData('nb')}${inp('nbl', 'Luogo di nascita', '', 'list="luoghi"')}
    <label class="chk"><input type="checkbox" id="ndd"> Deceduto/a</label>
    <div id="nmorte" hidden><h3>Morte</h3>${campiData('nd')}${inp('ndl', 'Luogo di morte', '', 'list="luoghi"')}</div>${listaLuoghi()}`;
}
function montaForm(d) {
  montaDate(d);
  $('#ndd').onchange = () => { $('#nmorte').hidden = !$('#ndd').checked; };
}
function datiNuova() {
  const data = pre => { const d = leggiCampiData(pre); return dataVuota(d) ? null : { modo: d.mod, qualita: d.qual, anno: d.y, mese: d.m, giorno: d.d, anno2: d.y2, mese2: d.m2, giorno2: d.d2, testo: d.testo }; };
  const morto = $('#ndd').checked;
  return { sesso: rad('ng') || 'U', nome: val('nn'), cognome: val('ns'), cognome_sposato: val('nsp'), nascita: data('nb'), luogo_nascita: val('nbl'),
    deceduto: morto, morte: morto ? data('nd') : null, luogo_morte: morto ? val('ndl') : '' };
}
/** chiama l'API e mostra l'esito nella maschera */
function tramiteApi(comando, args, poi) {
  let r;
  try { r = API.chiama(comando, args); }
  catch (e) { const b = $('#derr'); b.textContent = e.message; b.hidden = false; b.scrollIntoView({ block: 'nearest' }); return; }
  chiudiDlg();
  if (poi) poi(r);
}
function sceltaModo(d) {
  const agg = () => { $('#bn').hidden = rad('modo') !== 'n'; $('#be').hidden = rad('modo') !== 'e'; };
  d.querySelectorAll('input[name=modo]').forEach(r => r.onchange = agg); agg();
}

function dlgAltroGenitore(pid) {
  const p = P(pid), ci = parentsOf(pid);
  dlg(`Un altro genitore · ${fullName(p)}`, `
    ${radio('modo', 'n', [['n', 'Persona nuova'], ['e', 'Persona già presente (collega)']])}
    <div class="g2">${scelta('xtg', 'Che tipo di genitore', 'Stepchild', TIPI_GEN)}
    ${scelta('xcon', 'In coppia con', ci[0] || '', [...ci.map(i => [i, fullName(P(i))]), ['', 'nessuno dei genitori presenti']])}</div>
    ${inp('xdal', 'Da che anno (facoltativo)', '', 'type="number" min="1" max="2200"')}
    <div id="bn">${formNuova('U', '')}</div><div id="be">${selettore('sel', 'Chi è')}</div>
    <div class="azioni"><button class="btn" id="ind">‹ Altro legame</button><button class="btn primary" id="ok">Salva</button></div>`,
  d => {
    sceltaModo(d); montaForm(d); montaSelettore('sel');
    $('#ind').onclick = () => dlgAggiungi(pid);
    $('#ok').onclick = () => {
      const nuovo = rad('modo') === 'n';
      if (!nuovo && !val('selv')) { $('#derr').textContent = 'Scegli una persona dall\'elenco che compare mentre scrivi.'; $('#derr').hidden = false; return; }
      const args = { id: pid, tipo_genitore: val('xtg'), con: val('xcon') };
      if (nuovo) args.nuova = datiNuova(); else args.altro_id = val('selv');
      if (val('xdal')) args.dal_anno = +val('xdal');
      tramiteApi('aggiungi_genitore', args, r => { FOCUS = r.id; render(); });
    };
  });
}

// ---------------------------------------------------------------- sciogliere e datare i legami
const FINI = ['Divorce', 'Separation', 'Annulment', 'Relationship End'];
const inizioFine = f => ({ inizio: f.evd.find(e => e.tipo === 'Marriage') || f.evd.find(e => e.tipo === 'Relationship Start'), fine: f.evd.find(e => FINI.includes(e.tipo)) });
const periodo = (a, b) => [a && fmtDate(a) ? 'dal ' + fmtDate(a) : '', b ? (fmtDate(b) ? 'al ' + fmtDate(b) : 'terminata') : ''].filter(Boolean).join(' · ');
const legameGenitore = (cid, gid) => P(cid).ev.find(e => e.tipo === 'Parental Link' && e.desc === fullName(P(gid)));
function legamiPresenti(pid) {
  const p = P(pid), righe = [], nome = i => esc(P(i).vuota ? 'Sconosciuto/a' : fullName(P(i)));
  const riga = (id, che, quando, dati) => righe.push(`<li><b data-nt>${nome(id)}</b> · <span>${che}</span> <small data-nt>${esc(quando)}</small><button class="btn mini2" data-sciogli="${dati}">Date / sciogli…</button></li>`);
  for (const i of parentsOf(pid)) riga(i, 'genitore', periodo(legameGenitore(pid, i), null), 'genitore|' + i);
  for (const fid of p.fs) { const f = F(fid), altro = f.f === pid ? f.m : f.f; if (altro) { const x = inizioFine(f); riga(altro, 'partner', periodo(x.inizio, x.fine), 'partner|' + altro + '|' + fid); } }
  for (const i of childrenOf(pid)) riga(i, 'figlio/a', periodo(legameGenitore(i, pid), null), 'figlio|' + i);
  return righe.length ? `<h3>Legami già presenti</h3><ul class="evl">${righe.join('')}</ul>` : '';
}
function dlgSciogli(pid, tipo, altro, fid) {
  const chiusi = () => { aggiorna(); dlgAggiungi(pid); };
  const titolo = fullName(P(pid)) + ' – ' + fullName(P(altro));
  const piede = salva => `<div class="azioni"><button class="btn danger" id="taglia">Era sbagliato: cancella il legame</button><button class="btn" id="ind">Indietro</button><button class="btn primary" id="ok">${salva}</button></div>`;
  const chiediTaglio = (testo, fai) => conferma('Cancellare il legame?', testo, 'Cancella il legame', () => esegui('Legame cancellato', fai, chiusi));
  if (tipo === 'partner') {
    const f = F(fid), x = inizioFine(f), sposati = f.rel === 'Married' || (x.inizio && x.inizio.tipo === 'Marriage');
    const fini = sposati ? [['Divorce', 'divorzio'], ['Separation', 'separazione'], ['Annulment', 'annullamento'], ['Relationship End', 'fine della relazione']] : [['Relationship End', 'fine della relazione'], ['Separation', 'separazione'], ['Divorce', 'divorzio']];
    dlg('Legame: ' + titolo, `
      <p class="note">Se la relazione è <b>finita</b>, registra la data di fine: resta nella storia della famiglia. Se era <b>sbagliata</b>, cancellala.</p>
      <h3>Inizio</h3>${campiData('i', x.inizio && x.inizio.data)}
      <label class="chk"><input type="checkbox" id="finita"${x.fine ? ' checked' : ''}> La relazione è finita</label>
      <div id="bfine">${scelta('tfine', 'Come è finita', x.fine ? x.fine.tipo : fini[0][0], fini)}<h3>Fine</h3>${campiData('f', x.fine && x.fine.data)}</div>
      ${piede('Salva le date')}`,
    d => {
      montaDate(d);
      const agg = () => { $('#bfine').hidden = !$('#finita').checked; }; $('#finita').onchange = agg; agg();
      $('#ind').onclick = () => dlgAggiungi(pid);
      $('#ok').onclick = () => esegui('Date della relazione', () => {
        const metti = (ev, t, data) => G.op.evento('family', fid, { id: ev && ev.id, tipo: t, data, luogo: ev ? placeName(ev.p) : '', desc: ev ? ev.desc : '' });
        const da = leggiCampiData('i');
        if (!dataVuota(da)) metti(x.inizio, x.inizio ? x.inizio.tipo : f.rel === 'Married' ? 'Marriage' : 'Relationship Start', da);
        else if (x.inizio && x.inizio.tipo === 'Relationship Start') G.op.eliminaEvento('family', fid, x.inizio.id);
        else if (x.inizio && !dataVuota(x.inizio.data || { mod: 'esatta' })) metti(x.inizio, x.inizio.tipo, da);
        if ($('#finita').checked) metti(x.fine, val('tfine'), leggiCampiData('f'));
        else if (x.fine) G.op.eliminaEvento('family', fid, x.fine.id);
      }, chiusi);
      $('#taglia').onclick = () => chiediTaglio(F(fid).ch.length
        ? 'I figli di questa coppia restano legati a ' + fullName(P(pid)) + '; ' + fullName(P(altro)) + ' non risulterà più loro genitore. Se invece la relazione è solo finita, torna indietro e registra la fine. Si può annullare con la freccia.'
        : 'La coppia sparisce dal database; le due persone restano. Si può annullare con la freccia.', () => G.op.scollegaGenitore(fid, altro));
    });
    return;
  }
  const cid = tipo === 'genitore' ? pid : altro, gid = tipo === 'genitore' ? altro : pid, ev = legameGenitore(cid, gid);
  dlg('Legame: ' + titolo, `
    <p class="note">Per un legame adottivo, di affido o di famiglia ricomposta puoi indicare <b>da quando</b> e <b>fino a quando</b> (scegli «dal … al»). Per un genitore biologico fa fede la data di nascita.</p>
    <h3>Periodo del legame</h3>${campiData('p', ev ? ev.data : { mod: 'dal', qual: '' })}
    ${piede('Salva le date')}`,
  d => {
    montaDate(d);
    $('#ind').onclick = () => dlgAggiungi(pid);
    $('#ok').onclick = () => esegui('Date del legame', () => {
      const data = leggiCampiData('p');
      if (!dataVuota(data)) G.op.evento('person', cid, { id: ev && ev.id, tipo: 'Parental Link', data, desc: fullName(P(gid)) });
      else if (ev) G.op.eliminaEvento('person', cid, ev.id);
    }, chiusi);
    $('#taglia').onclick = () => chiediTaglio(fullName(P(gid)) + ' non risulterà più genitore di ' + fullName(P(cid)) + '. Le persone restano. Si può annullare con la freccia.',
      () => { if (ev) G.op.eliminaEvento('person', cid, ev.id); G.op.sciogliGenitore(cid, gid); });
  });
}

/** opz: { titolo, sesso, valori, esistente, altro } */
function dlgParente(pid, k, opz) {
  opz = opz || {};
  const p = P(pid), v = opz.valori || {};
  const cognome = ['fratello', 'sorella', 'padre'].includes(k) || (['figlio', 'figlia'].includes(k) && p.g === 'M') ? p.s : '';
  dlg(`${opz.titolo || PARENTI[k][0]} · ${fullName(p)}`, `
    ${radio('modo', opz.esistente ? 'e' : 'n', [['n', 'Persona nuova'], ['e', 'Persona già presente (collega)']])}
    <div class="g2">${extraLegame(pid, k, v)}</div>
    <div id="bn">${formNuova(opz.sesso || PARENTI[k][1], cognome)}</div><div id="be">${selettore('sel', 'Chi è')}</div>
    <div class="azioni"><button class="btn" id="ind">‹ Altro legame</button><button class="btn primary" id="ok">Salva</button></div>`,
  d => {
    sceltaModo(d); montaForm(d); montaSelettore('sel');
    if (opz.altro) { $('#selv').value = opz.altro; $('#sel').value = fullName(P(opz.altro)); }
    $('#ind').onclick = () => dlgAggiungi(pid);
    $('#ok').onclick = () => {
      const nuovo = rad('modo') === 'n';
      if (!nuovo && !val('selv')) { $('#derr').textContent = 'Scegli una persona dall\'elenco che compare mentre scrivi.'; $('#derr').hidden = false; return; }
      const args = { id: pid, legame: k, lato: val('xlato'), con: val('xpar'), zio: val('xzio'), tramite: val('xvia'), generazioni: +val('xn') || 1,
        unione: val('xun'), figli_comuni: !!($('#xfc') && $('#xfc').checked), tipo_genitore: val('xtg'), tipo_precedente: val('xtp') };
      if (nuovo) args.nuova = datiNuova(); else args.altro_id = val('selv');
      tramiteApi('aggiungi_parente', args, r => { FOCUS = r.id; render(); });
    };
  });
}

/** casella tratteggiata: genitore mancante */
function dlgBuco(gh) {
  const et = gh.slot === 'father' ? 'Padre' : 'Madre', figlio = P(gh.cid);
  dlg(`Casella vuota: inserisci ${gh.slot === 'father' ? 'il padre' : 'la madre'} di ${fullName(figlio)}`, `
    ${radio('modo', 'n', [['n', 'Persona nuova'], ['e', 'Persona già presente']])}
    <div id="bn">${formNuova(gh.slot === 'father' ? 'M' : 'F', gh.slot === 'father' ? figlio.s : '')}</div><div id="be">${selettore('sel', 'Chi è')}</div>
    <div class="azioni"><button class="btn" id="tuttip">Un altro tipo di parente…</button><button class="btn primary" id="ok">Salva</button></div>`,
  d => {
    sceltaModo(d); montaForm(d); montaSelettore('sel');
    $('#tuttip').onclick = () => dlgAggiungi(gh.cid);
    $('#ok').onclick = () => {
      const args = { figlio_id: gh.cid, ruolo: gh.slot, famiglia_id: gh.fid || '' };
      if (rad('modo') === 'n') args.nuova = datiNuova();
      else if (val('selv')) args.altro_id = val('selv');
      else { $('#derr').textContent = 'Scegli una persona dall\'elenco.'; $('#derr').hidden = false; return; }
      tramiteApi('inserisci_genitore', args, r => { FOCUS = r.id; render(); });
    };
  });
}

/** collega la persona (o il suo ramo) a un'altra */
function dlgCollega(pid) {
  dlg('Collega ' + fullName(P(pid)), `<p class="note">Scegli la persona a cui agganciare e il legame. Si legge: «la persona scelta è … di ${esc(fullName(P(pid)))}».</p>
    ${selettore('sel', 'Persona da collegare')}
    ${scelta('rk', 'La persona scelta è', 'fratello', Object.entries(PARENTI).map(([k, v]) => [k, v[0]]))}
    <div class="azioni"><button class="btn primary" id="ok">Continua</button></div>`,
  () => {
    montaSelettore('sel');
    $('#ok').onclick = () => {
      const altro = val('selv');
      if (!altro || altro === pid) { $('#derr').textContent = 'Scegli un\'altra persona dall\'elenco.'; $('#derr').hidden = false; return; }
      dlgParente(pid, val('rk'), { esistente: true, altro });
    };
  });
}

function dlgSostituisci(pid) {
  dlg('Chi è questa persona sconosciuta?', `<p class="note">La scheda vuota viene unita alla persona scelta, che eredita i suoi legami.</p>${selettore('sel', 'È')}
    <div class="azioni"><button class="btn primary" id="ok">Unisci</button></div>`,
  () => { montaSelettore('sel'); $('#ok').onclick = () => { const id = val('selv'); if (!id) return; esegui('Scheda unita', () => G.op.sostituisci(pid, id), () => { FOCUS = id; aggiorna(); }); }; });
}

function dlgNuovaPersona() {
  dlg('Nuova persona (senza legami)', `${formNuova('U', '')}<div class="azioni"><button class="btn primary" id="ok">Crea</button></div>`,
    d => { montaForm(d); $('#ok').onclick = () => tramiteApi('nuova_persona', { dati: datiNuova() }, r => { VIEW = VISTE_ALBERO.includes(VIEW) ? VIEW : 'nuclei'; centra(r.id); }); });
}

// ---------------------------------------------------------------- modifica persona
// tipi di evento, raggruppati: nel file resta il nome di Gramps, a schermo solo la lingua scelta
const GRUPPI_EVENTO = {
  person: [['Vita', ['Birth', 'Baptism', 'Christening', 'Adopted', 'Confirmation', 'First Communion', 'Death', 'Cause Of Death', 'Burial', 'Cremation']],
    ['Casa e spostamenti', ['Residence', 'Emigration', 'Immigration', 'Naturalization', 'Census']],
    ['Studio e lavoro', ['Education', 'Graduation', 'Degree', 'Occupation', 'Retirement', 'Military Service', 'Ordination']],
    ['Documenti e altro', ['Will', 'Probate', 'Property', 'Religion', 'Medical Information']]],
  family: [['Coppia', ['Marriage', 'Engagement', 'Relationship Start', 'Divorce', 'Separation', 'Annulment', 'Relationship End']],
    ['Casa e spostamenti', ['Residence', 'Census']]]
};
function sceltaTipo(tipoOgg, attuale) {
  const gruppi = GRUPPI_EVENTO[tipoOgg] || GRUPPI_EVENTO.person, noti = new Set(Object.keys(G.EV_IT));
  const usati = [...Object.values(tipoOgg === 'family' ? DB.families : DB.people).flatMap(x => (x.evd || x.ev || []).map(e => e.tipo)), attuale];
  const propri = [...new Set(usati)].filter(t => t && !gruppi.some(g => g[1].includes(t)) && (t === attuale || !noti.has(t)));
  const voce = t => `<option value="${esc(t)}"${t === attuale ? ' selected' : ''}>${esc(G.nomeEvento(t))}</option>`;
  const gruppo = (n, l) => `<optgroup label="${esc(I18N.t(n))}">${l.map(voce).join('')}</optgroup>`;
  return `<label>Tipo di evento<select id="et"><option value="">scegli…</option>${gruppi.map(g => gruppo(...g)).join('')}${propri.length ? gruppo('Altri usati in questo albero', propri) : ''}<option value="*">Altro (scrivi tu)…</option></select></label>
    <label id="etl" hidden>Nome del nuovo tipo<input id="eta" autocomplete="off"></label>`;
}

function dlgPersona(pid, scheda) {
  scheda = scheda || 'base';
  const p = P(pid);
  const tabs = [['base', 'Principale'], ['eventi', 'Eventi'], ['note', 'Note e attributi'], ['fam', 'Famiglie'], ['xml', 'XML (tutto)']];
  let h = `<div class="subtabs">${tabs.map(([k, t]) => `<button class="${k === scheda ? 'on' : ''}" data-s="${k}">${t}</button>`).join('')}</div>`;
  const riapri = s => () => { aggiorna(); dlgPersona(pid, s); };
  if (scheda === 'base') {
    const b = p.b, d = p.d;
    h += `${radio('g', p.g, [['M', 'Maschio'], ['F', 'Femmina'], ['U', 'Sconosciuto'], ['X', 'Altro']])}
      <div class="g2">${inp('n', 'Nome (e secondi nomi)', p.n)}${inp('s', 'Cognome', p.s)}</div>
      <div class="g4">${inp('ti', 'Titolo', p.titolo)}${inp('su', 'Suffisso', p.suffisso)}${inp('ch', 'Nome usato', p.chiamato)}${inp('ni', 'Soprannome', p.nick)}</div>
      <h3>Nascita</h3>${campiData('b', b && b.data)}${inp('bl', 'Luogo di nascita', b ? placeName(b.p) : '', 'list="luoghi"')}
      ${radio('vivo', d ? 'm' : 'v', [['v', 'Vivente / non indicato'], ['m', 'Deceduto']])}
      <div id="morte"><h3>Morte</h3>${campiData('d', d && d.data)}${inp('dl', 'Luogo di morte', d ? placeName(d.p) : '', 'list="luoghi"')}</div>${listaLuoghi()}
      <p class="note">Ogni campo si salva subito: con la freccia indietro si annulla un passo alla volta.</p>
      <div class="azioni"><button class="btn danger" id="del">Elimina persona</button><button class="btn primary" id="ok">Fatto</button></div>`;
  } else if (scheda === 'eventi') {
    h += `<ul class="evl">${p.ev.map(e => `<li><b>${esc(e.tn)}</b> · ${esc(fmtDate(e))} ${esc(placeName(e.p))} <small>${esc(e.desc)}</small><button class="btn mini2" data-ev="${e.id}">Modifica</button> <button class="btn mini2 danger" data-evx="${e.id}">Togli</button></li>`).join('') || '<li>Nessun evento.</li>'}</ul>
      <div class="azioni"><button class="btn primary" id="nev">+ Evento</button></div>`;
  } else if (scheda === 'note') {
    const righe = (cls, l, a, b) => l.map(r => `<div class="g2 ${cls}"><input value="${esc(r[0])}" placeholder="${a}"><input value="${esc(r[1])}" placeholder="${b}"></div>`).join('');
    h += `<h3>Note</h3>${[...p.note, { id: '', testo: '' }].map((n, i) => `<textarea class="nota" data-n="${n.id}" rows="3" placeholder="${n.id ? '' : 'Nuova nota…'}" aria-label="Nota ${i + 1}">${esc(n.testo)}</textarea>`).join('')}
      <h3>Attributi</h3><p class="note">Qualsiasi dato: codice fiscale, professione, gruppo sanguigno… Svuota il nome per toglierlo.</p><div id="attr">${righe('at', [...p.attr.map(a => [a.tipo, a.val]), ['', '']], 'nome', 'valore')}</div>
      <h3>Collegamenti web</h3><div id="urls">${righe('ur', [...p.url.map(u => [u.href, u.descr]), ['', '']], 'indirizzo', 'descrizione')}</div>
      <p class="note">Ogni campo si salva subito: con la freccia indietro si annulla un passo alla volta.</p>
      <div class="azioni"><button class="btn primary" id="ok">Fatto</button></div>`;
  } else if (scheda === 'fam') {
    const fams = [...p.fc, ...p.fs];
    h += fams.map(fid => {
      const f = F(fid), sono = p.fc.includes(fid) ? 'figlio' : 'genitore';
      const riga = (id, ruolo, attr) => id ? `<li>${esc(ruolo)}: <b>${esc(P(id).vuota ? 'Sconosciuto/a' : fullName(P(id)))}</b> <button class="btn mini2 danger" ${attr}>Scollega</button></li>` : '';
      return `<div class="grp"><h3>${sono === 'figlio' ? 'Famiglia di origine' : 'Famiglia propria'} · ${fid}</h3><ul class="evl">
        ${riga(f.f, 'Padre / partner', `data-sg="${fid}|${f.f}"`)}${riga(f.m, 'Madre / partner', `data-sg="${fid}|${f.m}"`)}
        ${f.ch.map(c => riga(c, 'Figlio/a', `data-sf="${fid}|${c}"`)).join('')}</ul><button class="btn" data-fam="${fid}">Matrimonio, eventi, tipo di legame…</button></div>`;
    }).join('') || '<p>Nessuna famiglia: usa «+ Parente» o «Collega…».</p>';
  } else {
    h += `<p class="note">Il record Gramps completo di questa persona: qui si modifica qualunque campo (citazioni, media, indirizzi, nomi alternativi, associazioni…). I legami familiari si cambiano dalle altre schede.</p>
      <textarea id="xml" rows="18" class="mono" spellcheck="false">${esc(G.xmlDi('person', pid))}</textarea><div class="azioni"><button class="btn primary" id="ok">Salva XML</button></div>`;
  }
  dlg('Modifica ' + (p.vuota ? 'persona sconosciuta' : fullName(p)), h, d => {
    montaDate(d);
    d.querySelectorAll('[data-s]').forEach(b => b.onclick = () => dlgPersona(pid, b.dataset.s));
    d.querySelectorAll('[data-fam]').forEach(b => b.onclick = () => dlgFamiglia(b.dataset.fam));
    d.querySelectorAll('[data-sg]').forEach(b => b.onclick = () => { const [f, x] = b.dataset.sg.split('|'); esegui('Genitore scollegato', () => G.op.scollegaGenitore(f, x), riapri('fam')); });
    d.querySelectorAll('[data-sf]').forEach(b => b.onclick = () => { const [f, x] = b.dataset.sf.split('|'); esegui('Figlio scollegato', () => G.op.scollegaFiglio(f, x), riapri('fam')); });
    d.querySelectorAll('[data-ev]').forEach(b => b.onclick = () => dlgEvento('person', pid, p.ev.find(e => e.id === b.dataset.ev), () => dlgPersona(pid, 'eventi')));
    d.querySelectorAll('[data-evx]').forEach(b => b.onclick = () => esegui('Evento tolto', () => G.op.eliminaEvento('person', pid, b.dataset.evx), riapri('eventi')));
    if ($('#nev')) $('#nev').onclick = () => dlgEvento('person', pid, null, () => dlgPersona(pid, 'eventi'));
    if (scheda === 'base') {
      const agg = () => { $('#morte').hidden = rad('vivo') !== 'm'; };
      d.querySelectorAll('input[name=vivo]').forEach(r => r.onchange = agg); agg();
      $('#del').onclick = () => conferma('Eliminare ' + fullName(p) + '?', 'La persona e i suoi eventi vengono tolti dall\'albero. Si può annullare con ↶ finché il programma resta aperto.', 'Elimina', () => esegui('Persona eliminata', () => G.op.elimina(pid), () => aggiorna()));
      // tre gruppi di campi: si salva solo quello cambiato, un passo di «annulla» per ogni modifica
      const leggi = {
        anagrafica: () => ({ g: rad('g') || 'U', n: val('n'), s: val('s'), titolo: val('ti'), suffisso: val('su'), chiamato: val('ch'), nick: val('ni') }),
        nascita: () => ({ data: leggiCampiData('b'), luogo: val('bl') }),
        morte: () => ({ morto: rad('vivo') === 'm', data: leggiCampiData('d'), luogo: val('dl') })
      };
      const evento = (tipo, x, attivo, anche) => {
        const q = DB.people[pid], ev = tipo === 'Birth' ? q.b : q.d;
        if (ev) { if (attivo) G.op.evento('person', pid, { id: ev.id, tipo, data: x.data, luogo: x.luogo, desc: ev.desc }); else G.op.eliminaEvento('person', pid, ev.id); }
        else if (attivo && (anche || !dataVuota(x.data) || x.luogo)) G.op.evento('person', pid, { tipo, data: x.data, luogo: x.luogo });
      };
      const scrivi = { anagrafica: x => G.op.anagrafica(pid, x), nascita: x => evento('Birth', x, true), morte: x => evento('Death', x, x.morto, true) };
      const prima = {}; for (const k in leggi) prima[k] = JSON.stringify(leggi[k]());
      const salva = () => {
        for (const k in leggi) {
          const x = leggi[k](), ora = JSON.stringify(x);
          if (ora === prima[k]) continue;
          try { G.tx('Modificata ' + fullName(DB.people[pid]), () => scrivi[k](x)); }
          catch (e) { $('#derr').textContent = e.message; $('#derr').hidden = false; return false; }
          prima[k] = ora; aggiorna();
        }
        return true;
      };
      d.querySelector('.db').onchange = e => { if (e.target.name === 'vivo') agg(); salva(); };
      $('#ok').onclick = () => { if (salva()) chiudiDlg(); };
    }
    if (scheda === 'note') {
      const salva = () => {
        const q = P(pid);
        const testi = [...d.querySelectorAll('textarea.nota')].filter(t => { const orig = q.note.find(n => n.id === t.dataset.n); return t.value !== (orig ? orig.testo : ''); });
        const coppie = sel => [...d.querySelectorAll(sel)].map(r => [...r.querySelectorAll('input')].map(i => i.value.trim()));
        const at = coppie('#attr .at').filter(r => r[0]).map(([tipo, v]) => ({ tipo, val: v }));
        const ur = coppie('#urls .ur').filter(r => r[0]).map(([href, descr]) => ({ href, descr, tipo: (q.url.find(u => u.href === href) || {}).tipo }));
        const cambiaAt = JSON.stringify(at.map(a => [a.tipo, a.val])) !== JSON.stringify(q.attr.map(a => [a.tipo, a.val]));
        const cambiaUr = JSON.stringify(ur.map(u => [u.href, u.descr])) !== JSON.stringify(q.url.map(u => [u.href, u.descr]));
        if (!testi.length && !cambiaAt && !cambiaUr) return true;
        try {
          G.tx('Note e attributi salvati', () => {
            testi.forEach(t => G.op.nota('person', pid, t.dataset.n, t.value));
            if (cambiaAt) G.op.attributi(pid, at);
            if (cambiaUr) G.op.indirizziWeb(pid, ur);
          });
        } catch (e) { $('#derr').textContent = e.message; $('#derr').hidden = false; return false; }
        aggiorna();
        // le note appena nate ricevono il loro numero, per non crearne un doppione alla prossima modifica
        const noti = new Set([...d.querySelectorAll('textarea.nota')].map(t => t.dataset.n)), nuove = P(pid).note.filter(n => !noti.has(n.id));
        d.querySelectorAll('textarea.nota').forEach(t => { if (!t.dataset.n && t.value) { const n = nuove.find(n => n.testo === t.value); if (n) t.dataset.n = n.id; } });
        return true;
      };
      d.querySelector('.db').onchange = salva;
      $('#ok').onclick = () => { if (salva()) chiudiDlg(); };
    }
    if (scheda === 'xml') $('#ok').onclick = () => esegui('XML modificato', () => G.op.sostituisciXml('person', pid, val('xml')), () => aggiorna());
  });
}

function dlgEvento(tipoOgg, oid, ev, torna) {
  dlg(ev ? 'Modifica evento' : 'Nuovo evento', `
    ${sceltaTipo(tipoOgg, ev ? ev.tipo : '')}
    <h3>Data</h3>${campiData('e', ev && ev.data)}${inp('el', 'Luogo', ev ? placeName(ev.p) : '', 'list="luoghi"')}${inp('ed', 'Descrizione', ev ? ev.desc : '')}${listaLuoghi()}
    <div class="azioni"><button class="btn" id="no">Indietro</button><button class="btn primary" id="ok">Salva</button></div>`,
  d => {
    montaDate(d);
    $('#no').onclick = torna;
    $('#et').onchange = () => { $('#etl').hidden = val('et') !== '*'; if (val('et') === '*') $('#eta').focus(); };
    $('#ok').onclick = () => {
      const tipo = val('et') === '*' ? val('eta').trim() : val('et');
      if (!tipo) { $('#derr').textContent = 'Scegli il tipo di evento.'; $('#derr').hidden = false; return; }
      esegui('Evento salvato', () => G.op.evento(tipoOgg, oid, { id: ev && ev.id, tipo, data: leggiCampiData('e'), luogo: val('el'), desc: val('ed') }), () => { aggiorna(); torna(); });
    };
  });
}

function dlgFamiglia(fid) {
  const f = F(fid);
  const rel = [['Married', 'Sposati'], ['Unmarried', 'Non sposati'], ['Civil Union', 'Unione civile'], ['Unknown', 'Non indicato']];
  if (!rel.some(r => r[0] === f.rel)) rel.push([f.rel, f.rel]);
  const tf = [['Birth', 'biologico'], ['Adopted', 'adottivo'], ['Stepchild', 'figliastro'], ['Foster', 'in affido'], ['Sponsored', 'a carico'], ['None', 'nessuno'], ['Unknown', 'ignoto']];
  const chi = [f.f, f.m].filter(Boolean).map(i => fullName(P(i))).join(' e ') || 'genitori sconosciuti';
  dlg('Famiglia: ' + chi, `${scelta('fr', 'Tipo di unione', f.rel, rel)}
    ${f.f && f.m ? '<p><button class="btn" id="df">Inizio e fine della relazione…</button></p>' : ''}
    <h3>Eventi (matrimonio, divorzio…)</h3><ul class="evl">${f.evd.map(e => `<li><b>${esc(e.tn)}</b> · ${esc(fmtDate(e))} ${esc(placeName(e.p))}<button class="btn mini2" data-ev="${e.id}">Modifica</button> <button class="btn mini2 danger" data-evx="${e.id}">Togli</button></li>`).join('') || '<li>Nessuno.</li>'}</ul><button class="btn" id="nev">+ Evento di famiglia</button>
    ${f.ch.length ? '<h3>Figli: legame con padre e madre</h3>' + f.ch.map((c, i) => `<div class="g3"><span>${esc(fullName(P(c)))}</span>${scelta('fp' + i, 'col padre', f.figli[c].frel, tf)}${scelta('fm' + i, 'con la madre', f.figli[c].mrel, tf)}</div>`).join('') : ''}
    <h3>Note</h3>${[...f.note, { id: '', testo: '' }].map(n => `<textarea class="nota" data-n="${n.id}" rows="2" placeholder="${n.id ? '' : 'Nuova nota…'}">${esc(n.testo)}</textarea>`).join('')}
    <details><summary>XML della famiglia</summary><textarea id="fx" rows="8" class="mono" spellcheck="false">${esc(G.xmlDi('family', fid))}</textarea><button class="btn" id="okx">Salva XML</button></details>
    <div class="azioni"><button class="btn primary" id="ok">Salva</button></div>`,
  d => {
    const riapri = () => { aggiorna(); dlgFamiglia(fid); };
    if ($('#df')) $('#df').onclick = () => dlgSciogli(f.f, 'partner', f.m, fid);
    $('#nev').onclick = () => dlgEvento('family', fid, null, () => dlgFamiglia(fid));
    d.querySelectorAll('[data-ev]').forEach(b => b.onclick = () => dlgEvento('family', fid, f.evd.find(e => e.id === b.dataset.ev), () => dlgFamiglia(fid)));
    d.querySelectorAll('[data-evx]').forEach(b => b.onclick = () => esegui('Evento tolto', () => G.op.eliminaEvento('family', fid, b.dataset.evx), riapri));
    $('#okx').onclick = () => esegui('XML famiglia', () => G.op.sostituisciXml('family', fid, val('fx')), riapri);
    $('#ok').onclick = () => esegui('Famiglia salvata', () => {
      if (val('fr') !== f.rel) G.op.famiglia(fid, val('fr'));
      f.ch.forEach((c, i) => { if (val('fp' + i) !== f.figli[c].frel || val('fm' + i) !== f.figli[c].mrel) G.op.relazioneFiglio(fid, c, val('fp' + i), val('fm' + i)); });
      d.querySelectorAll('textarea.nota').forEach(t => { const o = f.note.find(n => n.id === t.dataset.n); if (t.value !== (o ? o.testo : '')) G.op.nota('family', fid, t.dataset.n, t.value); });
    }, () => aggiorna());
  });
}

function dlgLuogo(id) {
  const l = DB.places[id];
  dlg('Luogo', `${inp('ln', 'Nome', l.name)}<div class="g2">${inp('la', 'Latitudine', l.lat)}${inp('lo', 'Longitudine', l.lon)}</div>
    <p class="note">Le coordinate (es. 45.99 e 8.74) fanno comparire il luogo sulla mappa.</p><div class="azioni"><button class="btn primary" id="ok">Salva</button></div>`,
  () => { $('#ok').onclick = () => esegui('Luogo salvato', () => G.op.luogo(id, val('ln'), val('la'), val('lo')), () => aggiorna()); });
}

function conferma(titolo, testo, si, fn) {
  dlg(titolo, `<p>${esc(testo)}</p><div class="azioni"><button class="btn" id="no">Annulla</button><button class="btn danger" id="si">${esc(si)}</button></div>`,
    () => { $('#no').onclick = chiudiDlg; $('#si').onclick = () => { chiudiDlg(); fn(); }; });
}
