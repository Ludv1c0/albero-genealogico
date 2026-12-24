/* ====================================================================================
   SCHEDA «UNISCI DATABASE»: scelta dei file, anteprima, scelte sui conflitti, unione.
   L'anteprima lavora su una copia: l'albero cambia solo premendo «Unisci», e si annulla.
   ==================================================================================== */
let UN = null;
function azzeraUnione() { UN = { fonti: [], auto: false, scelte: {}, stessa: {}, esito: null, errore: '' }; }
azzeraUnione();

async function aggiungiFontiUnione(files) {
  UN.errore = ''; UN.esito = null;
  for (const f of files) {
    try {
      const { doc, formato, tar } = await G.leggi(await f.arrayBuffer());
      const primo = t => doc.getElementsByTagName(t)[0];
      const origine = [primo('created') && 'Gramps ' + primo('created').getAttribute('version'), primo('created') && 'esportato il ' + (primo('created').getAttribute('date') || '').split('-').reverse().join('/'),
        primo('resname') && primo('resname').textContent && 'di ' + primo('resname').textContent].filter(Boolean).join(', ');
      UN.fonti.push({ nome: f.name, doc, formato, tar, origine, persone: doc.getElementsByTagName('person').length });
    } catch (e) { UN.errore += 'Non riesco a leggere «' + f.name + '»: ' + e.message + ' '; }
  }
  render();
}
const anteprimaUnione = () => UNIONE.fondi(G.parse(G.xml()), UN.fonti, Object.assign({ elenchi: true }, UN));
const SOGLIA = 60;                                      // da qui in su la risposta e' obbligatoria
const daDecidere = r => r.agganci.filter(g => g.stato === 'proposta' && g.p >= SOGLIA);

/** schede «sono la stessa persona?» */
function htmlAgganci(r, MAX) {
  const perche = g => `<small>${g.motivi.length ? '✓ ' + esc(g.motivi.map(I18N.t).join(' · ')) : ''}${g.contro.length ? '<br>✗ ' + esc(g.contro.map(I18N.t).join(' · ')) : ''}${g.mancanti.length ? '<br>? non trovo nell’albero aperto: ' + esc(g.mancanti.slice(0, 5).join(', ')) : ''}</small>`;
  const proposte = r.agganci.filter(g => g.stato === 'proposta').sort((x, y) => y.p - x.p);
  const fatti = r.agganci.filter(g => g.stato !== 'proposta' && g.stato !== 'separate');
  const separate = r.agganci.filter(g => g.stato === 'separate');
  const ET = { confermato: 'confermato da te', conseguenza: 'agganciato di conseguenza', automatico: 'agganciato in automatico' };
  let h = '';
  if (proposte.length) h += `<h3>Sono la stessa persona? (${proposte.length})</h3>
    <p class="note">Confermane una e il programma <b>aggancia da solo anche i parenti che corrispondono</b> (genitori, partner, figli, fratelli). Sotto il ${SOGLIA}%, se non rispondi restano due persone distinte.</p>
    ${UN.auto ? '' : '<p><button class="btn" data-unmassa="si">Conferma tutte dall’80% in su</button> <button class="btn" data-unmassa="no">Le restanti sono persone diverse</button></p>'}
    ${proposte.slice(0, MAX).map(g => `<div class="un-conf"><p><span class="un-perc ${g.p >= 75 ? 'alta' : ''}">${g.p}%</span> Nel file «${esc(g.file)}»: <b>${esc(g.b)}</b> → nell’albero aperto: <b>${esc(g.a)}</b></p>${perche(g)}
      <p class="un-azioni"><button class="btn primary" data-unsi="${esc(g.k)}" data-ha="${esc(g.ha)}"${UN.auto ? ' disabled' : ''}>Sì, aggancia</button> <button class="btn" data-unno="${esc(g.k)}"${UN.auto ? ' disabled' : ''}>No, sono diverse</button>
      ${(g.altri || []).map(x => `<button class="linkino" data-unsi="${esc(g.k)}" data-ha="${esc(x.ha)}"${UN.auto ? ' disabled' : ''}>è invece ${esc(x.a)} (${x.p}%)</button>`).join(' ')}</p></div>`).join('')}`;
  if (fatti.length) h += `<h3>Agganciate (${fatti.length})</h3>${fatti.slice(0, MAX).map(g => `<div class="un-conf fatto"><p><b>${esc(g.b)}</b> = <b>${esc(g.a)}</b> <em>· ${I18N.t(ET[g.stato])}${g.perche ? ': ' + esc(I18N.t(g.perche)) : ''}</em> ${UN.auto ? '' : `<button class="linkino" data-unno="${esc(g.k)}">sgancia</button>`}</p>${perche(g)}</div>`).join('')}`;
  if (separate.length) h += `<p class="note">Tenute distinte per tua scelta: ${separate.map(g => `${esc(g.b)} <button class="linkino" data-unripensa="${esc(g.k)}">ripensaci</button>`).join(', ')}</p>`;
  if (!UN.auto) h += r.liberi.filter(l => l.daFile.length && l.daAlbero.length).map(l => `<details class="un-mano"><summary><b>Aggancia a mano</b>: scegli tu quale persona è quale («${esc(l.file)}»)</summary>
    <label>Persona del file<input list="und${l.fi}" data-unda="${l.fi}" placeholder="scrivi un nome…"></label><datalist id="und${l.fi}">${l.daFile.map(x => `<option value="${esc(x.t)}" data-h="${esc(x.h)}">`).join('')}</datalist>
    <label>è la stessa persona che, nell'albero aperto, è<input list="una${l.fi}" data-una="${l.fi}" placeholder="scrivi un nome…"></label><datalist id="una${l.fi}">${l.daAlbero.map(x => `<option value="${esc(x.t)}" data-h="${esc(x.h)}">`).join('')}</datalist>
    <button class="btn" data-unmano="${l.fi}">Aggancia</button></details>`).join('');
  return h;
}
const contaTipi = c => Object.entries(c).map(([t, n]) => n + ' ' + I18N.t(UNIONE.NOME_TIPO[t] || t)).join(', ') || I18N.t('niente');

function viewUnisci() {
  const persone = Object.keys(DB.people).length;
  let corpo = `<p>Unisce <b>due o più database Gramps</b>: l'albero <b>aperto ora</b> è la base, i file che aggiungi qui vengono fusi dentro.
    Funziona anche con database <b>fatti da persone diverse</b>. Nulla cambia finché non premi <b>«Crea il database unito»</b>, e dopo puoi <b>annullare</b> (↶).</p>
    <ul class="un-file"><li><b>Base:</b> ${esc(G.S.nomeFile)} · ${persone} persone (aperto ora)</li>
    ${UN.fonti.map((f, i) => `<li><b>+</b> ${esc(f.nome)} · ${f.persone} persone${f.origine ? ' · <span class="note">' + esc(f.origine) + '</span>' : ''} <button class="linkino" data-untogli="${i}">togli</button></li>`).join('')}</ul>
    <label class="btn primary">+ Aggiungi file da unire<input type="file" id="unfile" multiple hidden></label>
    ${UN.errore ? `<p class="errore">${esc(UN.errore)}</p>` : ''}`;
  if (UN.esito) {
    const e = UN.esito;
    corpo += `<div class="un-box ok"><h3>Unione fatta</h3><p>Aggiunti: <b>${esc(contaTipi(e.nuovi))}</b>. Aggiornati: <b>${esc(contaTipi(e.uniti))}</b>. Note «prima era…» create: <b>${e.note}</b>.</p>
      ${e.avvisi.length ? `<p><b>Da controllare:</b></p><ul>${e.avvisi.slice(0, 40).map(a => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}
      <p>Controlla il risultato, poi premi <b>Scarica</b>. Per tornare indietro: ↶.</p></div>`;
  } else if (UN.fonti.length) {
    const r = anteprimaUnione(), mancano = UN.auto ? 0 : r.conflitti.filter(c => !c.scelta).length, aperte = UN.auto ? 0 : daDecidere(r).length;
    const MAX = 200;
    const conflitti = r.conflitti.slice(0, MAX).map(c => {
      const opz = (v, et, val, data) => `<label class="${c.scelta === v ? 'sel' : ''}"><input type="radio" name="${esc(c.k)}" value="${v}" data-unscelta="${esc(c.k)}"${c.scelta === v ? ' checked' : ''}${UN.auto ? ' disabled' : ''}>
        <span><small>${et} · modificato ${data ? new Date(data * 1000).toLocaleDateString(I18N.codice) : I18N.t('data non nota')}${c.recente === v ? ' · <b>più recente</b>' : ''}</small>${esc(val)}</span></label>`;
      return `<div class="un-conf"><p><b>${esc(c.chi)}</b> — ${esc(c.campo)}</p>${opz('A', 'Albero aperto', c.attuale, c.dataA)}${opz('N', esc(c.file), c.nuovo, c.dataN)}</div>`;
    }).join('');
    const diversi = r.riepilogo.map(x => x.identificativo
      ? `«${esc(x.file)}»: <b>stessa origine</b>, ${x.identificativo} persone riconosciute per identificativo Gramps; ${x.agganciati} agganciate per nome e parenti; ${x.nuove} nuove.`
      : `«${esc(x.file)}»: è un <b>database diverso</b> (nessun identificativo in comune). Indica sotto <b>dove agganciarlo</b>: ${x.agganciati} persone agganciate finora, ${x.nuove} entrerebbero come nuove.${x.agganciati ? '' : ' <b>Senza agganci resterebbe un albero a parte.</b>'}`);
    corpo += `<div class="un-box"><h3>Anteprima</h3>${diversi.map(t => `<p>${t}</p>`).join('')}<p>Verrebbero aggiunti: <b>${esc(contaTipi(r.nuovi))}</b>. Dati in conflitto: <b>${r.conflitti.length}</b>.</p>
      <label class="chk2 un-auto"><input type="checkbox" id="unauto"${UN.auto ? ' checked' : ''}> <b>Scelta automatica</b>: aggancia e decide il programma</label></div>
      ${htmlAgganci(r, MAX)}
      ${r.conflitti.length ? `<h3>Dati diversi: quale tengo?</h3><p class="note">Il valore scartato <b>non si perde</b>: va in una nota «prima era…». La data è quella dell'ultima modifica della <b>scheda intera</b> (Gramps non la registra per singolo campo).</p>
        ${UN.auto ? '' : '<p><button class="btn" data-untutti="rec">Scegli tutti i più recenti</button> <button class="btn" data-untutti="A">Scegli tutti quelli dell’albero aperto</button></p>'}${conflitti}` : ''}
      ${r.conflitti.length > MAX || r.agganci.length > MAX ? `<p class="note">Elenco troncato a ${MAX} voci: usa «Scegli tutti» o la scelta automatica per le restanti.</p>` : ''}
      <p><button class="btn primary" id="unvai"${mancano || aperte ? ' disabled' : ''}>Crea il database unito</button> ${mancano || aperte ? `<span class="note">Mancano <b>${aperte}</b> risposte «stessa persona?» e <b>${mancano}</b> scelte sui dati.</span>` : ''}</p>
      <p class="note">Nasce un <b>nuovo database</b> («figlio»), che viene scaricato: <b>i file di partenza non vengono toccati</b>.</p>
      <p class="note">L'unione <b>aggiunge e aggiorna, non cancella</b>: ciò che hai eliminato in un file ma esiste ancora nell'altro ricompare. Dei pacchetti .gpkg aggiunti vengono uniti anche <b>foto e documenti</b>.</p>`;
  }
  return `<section class="card sec un scroll"><h2>Unisci database</h2>${corpo}</section>`;
}

async function eseguiUnione(giaConfermata) {
  const domanda = 'Creare il nuovo database unendo ' + UN.fonti.length + ' file all’albero aperto?' + (UN.auto ? '\n\nATTENZIONE: con la scelta automatica NON controlli i singoli casi. Agganci e dati possono essere sbagliati.' : '');
  if (giaConfermata !== true && !confirm(domanda)) return;
  try {
    const nomi = UN.fonti.map(f => f.nome).join(', ');
    const esito = G.tx('unione con ' + nomi, () => UNIONE.fondi(G.S.doc, UN.fonti, UN));
    for (const f of UN.fonti) G.accogliFile(f.tar);
    // il risultato e' un file nuovo: quello di partenza non va piu' riscritto
    SALVA.auto = null; SALVA.errore = null; clearTimeout(SALVA.timer);
    G.S.nomeFile = 'unione_' + G.S.nomeFile.replace(/^unione_/, '');
    $('#nomefile').textContent = G.S.nomeFile;
    UN.fonti = []; UN.scelte = {}; UN.stessa = {}; UN.esito = esito;
    aggiorna(); statoSalvataggio();
    await scarica();
  } catch (e) { UN.errore = 'Unione non riuscita, l’albero non è stato modificato: ' + e.message; render(); }
}

function afterUnisci() {
  const main = $('#main');
  $('#unfile').addEventListener('change', e => aggiungiFontiUnione([...e.target.files]));
  main.querySelectorAll('[data-untogli]').forEach(b => b.onclick = () => { UN.fonti.splice(+b.dataset.untogli, 1); UN.scelte = {}; UN.stessa = {}; render(); });
  const rifai = () => { const sc = main.querySelector('.un').scrollTop; render(); main.querySelector('.un').scrollTop = sc; };
  main.querySelectorAll('[data-unsi]').forEach(b => b.onclick = () => { UN.stessa[b.dataset.unsi] = b.dataset.ha; rifai(); });
  main.querySelectorAll('[data-unno]').forEach(b => b.onclick = () => { UN.stessa[b.dataset.unno] = false; rifai(); });
  main.querySelectorAll('[data-unripensa]').forEach(b => b.onclick = () => { delete UN.stessa[b.dataset.unripensa]; rifai(); });
  main.querySelectorAll('[data-unmassa]').forEach(b => b.onclick = () => {
    if (b.dataset.unmassa === 'si') {
      // una alla volta: ogni conferma porta con se' i parenti
      for (let i = 0; i < 500; i++) { const g = anteprimaUnione().agganci.filter(x => x.stato === 'proposta' && x.p >= 80).sort((x, y) => y.p - x.p)[0]; if (!g) break; UN.stessa[g.k] = g.ha; }
    } else for (const g of anteprimaUnione().agganci) if (g.stato === 'proposta') UN.stessa[g.k] = false;
    rifai();
  });
  main.querySelectorAll('[data-unmano]').forEach(b => b.onclick = () => {
    const fi = b.dataset.unmano, scelto = tipo => { const i = main.querySelector(`[data-un${tipo}="${fi}"]`), o = [...i.list.options].find(o => o.value === i.value); return o && o.dataset.h; };
    const da = scelto('da'), a = scelto('a');
    if (!da || !a) { setBanner('Scegli una persona da ciascuno dei due elenchi.', true); return; }
    UN.stessa[fi + '|' + da] = a; rifai();
  });
  main.querySelectorAll('[data-unscelta]').forEach(c => c.onchange = () => { UN.scelte[c.dataset.unscelta] = c.value; rifai(); });
  main.querySelectorAll('[data-untutti]').forEach(b => b.onclick = () => { for (const c of anteprimaUnione().conflitti) UN.scelte[c.k] = b.dataset.untutti === 'A' ? 'A' : c.recente; render(); });
  const a = $('#unauto');
  if (a) a.onchange = () => {
    if (a.checked && !confirm('Scelta automatica: vengono agganciate senza chiedertelo le persone che corrispondono almeno al 75% (e i loro parenti), e per ogni dato diverso vince la scheda modificata più di recente.\n\nLa data di modifica vale per la scheda intera: il dato più recente NON è per forza quello giusto. I valori scartati restano in nota.\n\nAttivare?')) { a.checked = false; return; }
    UN.auto = a.checked; render();
  };
  const v = $('#unvai'); if (v) v.onclick = () => eseguiUnione();
}
