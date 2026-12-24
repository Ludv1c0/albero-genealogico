/* ====================================================================================
   FILE E SALVATAGGI
   - Scarica: nuovo file .gramps/.gpkg con data e ora (non sovrascrive mai l'originale)
   - Salvataggio automatico su file (Chrome/Edge): si sceglie un file, viene riscritto a
     ogni modifica
   - Copia automatica scaricata ogni 10 modifiche (se il punto sopra non è attivo)
   - Bozza nel browser (IndexedDB) a ogni modifica, per recuperare dopo un arresto
   - Avviso alla chiusura della scheda se ci sono modifiche non salvate
   ==================================================================================== */
const SALVA = { a: 0, auto: null, timer: null, ogni10: true, ultimaCopia: 0, coda: Promise.resolve() };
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
  s.textContent = no ? '● Modifiche non salvate' : SALVA.auto ? '✓ Salvato in ' + SALVA.auto.name : G.S.modifiche ? '✓ Scaricato' : '';
  s.className = 'stato' + (no ? ' no' : '');
  $('#undo').disabled = !G.S.undo.length; $('#redo').disabled = !G.S.redo.length;
  $('#auto').textContent = SALVA.auto ? 'Automatico: su file' : window.showSaveFilePicker ? 'Automatico: scegli il file…' : 'Automatico: attivo';
  $('#avvisoauto').textContent = '⚠ Salvataggio automatico attivo (' + (SALVA.auto ? 'file «' + SALVA.auto.name + '»' : 'browser e copia ogni 10 modifiche')
    + '): è solo un aiuto, non farci affidamento. Prima di chiudere premi «Scarica».';
}
async function attivaAuto() {
  if (!window.showSaveFilePicker) { setBanner('Questo browser non permette di scrivere direttamente su file: resta attiva la copia scaricata ogni 10 modifiche. Con Chrome o Edge il salvataggio automatico funziona.', true); return; }
  try {
    const nome = G.S.nomeFile.replace(/\.(gramps|gpkg|xml)$/i, '') + '_auto.' + G.S.formato;
    SALVA.auto = await window.showSaveFilePicker({ suggestedName: nome, types: [{ description: 'Database Gramps', accept: { 'application/gzip': ['.' + G.S.formato] } }] });
    await scriviAuto();
    setBanner('Salvataggio automatico attivo su «' + SALVA.auto.name + '».');
  } catch (e) { if (e.name !== 'AbortError') { SALVA.auto = null; setBanner('Salvataggio automatico non riuscito: ' + e.message, true); } }
  statoSalvataggio();
}
/** le scritture sono in coda: due modifiche ravvicinate non si pestano */
function scriviAuto() {
  SALVA.coda = SALVA.coda.catch(() => {}).then(async () => {
    const h = SALVA.auto; if (!h) return;
    const n = G.S.modifiche, f = await G.esporta();
    const w = await h.createWritable(); await w.write(f.blob); await w.close();
    SALVA.a = n; statoSalvataggio();
  });
  return SALVA.coda;
}

/** proposta all'apertura: il browser scrive su un file solo se lo si sceglie con un clic */
function proponiAuto() {
  const conFile = !!window.showSaveFilePicker;
  dlg('Salvataggio automatico', `<p>È <b>già attivo</b>: copia nel browser a ogni modifica e file scaricato ogni 10 modifiche.</p>
    ${conFile ? '<p>Con un clic puoi anche scegliere un file da aggiornare <b>a ogni modifica</b>.</p>' : '<p class="note">Questo browser non può scrivere direttamente su un file: con Chrome o Edge si può.</p>'}
    <p class="errore">Non farci affidamento: può interrompersi senza che tu te ne accorga. Prima di chiudere premi sempre «Scarica» e conserva il file.</p>
    <div class="azioni">${conFile ? '<button class="btn" id="no">Continua senza file</button><button class="btn primary" id="si">Scegli il file…</button>' : '<button class="btn primary" id="no">Ho capito</button>'}</div>`,
  () => {
    $('#no').onclick = chiudiDlg;
    if (conFile) $('#si').onclick = () => { chiudiDlg(); attivaAuto(); };
  });
}

// ---------------------------------------------------------------- tema chiaro/scuro
const TEMI = { auto: '◐ Tema: automatico', light: '☀ Tema: chiaro', dark: '☾ Tema: scuro' };
let TEMA = 'auto';
function applicaTema(t) {
  TEMA = TEMI[t] ? t : 'auto';
  if (TEMA === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = TEMA;
  for (const id of ['#tema', '#tema0']) { const b = $(id); if (b) b.textContent = TEMI[TEMA]; }
}
function cambiaTema() {
  const giro = Object.keys(TEMI);
  applicaTema(giro[(giro.indexOf(TEMA) + 1) % giro.length]);
  try { localStorage.setItem('albero-tema', TEMA); } catch (e) { /* solo la preferenza: si può perdere */ }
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
  if (SALVA.auto) SALVA.timer = setTimeout(() => scriviAuto().catch(e => setBanner('Salvataggio automatico non riuscito: ' + e.message + '. Usa «Scarica».', true)), 600);
  else if (SALVA.ogni10 && G.S.modifiche - SALVA.ultimaCopia >= 10) scarica();
  setBanner(label + '.');
}

// ---------------------------------------------------------------- apertura e chiusura
function mostraApp() {
  $('#start').hidden = true; $('#app').hidden = false;
  AI.azzera(); $('#aib0').hidden = false;
  ME = FOCUS = CENTRO = null; CALC = { a: null, b: null }; VB = null; ULTIMA_CHIAVE = ''; VIEW = 'nuclei';
  $('#nomefile').textContent = G.S.nomeFile;
  SALVA.a = 0; SALVA.ultimaCopia = 0; SALVA.auto = null;
  aggiorna(); statoSalvataggio();
}
async function apriFile(f) {
  if (!f) return;
  const m = $('#startmsg'); m.textContent = 'Lettura in corso…';
  try {
    await G.apri(await f.arrayBuffer(), f.name);
    m.textContent = '';
    mostraApp();
    setBanner('Caricato «' + f.name + '». L\'originale non viene toccato: per conservare le modifiche usa «Scarica».');
    proponiAuto();
  } catch (e) {
    m.textContent = 'Non riesco a leggere il file: ' + e.message + ' Servono .gramps, .gpkg o XML di Gramps (in Gramps: Albero genealogico → Esporta).';
  }
}
async function schermataIniziale() {
  $('#app').hidden = true; $('#start').hidden = false;
  // RECUPERO DI EMERGENZA: volutamente piccolo e scoraggiato. La memoria del browser si
  // svuota facilmente (pulizia dati, navigazione privata, spazio): non è un salvataggio.
  const b = await leggiBozza(), r = $('#riprendi');
  r.hidden = !b;
  if (!b) return;
  r.innerHTML = `<p>Emergenza${b.salvato ? '' : ' · <b class="errore">ci sono modifiche mai scaricate</b>'}: vuoi riprendere dalle tue ultime modifiche? <b>(SCONSIGLIATO)</b></p>
    <p>${esc(b.nome)} · ${new Date(b.ora).toLocaleString('it-IT')}. Questa copia sta solo nel browser e può sparire in qualsiasi momento: la via corretta è caricare il file scaricato.</p>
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
  let salvato = 'auto';
  try { salvato = localStorage.getItem('albero-tema') || 'auto'; } catch (e) { /* memoria non disponibile */ }
  applicaTema(salvato);
  $('#tema').onclick = cambiaTema; $('#tema0').onclick = cambiaTema;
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
  $('#tabs').addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (b) setView(b.dataset.v); });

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
    if (k === 's') { e.preventDefault(); SALVA.auto ? scriviAuto() : scarica(); }
    else if (k === 'z' && $('#dlg').hidden && !/INPUT|TEXTAREA/.test(e.target.tagName)) { e.preventDefault(); e.shiftKey ? G.ripeti() : G.annulla(); aggiorna(); }
  });
  document.addEventListener('click', e => {
    if (e.target.closest('[data-x]')) { setBanner(''); return; }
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
      else if (a === 'svg') salvaSvg();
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
  schermataIniziale();
}
avvio();
