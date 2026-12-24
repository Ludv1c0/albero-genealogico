/* ====================================================================================
   FILE E SALVATAGGI
   - Scarica: nuovo file .gramps/.gpkg con data e ora (non sovrascrive mai l'originale)
   - Salvataggio automatico su file (Chrome/Edge): si sceglie un file, viene riscritto a
     ogni modifica
   - Copia automatica scaricata ogni 10 modifiche (se il punto sopra non è attivo)
   - Bozza nel browser (IndexedDB) a ogni modifica, per recuperare dopo un arresto
   - Avviso alla chiusura della scheda se ci sono modifiche non salvate
   ==================================================================================== */
const SALVA = { errore: null, a: 0, auto: null, timer: null, ogni10: true, ultimaCopia: 0, coda: Promise.resolve() };
const nonSalvato = () => G.aperto() && G.S.modifiche !== SALVA.a;

function scaricaBlob(blob, nome) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = nome;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
async function scarica() {
  const n = G.S.modifiche, doc = G.S.doc;
  SALVA.ultimaCopia = n;                 // subito: modifiche ravvicinate non lanciano altre copie
  const f = await G.esporta();
  scaricaBlob(f.blob, f.nome);
  if (G.S.doc === null || (doc && G.S.nomeFile && n <= G.S.modifiche)) SALVA.a = Math.max(SALVA.a, n);
  statoSalvataggio(); bozza();
  setBanner('Scaricato «' + f.nome + '» nella cartella Download. Conservalo: è il tuo albero aggiornato.');
}
function statoSalvataggio() {
  const s = $('#stato'); if (!s) return;
  const no = nonSalvato();
  s.textContent = SALVA.errore ? '⚠ Il file NON si aggiorna' : no ? '● Modifiche non salvate' : SALVA.auto ? '✓ Salvato in ' + SALVA.auto.name : G.S.modifiche ? '✓ Scaricato' : '';
  s.className = 'stato' + (no || SALVA.errore ? ' no' : '');
  $('#undo').disabled = !G.S.undo.length; $('#redo').disabled = !G.S.redo.length;
  $('#auto').textContent = SALVA.auto ? 'Automatico: su file' : window.showSaveFilePicker ? 'Automatico: scegli il file…' : 'Automatico: attivo';
  $('#avvisoauto').textContent = '⚠ Salvataggio automatico attivo (' + (SALVA.auto ? 'file «' + SALVA.auto.name + '»' : 'browser e copia ogni 10 modifiche')
    + '): è solo un aiuto, non farci affidamento. Prima di chiudere premi «Scarica».';
  if (window.matchMedia('(pointer: coarse)').matches) $('#avvisoauto').textContent = '⚠ Su telefono l\'avviso di chiusura può non comparire: premi «Scarica» spesso.';
  $('#avvisoauto').classList.toggle('grave', !!SALVA.errore);
  if (SALVA.errore) $('#avvisoauto').innerHTML = `<b>⚠ ATTENZIONE: NON riesco a scrivere in «${esc(SALVA.auto ? SALVA.auto.name : '')}». Le ultime modifiche NON sono nel file.</b>
    <button class="btn" data-auto="scarica">⬇ Scarica ora</button><button class="btn" data-auto="riprova">Riprova</button><button class="btn" data-auto="scegli">Scegli un altro file</button>`;
}
/** scrittura fallita: barra rossa fissa; la finestra compare una volta, senza coprire un'altra già aperta */
function guastoAuto(e) {
  const nuovo = !SALVA.errore;
  SALVA.errore = (e && (e.message || e.name)) || 'errore sconosciuto';
  statoSalvataggio();
  if (!nuovo || !$('#dlg').hidden) return;
  dlg('⚠ Il salvataggio automatico NON funziona', `<p><b>Non riesco a scrivere in «${esc(SALVA.auto ? SALVA.auto.name : '')}»: le ultime modifiche NON sono nel file.</b></p>
    <p>Possibili cause: <b>permesso negato</b>, cartella di sola lettura, disco o chiavetta <b>scollegati</b>, file spostato o aperto da un altro programma.</p>
    <p class="note">Dettaglio del browser: ${esc(SALVA.errore)}</p>
    <p class="errore">Scarica subito il file, poi scegli un'altra posizione.</p>
    <div class="azioni"><button class="btn" id="no">Ho capito</button><button class="btn" id="altro">Scegli un altro file</button><button class="btn primary" id="si">⬇ Scarica adesso</button></div>`,
  () => {
    $('#no').onclick = chiudiDlg;
    $('#altro').onclick = () => { chiudiDlg(); attivaAuto(); };
    $('#si').onclick = async () => { await scarica(); chiudiDlg(); };
  });
}
async function riprovaAuto() {
  try { if (SALVA.auto.requestPermission) await SALVA.auto.requestPermission({ mode: 'readwrite' }); } catch (e) { /* lo dirà la scrittura */ }
  try { await scriviAuto(); setBanner('Ora il file è aggiornato: «' + SALVA.auto.name + '».'); } catch (e) { setBanner('Ancora non riesco a scrivere: scarica il file.', true); }
}
/** apre il file con il permesso di riscriverlo (Chrome/Edge), dopo aver messo al sicuro l'originale */
async function apriConSalvataggio() {
  const m = $('#startmsg');
  let h, f;
  try {
    [h] = await window.showOpenFilePicker({ types: [{ description: 'Database Gramps', accept: { 'application/gzip': ['.gramps', '.gpkg'] } }] });
    f = await h.getFile();
  } catch (e) { if (e.name !== 'AbortError') m.textContent = 'Non riesco ad aprire il file: ' + e.message; return; }
  if (!/\.(gramps|gpkg)$/i.test(f.name)) { m.textContent = 'Il salvataggio nel file funziona solo con .gramps e .gpkg: usa il pulsante «Apri senza salvare nel file».'; return; }
  const d = new Date(), p = n => String(n).padStart(2, '0');
  const copia = f.name.replace(/\.(gramps|gpkg)$/i, x => `_originale_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${x}`);
  dlg('Salvare direttamente in questo file?', `<p><b>Ogni modifica verrà scritta SOPRA «${esc(f.name)}».</b></p>
    <p>Appena confermi scarico una <b>copia dell'originale</b> («${esc(copia)}») nella cartella Download: <b>conservala</b>.</p>
    <p class="errore">Non tenere lo stesso file aperto in altri programmi, e non farci affidamento: prima di chiudere controlla che in alto ci sia «✓ Salvato».</p>
    <div class="azioni"><button class="btn" id="no">Annulla</button><button class="btn" id="senza">Apri senza salvare nel file</button><button class="btn primary" id="si">Sì, salva in questo file</button></div>`,
  () => {
    $('#no').onclick = chiudiDlg;
    $('#senza').onclick = () => { chiudiDlg(); apriFile(f); };
    $('#si').onclick = async () => {
      let ok = 'granted';
      try { if (h.requestPermission) ok = await h.requestPermission({ mode: 'readwrite' }); } catch (e) { ok = 'denied'; }
      chiudiDlg();
      scaricaBlob(new Blob([await f.arrayBuffer()]), copia);
      await apriFile(f, h);
      if (SALVA.auto && ok !== 'granted') guastoAuto(new Error('permesso di scrittura non concesso'));
    };
  });
}
async function attivaAuto() {
  if (!window.showSaveFilePicker) { setBanner('Questo browser non permette di scrivere direttamente su file: resta attiva la copia scaricata ogni 10 modifiche. Con Chrome o Edge il salvataggio automatico funziona.', true); return; }
  try {
    const nome = G.S.nomeFile.replace(/\.(gramps|gpkg|xml)$/i, '') + '_auto.' + G.S.formato;
    SALVA.auto = await window.showSaveFilePicker({ suggestedName: nome, types: [{ description: 'Database Gramps', accept: { 'application/gzip': ['.' + G.S.formato] } }] });
    await scriviAuto();
    setBanner('Salvataggio automatico attivo su «' + SALVA.auto.name + '».');
  } catch (e) { if (e.name !== 'AbortError') guastoAuto(e); }
  statoSalvataggio();
}
/** le scritture sono in coda: due modifiche ravvicinate non si pestano */
function scriviAuto() {
  SALVA.coda = SALVA.coda.catch(() => {}).then(async () => {
    const h = SALVA.auto; if (!h) return;
    const n = G.S.modifiche, f = await G.esporta();
    try { const w = await h.createWritable(); await w.write(f.blob); await w.close(); }
    catch (e) { if (SALVA.auto === h) guastoAuto(e); throw e; }
    SALVA.a = n; SALVA.errore = null; statoSalvataggio();
  });
  return SALVA.coda;
}

/** proposta all'apertura: il browser scrive su un file solo se lo si sceglie con un clic */
function proponiAuto() {
  const conFile = !!window.showSaveFilePicker;
  dlg('Salvataggio automatico', `<p><b>Il file che hai aperto NON viene modificato.</b></p>
    <p>Sono già attivi: copia nel browser a ogni modifica e <b>file scaricato ogni 10 modifiche</b>.</p>
    ${conFile ? '<p>Con un clic puoi scegliere un <b>file nuovo</b> da aggiornare <b>a ogni modifica</b>.</p>' : '<p class="note"><b>Questo browser non può scrivere direttamente su un file</b>: con Chrome o Edge su computer si può.</p>'}
    <p class="errore">Non farci affidamento: può interrompersi senza che tu te ne accorga. Prima di chiudere premi sempre «Scarica» e conserva il file.</p>
    <div class="azioni">${conFile ? '<button class="btn" id="no">Continua senza file</button><button class="btn primary" id="si">Scegli il file…</button>' : '<button class="btn primary" id="no">Ho capito</button>'}</div>`,
  () => {
    $('#no').onclick = chiudiDlg;
    if (conFile) $('#si').onclick = () => { chiudiDlg(); attivaAuto(); };
  });
}

// ---------------------------------------------------------------- tema chiaro/scuro
// senza scelta si segue il computer; ogni clic passa al tema OPPOSTO a quello che si vede
let TEMA = null;
const scuroSistema = window.matchMedia('(prefers-color-scheme: dark)');
const eScuro = () => TEMA ? TEMA === 'dark' : scuroSistema.matches;
function applicaTema(t) {
  TEMA = t === 'dark' || t === 'light' ? t : null;
  if (TEMA) document.documentElement.dataset.theme = TEMA; else delete document.documentElement.dataset.theme;
  for (const id of ['#tema', '#tema0']) { const b = $(id); if (b) b.textContent = eScuro() ? '☀ Chiaro' : '☾ Scuro'; }
}
function cambiaTema() {
  applicaTema(eScuro() ? 'light' : 'dark');
  try { localStorage.setItem('albero-tema', TEMA); } catch (e) { /* solo la preferenza: si può perdere */ }
}
scuroSistema.addEventListener('change', () => applicaTema(TEMA));

// ---------------------------------------------------------------- guida
function dlgGuida() {
  const t = (titolo, righe) => `<h3>${titolo}</h3><table class="rl">${righe.map(([a, b]) => `<tr><td><b>${a}</b></td><td>${b}</td></tr>`).join('')}</table>`;
  dlg('Come si usa', t('Muoversi nell\'albero', [
    ['Assistente ✨', '<b>＋</b> nuova chat, <b>↺</b> conversazioni precedenti (le ultime 10, solo in questo browser), <b>⚙</b> impostazioni con <b>elenco dei modelli</b>'],
    ['Telegram', 'con un <b>tuo bot</b> e un <b>chat id</b>: <b>backup a ogni modifica</b> e pulsante <b>«Recupera l\'ultimo file»</b>. I dati vanno sui server di Telegram'],
    ['Stampe d\'arte', 'alberi illustrati, costellazioni, attestati <b>decorativi</b> in stile classico, medievale o futuristico: <b>stampa</b>, PNG o SVG.'],
    ['Unisci database', 'unisce anche database <b>di persone diverse</b>: ti propone <b>chi corrisponde a chi</b> con una percentuale, confermi un aggancio e i parenti seguono. Sui dati diversi scegli tu o attivi la <b>scelta automatica</b>. Il valore scartato resta in una nota <b>«prima era…»</b>. Nasce un <b>nuovo file</b>'],
    ['Colora i rami', '<b>attivo di partenza</b>: linee spesse e colorate seguono <b>ascendenti e discendenti</b> di chi hai selezionato; collegamenti che si incrociano hanno <b>colori diversi</b>. Si toglie dalla casella sopra l\'albero'],
    ['Tasto destro', '<b>cambia la parentela</b> di chiunque, senza selezionarlo prima (sul telefono: <b>tieni premuto</b>)'],
    ['✔ SELEZIONATO', 'la casella color oro è <b>la persona che hai selezionato</b>: la sua scheda è a destra'],
    ['Un clic', '<b>seleziona</b> la persona e apre la sua scheda'],
    ['Doppio clic', 'apre i <b>rami di quella persona</b>: l\'albero si ricentra su di lei e mostra antenati, fratelli e discendenti'],
    ['⋯ in una casella', 'ha altri parenti non mostrati: cliccalo per aprirli'],
    ['✕ Deseleziona (o Esc)', 'toglie la selezione e mostra <b>l\'albero completo</b>'],
    ['Trascina · rotellina', 'sposta e ingrandisce; «Vedi tutto» inquadra tutto'],
    ['Su telefono', '<b>doppio tocco</b> apre i rami, <b>due dita</b> ingrandiscono, la barra in basso apre la scheda. L\'avviso di chiusura può non comparire: scarica spesso']])
  + t('Aggiungere e modificare', [
    ['Casella tratteggiata', '<b>è vuota</b>, qui manca qualcuno: si apre la piccola finestra per inserire <b>solo quel genitore</b>'],
    ['+ sotto la casella (o «+ Parente»)', 'si apre lo schema <b>con tutti i parenti</b>: genitori, fratelli, partner, figli, adottivi, zii, cugini…'],
    ['✎ Modifica', 'nome, date, luoghi, eventi, note, famiglie'],
    ['Collega…', 'aggancia un ramo scollegato a una persona'],
    ['↶', '<b>annulla</b> l\'ultima modifica']])
  + t('Trovare', [
    ['Cerca in alto', 'porta subito alla persona'],
    ['★', 'sceglie la persona principale'],
    ['Schede in alto', 'nuclei, antenati, ventaglio, discendenti, elenchi, relazioni, parentele, linee di vita, luoghi']])
  + t('Salvare (importante)', [
    ['⬇ Scarica', 'salva il file: <b>fallo sempre prima di chiudere</b>'],
    ['Apri e salva da solo', '<b>solo Chrome/Edge</b>, scegliendo il file col pulsante ①: <b>viene sovrascritto</b> a ogni modifica (con copia dell\'originale)'],
    ['Trascinare il file', 'lo apre <b>senza modificarlo</b>: non salva da solo nel tuo file'],
    ['Barra rossa', '<b>il file NON si sta aggiornando</b>: scarica subito'],
    ['Automatico', 'è solo un aiuto: <b>non farci affidamento</b>'],
    ['In Gramps', 'crea un albero <b>nuovo e vuoto</b> e importa il file scaricato']])
  + '<div class="azioni"><button class="btn primary" id="ok">Ho capito</button></div>', () => { $('#ok').onclick = chiudiDlg; });
}

// ---------------------------------------------------------------- bozza di recupero
function db() {
  return new Promise((ok, no) => {
    const r = indexedDB.open('albero-genealogico', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('bozza');
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
}
async function bozza(cancella) {
  try {
    const d = await db(), s = d.transaction('bozza', 'readwrite').objectStore('bozza');
    if (cancella) s.delete('ultima');
    else s.put({ xml: G.xml(), nome: G.S.nomeFile, formato: G.S.formato, tar: G.S.tar, ora: Date.now(), salvato: !nonSalvato() }, 'ultima');
  } catch (e) { /* alcuni browser non consentono IndexedDB sui file locali */ }
}
async function leggiBozza() {
  try {
    const d = await db();
    return await new Promise(ok => { const r = d.transaction('bozza').objectStore('bozza').get('ultima'); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); });
  } catch (e) { return null; }
}

function dopoModifica(label) {
  statoSalvataggio(); bozza();
  clearTimeout(SALVA.timer);
  if (SALVA.auto) SALVA.timer = setTimeout(() => scriviAuto().catch(() => {}), 600);   // l'errore lo mostra guastoAuto
  if ((!SALVA.auto || SALVA.errore) && SALVA.ogni10 && G.S.modifiche - SALVA.ultimaCopia >= 10) scarica();
  setBanner(label + '.');
  TG.programma();
}

// ---------------------------------------------------------------- che cosa c'è nel file
/** conteggi e ultima modifica, per riconoscere a colpo d'occhio un salvataggio */
function riepilogo() {
  const doc = G.S.doc, quanti = (...nomi) => nomi.reduce((s, n) => s + doc.getElementsByTagName(n).length, 0);
  let ultima = 0;
  for (const e of doc.getElementsByTagName('*')) { const c = +e.getAttribute('change'); if (c > ultima) ultima = c; }
  const voci = [['persone', quanti('person'), true], ['famiglie', quanti('family'), true], ['eventi', quanti('event'), true],
    ['date', quanti('dateval', 'daterange', 'datespan', 'datestr'), true], ['note', quanti('note'), true], ['foto e documenti', quanti('object'), true],
    ['fonti', quanti('source')], ['citazioni', quanti('citation')], ['luoghi', quanti('placeobj')]].filter(v => v[1] || v[2]);
  return { voci, modificato: ultima ? new Date(ultima * 1000) : null };
}
const quandoBreve = d => d.toLocaleString(I18N.codice, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
function riepilogoTesto() {
  const r = riepilogo();
  return (r.modificato ? I18N.t('modificato il') + ' ' + quandoBreve(r.modificato) + '\n' : '') + r.voci.map(v => v[1] + ' ' + I18N.t(v[0])).join(' · ');
}
function mostraRiassunto() {
  const box = $('#riassunto'); if (!box || !G.aperto()) return;
  const r = riepilogo(), nodi = [];
  const pezzo = testo => { const s = document.createElement('span'); s.textContent = testo; nodi.push(s); };
  r.voci.forEach((v, i) => pezzo((i ? ' · ' : '') + v[1] + ' ' + I18N.t(v[0])));
  if (r.modificato) pezzo(' — ' + I18N.t('modificato il') + ' ' + quandoBreve(r.modificato));
  box.replaceChildren(...nodi);
  box.title = riepilogoTesto();
}

// ---------------------------------------------------------------- apertura e chiusura
function mostraApp() {
  $('#start').hidden = true; $('#app').hidden = false;
  AI.azzera(); $('#aib0').hidden = false;
  ME = FOCUS = CENTRO = null; CALC = { a: null, b: null }; VB = null; ULTIMA_CHIAVE = ''; VIEW = vistaRicordata();
  $('#nomefile').textContent = G.S.nomeFile;
  SALVA.a = 0; SALVA.ultimaCopia = 0; SALVA.auto = null; SALVA.errore = null; azzeraUnione(); TG.azzera(); STAMPE.azzera();
  aggiorna(); statoSalvataggio();
}
async function apriFile(f, scrivibile) {
  if (!f) return;
  const m = $('#startmsg'); m.textContent = 'Lettura in corso…';
  try {
    await G.apri(await f.arrayBuffer(), f.name);
    m.textContent = '';
    mostraApp();
    if (scrivibile) {
      SALVA.auto = scrivibile; statoSalvataggio();
      setBanner('Caricato «' + f.name + '»: ogni modifica viene salvata in questo file. Doppio clic su una persona per aprire i suoi rami.');
    } else {
      setBanner('Caricato «' + f.name + '». Il file non viene modificato. Doppio clic su una persona per aprire i suoi rami; il resto è in «? Guida».');
      proponiAuto();
    }
    TG.aperto();
  } catch (e) {
    m.textContent = 'Non riesco a leggere il file: ' + e.message + ' Servono .gramps, .gpkg o XML di Gramps (in Gramps: Albero genealogico → Esporta).';
  }
}
async function schermataIniziale() {
  $('#app').hidden = true; $('#start').hidden = false; TG.pulsante();
  // RECUPERO DI EMERGENZA: volutamente piccolo e scoraggiato. La memoria del browser si
  // svuota facilmente (pulizia dati, navigazione privata, spazio): non è un salvataggio.
  const b = await leggiBozza(), r = $('#riprendi');
  r.hidden = !b;
  if (!b) return;
  r.innerHTML = `<p>Emergenza${b.salvato ? '' : ' · <b class="errore">ci sono modifiche mai scaricate</b>'}: vuoi riprendere dalle tue ultime modifiche? <b>(SCONSIGLIATO)</b></p>
    <p>${esc(b.nome)} · ${new Date(b.ora).toLocaleString(I18N.codice)}. Questa copia sta solo nel browser e può sparire in qualsiasi momento: la via corretta è caricare il file scaricato.</p>
    <button class="linkino" id="rip">riprendi comunque</button> · <button class="linkino" id="dim">cancella la copia di emergenza</button>`;
  $('#rip').onclick = async () => {
    await G.apri(new TextEncoder().encode(b.xml).buffer, b.nome);
    G.S.formato = b.formato; G.S.tar = b.tar;
    mostraApp();
    // il lavoro recuperato non è in nessun file finché non viene scaricato
    G.S.modifiche = 1; SALVA.ultimaCopia = 1; statoSalvataggio();
    setBanner('Recuperato dalla memoria di emergenza. Premi subito «Scarica»: finché non lo fai puoi perdere tutto.', true);
  };
  $('#dim').onclick = () => conferma('Cancellare la copia di emergenza?', b.salvato ? 'La copia nel browser viene cancellata.' : 'Le modifiche mai scaricate andranno perse per sempre.', 'Cancella', async () => { await bozza(true); r.hidden = true; });
}
/** se si tenta di chiudere e poi si resta, compare anche l'avviso dell'app */
function allarmeSalvataggio() {
  dlg('⚠ Non hai salvato', `<p><b>Scarica il file o perderai tutto.</b></p>
    <div class="azioni"><button class="btn" id="no">Continua a lavorare</button><button class="btn primary" id="si">⬇ Scarica adesso</button></div>`,
  () => { $('#no').onclick = chiudiDlg; $('#si').onclick = async () => { await scarica(); chiudiDlg(); }; });
}
function termina() { AI.azzera(); $('#aib0').hidden = true; G.S.modifiche = 0; SALVA.a = 0; SALVA.auto = null; G.S.doc = null; schermataIniziale(); }
function chiudiLavoro() {
  if (!nonSalvato()) { termina(); return; }
  dlg('Non hai salvato', `<p><b>Scarica il file o perderai tutto.</b></p><p class="note">Ci sono modifiche che non sono in nessun file.</p>
    <div class="azioni"><button class="btn danger" id="butta">Chiudi senza salvare</button><button class="btn" id="no">Annulla</button><button class="btn primary" id="si">Scarica e chiudi</button></div>`,
  () => {
    $('#no').onclick = chiudiDlg;
    $('#si').onclick = async () => { await scarica(); chiudiDlg(); termina(); };
    $('#butta').onclick = async () => { chiudiDlg(); await bozza(true); termina(); };
  });
}

// ---------------------------------------------------------------- avvio ed eventi globali
function avvio() {
  G.ascolta(dopoModifica);
  searchBox($('#q'), $('#qdrop'), vai);
  const scegli = $('#file');
  scegli.addEventListener('change', () => { apriFile(scegli.files[0]); scegli.value = ''; });
  $('#nuovo').onclick = () => { G.nuovo(); mostraApp(); proponiAuto(); };
  let salvato = null;
  try { salvato = localStorage.getItem('albero-tema'); } catch (e) { /* memoria non disponibile */ }
  applicaTema(salvato);
  $('#tema').onclick = cambiaTema; $('#tema0').onclick = cambiaTema;
  $('#guida').onclick = dlgGuida; $('#guida0').onclick = dlgGuida;
  $('#tg').onclick = TG.maschera; $('#tgsalvaora').onclick = () => TG.salva().catch(e => setBanner(e.message, true)); $('#tg0').onclick = TG.maschera; $('#tg0apri').onclick = TG.apriUltimo; TG.pulsante();
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || e.defaultPrevented || $('#app').hidden || !$('#dlg').hidden || !$('#aip').hidden) return;
    if (e.target.matches && e.target.matches('input,textarea,select')) return;
    deseleziona();
  }, true);   // in cattura: vede la finestra ancora aperta, prima che Esc la chiuda
  if (window.matchMedia('(pointer: coarse)').matches) $('#file').removeAttribute('accept');
  const conFile = !!(window.showOpenFilePicker && window.showSaveFilePicker);
  $('#modoauto').hidden = !conFile; $('#noauto').hidden = conFile;
  if (!conFile) $('#titolo2').innerHTML = 'Apri il tuo file';
  $('#apriauto').onclick = apriConSalvataggio;
  const dz = $('#dz');
  ['dragenter', 'dragover'].forEach(ev => document.addEventListener(ev, e => { e.preventDefault(); dz.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(ev => document.addEventListener(ev, e => { e.preventDefault(); dz.classList.remove('over'); }));
  // un file trascinato si apre solo dalla schermata iniziale (non rimpiazza un lavoro in corso)
  document.addEventListener('drop', e => { if (!$('#start').hidden) apriFile(e.dataTransfer.files[0]); });

  $('#scarica').onclick = () => scarica().catch(e => setBanner('Esportazione non riuscita: ' + e.message, true));
  $('#auto').onclick = attivaAuto;
  $('#chiudi').onclick = chiudiLavoro;
  $('#principale').onclick = () => { if (Object.keys(DB.people).length) dlgPrincipale(); };
  $('#aib0').onclick = AI.apri;
  $('#undo').onclick = () => { G.annulla(); aggiorna(); };
  $('#redo').onclick = () => { G.ripeti(); aggiorna(); };
  INTERFACCIA.collega();
  $('#tabs').addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (b) { ricordaVista(b.dataset.v); setView(b.dataset.v); } });

  window.addEventListener('beforeunload', e => {
    if (!nonSalvato()) return;
    // Si oppone a OGNI tentativo di chiusura. Il testo della finestra lo decide il browser;
    // chi sceglie di restare trova il messaggio dell'app.
    e.preventDefault(); e.returnValue = 'Non hai salvato: scarica il file o perderai tutto.';
    bozza();
    setBanner('Non hai salvato: scarica il file o perderai tutto.', true);
    setTimeout(allarmeSalvataggio, 300);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !$('#dlg').hidden) { chiudiDlg(); return; }
    if (!(e.ctrlKey || e.metaKey) || !G.aperto()) return;
    const k = e.key.toLowerCase();
    if (k === 's') { e.preventDefault(); SALVA.auto && !SALVA.errore ? scriviAuto().catch(() => {}) : scarica(); }
    else if (k === 'z' && $('#dlg').hidden && !/INPUT|TEXTAREA/.test(e.target.tagName)) { e.preventDefault(); e.shiftKey ? G.ripeti() : G.annulla(); aggiorna(); }
  });
  document.addEventListener('click', e => {
    if (e.target.closest('[data-x]')) { setBanner(''); return; }
    const au = e.target.closest('[data-auto]');
    if (au) { ({ scarica: () => scarica(), riprova: riprovaAuto, scegli: attivaAuto })[au.dataset.auto](); return; }
    const t = s => e.target.closest('[' + s + ']');
    let x;
    if ((x = t('data-act'))) {
      const a = x.dataset.act;
      if (a === 'modifica') dlgPersona(FOCUS);
      else if (a === 'aggiungi') dlgAggiungi(FOCUS);
      else if (a === 'collega') dlgCollega(FOCUS);
      else if (a === 'sostituisci') dlgSostituisci(FOCUS);
      else if (a === 'nuovap') dlgNuovaPersona();
      else if (a === 'evento') dlgEvento('person', FOCUS, null, chiudiDlg);
      else if (a === 'legami') dlgPersona(FOCUS, 'fam');
      else if (a === 'centra') { if (!VISTE_ALBERO.includes(VIEW)) VIEW = 'nuclei'; centra(FOCUS); }
      else if (a === 'casa') centra(ME);
      else if (a === 'ramo') { VIEW = 'misura'; centra(FOCUS); }
      else if (a === 'desel') deseleziona();
      else if (a === 'foglio') apriScheda(!SCHEDA_APERTA);
      else if (a === 'svg') salvaImmagine();
      else if (a === 'csv') esportaCsv();
      else if (a === 'calc') { CALC = { a: ME, b: FOCUS }; setView('calc'); }
      else if (a === 'me') rendiPrincipale(FOCUS);
      else if (a === 'relazioni') setView('rel');
      return;
    }
    if ((x = t('data-let'))) { ELENCO.lettera = x.dataset.let; render(); return; }
    if (t('data-tab')) { ELENCO.tab = t('data-tab').dataset.tab; render(); return; }
    if ((x = t('data-ord'))) { ELENCO.verso = ELENCO.ord === x.dataset.ord ? -ELENCO.verso : 1; ELENCO.ord = x.dataset.ord; render(); return; }
    if ($('#dlg').contains(e.target)) return;
    if ((x = t('data-fam'))) { dlgFamiglia(x.dataset.fam); return; }
    if ((x = t('data-luogo'))) { dlgLuogo(x.dataset.luogo); return; }
    if ((x = t('data-ramo'))) { FOCUS = CENTRO = x.dataset.ramo; setView('nuclei'); return; }
    if ((x = t('data-aggancia'))) { FOCUS = x.dataset.aggancia; render(); dlgCollega(FOCUS); return; }
    if ((x = t('data-go'))) {
      const id = x.dataset.go;
      if (VISTE_ALBERO.includes(VIEW)) vai(id); else select(id);
      return;
    }
    if ((x = t('data-place'))) { setView('map'); const el = document.getElementById('pl-' + norm(x.dataset.place).replace(/[^a-z0-9]+/g, '-')); if (el) { el.open = true; el.scrollIntoView({ block: 'center' }); } }
  });
  I18N.avvia();
  schermataIniziale();
}
avvio();
