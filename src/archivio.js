/* ====================================================================================
   ARCHIVIO: foto e documenti di persone, famiglie ed eventi (oggetti «media» di Gramps).
   I file stanno dentro il pacchetto .gpkg (XML + file), lo stesso formato che Gramps
   importa. La prima immagine di una persona è la sua foto profilo.
   ==================================================================================== */
const ARCHIVIO = (function () {
  const MASSIMO = 25 * 1024 * 1024;
  // solo questi tipi si aprono nel browser: gli altri (anche HTML o SVG) si scaricano e basta
  const VISIBILI_QUI = /^(image\/(jpeg|png|gif|webp|bmp)|application\/pdf)$/;
  const eImmagine = m => /^image\/(jpeg|png|gif|webp|bmp)$/.test(m.mime);
  // facoltativo e SPENTO di partenza: si attiva a mano, dopo aver letto l'avviso
  const CHIAVE = 'albero-archivio';
  const AVVISO = 'ATTENZIONE: con foto o documenti il database NON va considerato recuperabile da Telegram (oltre 20 MB il bot non può più riscaricarlo). Conserva sempre il file .gpkg sul tuo computer.';
  let acceso = false;
  try { acceso = localStorage.getItem(CHIAVE) === '1'; } catch (e) { /* resta spento */ }
  function imposta(v) { acceso = v; try { v ? localStorage.setItem(CHIAVE, '1') : localStorage.removeItem(CHIAVE); } catch (e) { /* vale fino alla chiusura */ } render(); }
  const piccole = new Map();                       // anteprime (data:), per scheda, albero e immagini salvate
  let inCorso = 0;

  const voce = src => G.vocePacchetto(src);
  const nomeDi = src => String(src || '').split(/[\\/]/).pop();

  /** anteprima pronta, oppure '' e la prepara (poi ridisegna) */
  function mini(m) {
    const v = m && eImmagine(m) && voce(m.src);
    if (!v) return '';
    if (piccole.has(v)) return piccole.get(v);
    piccole.set(v, '');
    inCorso++;
    createImageBitmap(new Blob([v.corpo], { type: m.mime })).then(img => {
      const k = Math.min(1, 220 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      piccole.set(v, c.toDataURL('image/jpeg', .85));
    }).catch(() => { /* immagine illeggibile: resta il nome */ }).finally(() => { if (!--inCorso && DB) render(); });
    return '';
  }
  const profilo = p => (p && p.media || []).find(eImmagine) || null;
  const fotoProfilo = p => mini(profilo(p));

  async function allega(tipo, oid, files, descrizione) {
    const troppi = [...files].filter(f => f.size > MASSIMO);
    if (troppi.length) { setBanner('File troppo grande (massimo 25 MB): ' + troppi[0].name, true); return; }
    const pronti = await Promise.all([...files].map(async f => ({ nome: f.name, mime: f.type || 'application/octet-stream', corpo: new Uint8Array(await f.arrayBuffer()) })));
    if (!pronti.length) return;
    G.tx('file aggiunti all’archivio', () => pronti.forEach(f => G.op.allega(tipo, oid, f, descrizione || f.nome)));
    // da ora il database è un pacchetto .gpkg: non si riscrive più un vecchio file .gramps
    if (SALVA.auto && !/\.gpkg$/i.test(SALVA.auto.name)) {
      SALVA.auto = null; clearTimeout(SALVA.timer); statoSalvataggio();
    }
    aggiorna();
    setBanner(AVVISO, true);
  }

  function apriFileArchivio(m) {
    const v = voce(m.src);
    if (!v) { setBanner('Questo file non è dentro il database: è rimasto sul computer dove è stato creato (' + m.src + ').', true); return; }
    const visibile = VISIBILI_QUI.test(m.mime), url = URL.createObjectURL(new Blob([v.corpo], { type: visibile ? m.mime : 'application/octet-stream' }));
    const scarica = `<a class="btn primary" href="${url}" download="${esc(nomeDi(m.src).replace(/^[0-9a-f]{8}_/, ''))}">Scarica il file</a>`;
    dlg('Archivio', `<p data-nt><b>${esc(m.descr)}</b></p>${visibile && eImmagine(m) ? `<img class="archgrande" src="${url}" alt="">` : ''}
      <div class="azioni">${visibile && !eImmagine(m) ? `<a class="btn" href="${url}" target="_blank" rel="noopener">Apri</a>` : ''}${scarica}</div>`);
  }

  /** tutti i file di una persona: suoi, dei suoi eventi e delle sue famiglie */
  function diPersona(p) {
    const out = p.media.map(m => ({ m, tipo: 'person', oid: p.id, di: '' }));
    const eventi = (evs, chi) => evs.forEach(e => e.media.forEach(m => out.push({ m, tipo: 'event', oid: e.id, di: e.tn + (e.y ? ' ' + e.y : '') })));
    eventi(p.ev);
    p.fs.forEach(fid => { const f = F(fid); f.media.forEach(m => out.push({ m, tipo: 'family', oid: fid, di: I18N.t('famiglia') })); eventi(f.evd); });
    return out;
  }

  function sezione(p) {
    const tutti = diPersona(p), prima = profilo(p);
    const eventi = p.ev.concat(...p.fs.map(f => F(f).evd));
    const righe = tutti.map(x => {
      const dove = `data-tipo="${x.tipo}" data-oid="${esc(x.oid)}" data-mid="${esc(x.m.id)}"`, img = mini(x.m), c = voce(x.m.src);
      return `<li><button type="button" class="arch" data-arch="apri" ${dove}>${img ? `<img src="${img}" alt="">` : `<span class="ico">${c ? '📄' : '⚠'}</span>`}<span data-nt>${esc(x.m.descr)}</span></button>
        <small>${x.di ? esc(x.di) : ''}${c ? '' : ' · file non incluso'}</small>
        ${x.tipo === 'person' && eImmagine(x.m) ? (prima && prima.id === x.m.id ? '<span class="badge">Foto profilo</span>' : !acceso ? '' : `<button type="button" class="linkino" data-arch="profilo" ${dove}>usa come foto profilo</button>`) : ''}
        <button type="button" class="linkino" data-arch="togli" ${dove}>togli</button></li>`;
    }).join('');
    const elenco = righe ? `<ul class="archl">${righe}</ul>` : '';
    if (!acceso) return `<div class="grp" id="archivio"><h3>Archivio</h3>${elenco}<p class="note">Il caricamento di foto e documenti è disattivato.</p><button type="button" class="linkino" data-arch="attiva">Attiva foto e documenti…</button></div>`;
    return `<div class="grp" id="archivio"><h3>Archivio</h3>${elenco || '<p class="note">Nessun file: foto, atti, registri di bordo, lettere.</p>'}
      <label class="archdove">Collega a <select id="archdove"><option value="person|${esc(p.id)}">la persona</option>${eventi.map(e => `<option value="event|${esc(e.id)}">${esc(e.tn + (e.y ? ' ' + e.y : ''))}</option>`).join('')}</select></label>
      <label class="btn">+ Aggiungi foto o documento<input type="file" id="archfile" multiple hidden></label>
      <p class="note archavviso"><b>${AVVISO}</b></p><button type="button" class="linkino" data-arch="spegni">disattiva</button></div>`;
  }

  document.addEventListener('change', e => {
    if (e.target.id !== 'archfile' || !e.target.files.length) return;
    const [tipo, oid] = $('#archdove').value.split('|');
    allega(tipo, oid, e.target.files).catch(err => setBanner('Non riesco ad aggiungere il file: ' + err.message, true));
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-arch]'); if (!b) return;
    const { tipo, oid, mid } = b.dataset, az = b.dataset.arch;
    if (az === 'attiva') { conferma('Attivare foto e documenti?', AVVISO, 'Ho capito, attiva', () => imposta(true)); return; }
    if (az === 'spegni') { imposta(false); return; }
    if (az === 'profilo') { G.tx('foto profilo', () => G.op.profilo(oid, mid)); aggiorna(); return; }
    const x = diPersona(P(FOCUS)).find(x => x.tipo === tipo && x.oid === oid && x.m.id === mid); if (!x) return;
    if (az === 'apri') apriFileArchivio(x.m);
    else conferma('Togliere il file?', 'Viene tolto da qui. Con ↶ si torna indietro.', 'Togli', () => { G.tx('file tolto', () => G.op.stacca(tipo, oid, mid)); aggiorna(); });
  });

  return { sezione, fotoProfilo, allega, imposta, AVVISO };
})();
