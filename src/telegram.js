/* ====================================================================================
   BACKUP SU TELEGRAM (facoltativo)
   - a ogni modifica il database viene mandato come documento al chat id scelto, col TUO bot
   - VINCE IL PIU' NUOVO: se nella chat c'e' un database con modifiche successive alla versione
     da cui stai lavorando, si carica quello (la tua versione viene scaricata come copia) e il tuo
     invio non lo scavalca. Si controlla all'apertura, prima di ogni invio e ogni minuto
   - un bot NON puo' rileggere la cronologia: per questo ogni backup viene «fissato» in alto,
     e il recupero legge il messaggio fissato (getChat). In piu' guarda i file mandati al bot
     nelle ultime 24 ore (getUpdates).
   - Telegram NON consente alle pagine web di SCARICARE i file (niente CORS su /file/bot...):
     o l'utente scarica il file dall'app e lo sceglie, o passa da un ponte sul suo computer
     (tools/ponte-telegram.py)
   - il bot NON deve per forza essere amministratore: se non puo' fissare, invia lo stesso, e a
     ogni apertura si dice qual e' l'ultimo database che vede, chiedendo di inoltrare gli altri
   - token e chat id stanno solo nella memoria del browser; non entrano mai nei file
   ==================================================================================== */
const TG = (function () {
'use strict';
const K = 'albero-telegram', ATTESA = 8000, LIMITE = 20 * 1024 * 1024;
const S = { timer: null, inviate: 0, coda: Promise.resolve(), stato: '', errore: '', ora: 0, base: null, allineate: 0, daChat: false };
const PERIODO = 60000;

const leggi = () => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch (e) { return {}; } };
const scrivi = c => { try { localStorage.setItem(K, JSON.stringify(c)); } catch (e) { setBanner('Non riesco a salvare le impostazioni in questo browser.', true); } };
/** salva le impostazioni senza perdere cio' che il programma ricorda della stessa chat */
function conserva(x) { const prima = leggi(); if (prima.chat !== x.chat || prima.token !== x.token) { delete prima.fissati; delete prima.visto; delete prima.visti; } scrivi(Object.assign(prima, x)); }
const attivo = () => { const c = leggi(); return !!(c.token && c.chat && c.auto); };
const tokenValido = t => /^\d+:[A-Za-z0-9_-]+$/.test(t);

/** ricorda il nuovo id della chat */
function spostata(vecchia, nuova) {
  const c = leggi();
  if (c.chat === vecchia) { c.chat = nuova; scrivi(c); if ($('#tgchat')) $('#tgchat').value = nuova; }
}
async function api(token, metodo, corpo, giaSpostata) {
  const r = await fetch('https://api.telegram.org/bot' + token + '/' + metodo, { method: corpo ? 'POST' : 'GET', body: corpo, credentials: 'omit', referrerPolicy: 'no-referrer' });
  let j = null; try { j = await r.json(); } catch (e) { /* risposta non JSON */ }
  // un gruppo trasformato in supergruppo cambia id: lo si segue e si riprova
  const nuova = j && !j.ok && j.parameters && j.parameters.migrate_to_chat_id;
  if (nuova && !giaSpostata) {
    const vecchia = corpo ? corpo.get('chat_id') : (metodo.match(/chat_id=([^&]+)/) || [])[1];
    spostata(decodeURIComponent(vecchia || ''), String(nuova));
    if (corpo) corpo.set('chat_id', nuova);
    return api(token, metodo.replace(/chat_id=[^&]+/, 'chat_id=' + nuova), corpo, true);
  }
  if (j && !j.ok && /chat not found/i.test(j.description || '')) j.description = 'Chat non trovata: controlla il chat id (nei supergruppi inizia con -100) e che il bot sia nel gruppo.';
  if (!j || !j.ok) { const e = new Error((j && j.description) || 'Telegram ha risposto ' + r.status); e.riprova = j && j.parameters && j.parameters.retry_after; throw e; }
  return j.result;
}
const modulo = o => { const f = new FormData(); for (const k in o) f.append(k, o[k]); return f; };

/** riquadro nella schermata di apertura dei file */
function avvio() {
  const c = leggi(), ok = !!(c.token && c.chat), x = $('#tg0testo'); if (!x) return;
  x.innerHTML = ok ? `<b>Collegato</b> alla chat ${esc(c.chat)}${c.auto ? ': <b>backup automatico</b>' : ' (backup automatico spento)'}.`
    : 'Collega un <b>tuo bot</b>: apri l\'ultimo backup da <b>qualsiasi computer</b> e salva lì a ogni modifica. <b>I dati vanno sui server di Telegram.</b>';
  $('#tg0apri').hidden = !ok;
  $('#tg0').textContent = ok ? 'Impostazioni Telegram' : 'Collega Telegram';
}
function pulsante() {
  avvio();
  const b = $('#tg'); if (!b) return;
  b.textContent = S.errore ? '⚠ Telegram' : attivo() ? (S.ora ? 'Telegram ✓ ' + new Date(S.ora).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) : 'Telegram: attivo') : 'Telegram';
  b.classList.toggle('danger', !!S.errore);
  b.title = S.errore || S.stato || 'Backup automatico su Telegram';
  const m = $('#tgstato'); if (m) m.textContent = S.errore ? '⚠ ' + S.errore : S.stato;
  // tasto «Salva»: c'e' quando il bot e' collegato; il numero dice quante modifiche mancano dall'ultimo invio
  const v = $('#tgsalvaora'), c = leggi();
  if (v) {
    v.hidden = !(c.token && c.chat);
    const n = G.aperto() ? Math.max(0, G.S.modifiche - S.inviate) : 0;
    v.textContent = n ? I18N.t('Salva') + ' (' + n + ')' : I18N.t('Salva');
    v.title = I18N.t('Invia ora il database a Telegram');
  }
}

/** manda subito il database aperto; `c` = { token, chat } */
function invia(c, daSolo) {
  S.coda = S.coda.catch(() => {}).then(async () => {
    // se nel frattempo qualcun altro ha mandato una versione piu' nuova, non la si scavalca
    if (await controlla(c)) return;
    const n = G.S.modifiche, quando = ultimaModifica(G.S.doc);
    const { blob, nome } = await G.esporta();
    const firma = impronta();                // del contenuto appena impacchettato
    const file = nome.replace('_mod_', '_backup_');
    const m = await api(c.token, 'sendDocument', modulo({ chat_id: c.chat, caption: ('Backup albero genealogico · ' + new Date().toLocaleString('it-IT') + '\n' + riepilogoTesto()).slice(0, 1024),
      disable_notification: 'true', document: new File([blob], file, { type: 'application/gzip' }) }));
    // il bot non riceve i propri messaggi: senza fissaggio il file appena inviato va ricordato qui
    if (m.document) { const s = leggi(); if (s.chat === c.chat) { s.visto = { doc: m.document, data: m.date }; scrivi(s); } }
    let senzaFissare = false;
    let avviso = blob.size > LIMITE ? 'Il file supera 20 MB: Telegram lo conserva ma da qui non si potrà recuperare.' : '';
    try { await togliVecchiFissati(c, m.message_id, leggi().fissati); } catch (e) { /* riordino facoltativo: il backup e' gia' nella chat */ }
    try { await api(c.token, 'pinChatMessage', modulo({ chat_id: c.chat, message_id: m.message_id, disable_notification: 'true' })); }
    catch (e) { senzaFissare = true; }           // bot non amministratore: il file e' comunque nella chat
    if (!senzaFissare) { const s = leggi(); if (s.chat === c.chat) { s.fissati = [m.message_id]; scrivi(s); } }
    // la notifica di fissaggio arriva un attimo dopo
    if (!senzaFissare) for (const attesa of [2000, 7000]) setTimeout(() => { if (leggi().token === c.token) pulisciAvvisi(c).catch(() => {}); }, attesa);   // se intanto il bot è stato scollegato, niente
    { const s = leggi(); if (s.chat === c.chat) { s.inviato = firma; s.inviatoQuando = Date.now(); s.inviatoDaSolo = !!daSolo; scrivi(s); } }
    S.inviate = S.allineate = n; S.base = quando; S.ora = Date.now();
    if (m.document) annota(m.document, quando); S.errore = avviso;
    S.stato = senzaFissare ? 'Backup inviato ma non fissato in alto (il bot non è amministratore): ' + file : 'Ultimo backup inviato: ' + file; pulsante();
    if (avviso) setBanner(avviso, true);
    if (daSolo) avvisino(I18N.t('✓ Backup automatico inviato su Telegram'));
  }).catch(e => {
    S.errore = 'Backup su Telegram NON riuscito: ' + e.message; pulsante(); setBanner(S.errore, true);
    if (e.riprova) { clearTimeout(S.timer); S.timer = setTimeout(manda, (e.riprova + 1) * 1000); }
    throw e;
  });
  return S.coda;
}
/** riconosce se il contenuto è lo stesso già inviato (un numero calcolato dal file, non il file) */
function impronta() {
  const t = G.xml(); let h = 2166136261;
  for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619);
  return t.length + ':' + (h >>> 0).toString(36);
}
function avvisino(testo) {
  document.querySelectorAll('.avvisino').forEach(x => x.remove());
  const d = document.createElement('div'); d.className = 'avvisino'; d.setAttribute('role', 'status'); d.textContent = testo;
  document.body.appendChild(d); setTimeout(() => d.remove(), 5000);
}
/** se il file è identico all'ultimo inviato si chiede conferma; «OK» si può premere dopo 3 secondi */
function chiediReinvio() {
  return new Promise(ok => {
    const s = leggi(), ora = s.inviatoQuando ? new Date(s.inviatoQuando).toLocaleString(I18N.codice, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '';
    const come = s.inviatoDaSolo ? 'Il backup automatico ha già inviato questa versione, con tutte le tue modifiche, il {0}.' : 'Hai già inviato questa versione, con tutte le tue modifiche, il {0}.';
    dlg('Inviare di nuovo?', `<p>Questo database è identico all’ultimo già inviato su Telegram.</p>${ora ? `<p data-nt><b>${esc(I18N.t(come).replace('{0}', ora))}</b></p>` : ''}
      <div class="azioni"><button class="btn" id="rno">Annulla</button><button class="btn primary" id="rsi" disabled>OK (3)</button></div>`, () => {
      const si = document.getElementById('rsi'), finestra = document.getElementById('dlg');
      let n = 3, chiuso = false;
      const fine = v => { if (chiuso) return; chiuso = true; clearInterval(conto); guardia.disconnect(); if (si.isConnected) chiudiDlg(); ok(v); };
      const conto = setInterval(() => { if (--n > 0) si.textContent = 'OK (' + n + ')'; else { si.textContent = 'OK'; si.disabled = false; clearInterval(conto); } }, 1000);
      const guardia = new MutationObserver(() => { if (!si.isConnected || finestra.hidden) fine(false); });      // chiusa con ×
      guardia.observe(finestra, { childList: true, attributes: true });
      si.onclick = () => fine(true);
      document.getElementById('rno').onclick = () => fine(false);
    });
  });
}
let salvando = false;
/** il tasto «Salva»: un invio per volta, mai un doppione senza volerlo */
async function salva() {
  if (salvando) return avvisino(I18N.t('Invio già in corso…'));
  salvando = true;
  const tasto = document.getElementById('tgsalvaora');
  try {
    if (leggi().inviato === impronta() && !await chiediReinvio()) return;
    if (tasto) tasto.disabled = true;
    const prima = S.ora;
    await inviaOra();
    if (S.ora !== prima) avvisino(I18N.t('✓ Inviato su Telegram'));
  } finally { salvando = false; if (tasto) tasto.disabled = false; }
}
function manda() { S.timer = null; if (attivo() && G.aperto() && G.S.modifiche !== S.inviate) invia(leggi(), true).catch(() => { /* gia' segnalato */ }); }
/** dopo ogni modifica: un solo invio quando ci si ferma per qualche secondo */
const ogni = () => Math.min(1000, Math.max(1, Math.floor(+leggi().ogni) || 1));
function programma() {
  pulsante();
  if (!attivo() || G.S.modifiche - S.inviate < ogni()) return;
  clearTimeout(S.timer); S.timer = setTimeout(manda, ATTESA);
}
/** cambiando database */
function azzera() { clearTimeout(S.timer); S.timer = null; S.base = null; S.allineate = 0; S.inviate = 0; S.ora = 0; S.errore = ''; S.stato = ''; chiudiNota(); pulsante(); }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && S.timer) { clearTimeout(S.timer); manda(); } });

// ---------------------------------------------------------------- recupero
const eGramps = d => d && /\.(gramps|gpkg|xml)$/i.test(d.file_name || '');
const stessaChat = (chat, id) => String(chat.id) === id || (chat.username && '@' + chat.username.toLowerCase() === id.toLowerCase());
const chiaveFile = d => d.file_unique_id || d.file_id;
/** data dell'ultima modifica contenuta in un database */
function ultimaModifica(doc) { let max = 0; for (const e of doc.getElementsByTagName('*')) { const c = +e.getAttribute('change'); if (c > max) max = c; } return max; }
/** ricorda il contenuto dei file gia' visti, per non riscaricarli */
function annota(doc, quando) { const c = leggi(); if (!c.token) return; const v = c.visti || {}; v[chiaveFile(doc)] = quando; c.visti = Object.fromEntries(Object.entries(v).slice(-60)); scrivi(c); }
/** true se il bot non e' amministratore della chat (in privato non serve) */
async function limitato(c) {
  const chat = await api(c.token, 'getChat?chat_id=' + encodeURIComponent(c.chat));
  if (chat.type === 'private') return false;
  try { const io = await api(c.token, 'getChatMember?chat_id=' + encodeURIComponent(c.chat) + '&user_id=' + c.token.split(':')[0]); return !/^(administrator|creator)$/.test(io.status); }
  catch (e) { return true; }
}
const chiudiNota = () => { const n = $('#tgnota'); if (n) n.remove(); };
/** avviso che resta finche' non lo si chiude: fin dove arriva la vista del bot */
async function avvisaLimiti(c) {
  if (!c.token || !c.chat || !(await limitato(c))) return;
  const t = await ultimo(c), d = t && new Date(t.data * 1000);
  const testo = t ? 'Il bot non è amministratore e potrebbe non vedere gli ultimi messaggi. L\'ultimo database che vedo è del ' + d.toLocaleDateString(I18N.codice) + ' alle ' + d.toLocaleTimeString(I18N.codice, { hour: '2-digit', minute: '2-digit' }) + ': se nella chat ce n\'è uno successivo (anche inviato da questo programma su un altro dispositivo), inoltralo.'
    : 'Il bot non è amministratore e non vede nessun database nella chat: se ce n\'è uno, inoltralo.';
  nota(testo);
}
/** database Gramps presenti nella chat, dal piu' recente: fissato, mandati al bot, ultimo gia' incontrato */
/** toglie le notifiche «… ha fissato …» create da questo bot quando fissa un backup (serve il permesso «Elimina messaggi»).
    Si cancella solo il messaggio di servizio che Telegram stesso indica: scritto dal bot e riferito a un file di albero. */
const avvisiTolti = new Set();
async function pulisciAvvisi(c, aggiornamenti) {
  const io = +String(c.token).split(':')[0];
  for (const u of aggiornamenti || await api(c.token, 'getUpdates?limit=100&offset=-100')) {
    const m = u.message;
    if (!m || !m.pinned_message || !m.from || m.from.id !== io || !stessaChat(m.chat, c.chat) || !eGramps(m.pinned_message.document)) continue;
    const chiave = m.chat.id + ':' + m.message_id;
    if (avvisiTolti.has(chiave)) continue;
    avvisiTolti.add(chiave);
    try { await api(c.token, 'deleteMessage', modulo({ chat_id: m.chat.id, message_id: m.message_id })); }
    catch (e) { /* senza il permesso la notifica resta: il backup non ne risente */ }
  }
}
async function candidati(c) {
  const trovati = [];
  const chat = await api(c.token, 'getChat?chat_id=' + encodeURIComponent(c.chat));
  const p = chat.pinned_message;
  if (p && eGramps(p.document)) trovati.push({ doc: p.document, data: p.date });
  try {
    const nuovi = await api(c.token, 'getUpdates?limit=100&offset=-100');
    const trasloco = nuovi.map(u => u.message).find(m => m && m.migrate_to_chat_id && stessaChat(m.chat, c.chat));
    if (trasloco) { spostata(c.chat, String(trasloco.migrate_to_chat_id)); c = Object.assign({}, c, { chat: String(trasloco.migrate_to_chat_id) }); }
    pulisciAvvisi(c, nuovi).catch(() => {});
    for (const u of nuovi) {
      const m = u.message || u.channel_post;
      if (m && eGramps(m.document) && stessaChat(m.chat, c.chat)) trovati.push({ doc: m.document, data: m.date });
    }
  } catch (e) { /* bot con webhook o altro: resta il messaggio fissato */ }
  // Telegram tiene i messaggi per il bot solo 24 ore: l'ultimo file visto si ricorda qui
  const s = leggi();
  if (s.chat === c.chat && s.visto) trovati.push(s.visto);
  trovati.sort((a, b) => b.data - a.data);
  if (trovati[0] && s.chat === c.chat) { s.visto = trovati[0]; scrivi(s); }
  return trovati;
}
const ultimo = async c => (await candidati(c))[0] || null;
async function scaricaDa(c, t) {
  if (t.doc.file_size > LIMITE) throw new Error('Il file supera i 20 MB che un bot può scaricare: aprilo da Telegram e caricalo a mano.');
  const f = await api(c.token, 'getFile?file_id=' + encodeURIComponent(t.doc.file_id));
  let r;
  try { r = await fetch((c.ponte || 'https://api.telegram.org') + '/file/bot' + c.token + '/' + f.file_path, { credentials: 'omit', referrerPolicy: 'no-referrer' }); }
  catch (e) {
    const x = new Error(c.ponte ? 'Il ponte non risponde: controlla che sia avviato e che l\'indirizzo sia giusto. Se il browser chiede di accedere alle app su questo dispositivo, consentilo.' : 'Telegram non permette alle pagine web di scaricare i file.');
    x.bloccato = t; throw x;
  }
  if (!r.ok) throw new Error('scaricamento non riuscito (' + r.status + ')');
  return new File([await r.blob()], t.doc.file_name);
}
async function recupera(c) {
  const trovati = await candidati(c);
  if (!trovati.length) throw new Error('In questa chat non trovo nessun database Gramps. Se ce n\'è uno (mandato da un altro bot o più di 24 ore fa), inoltralo nella chat e riprova.');
  let t = null, file = null, primo = null;
  for (const x of trovati.slice(0, 5)) {                  // il piu' recente leggibile
    try { const f = await scaricaDa(c, x); try { await G.leggi(await f.arrayBuffer()); } catch (e) { throw new Error('«' + f.name + '» non è un database Gramps leggibile: ' + e.message); } t = x; file = f; break; }
    catch (e) { primo = primo || e; if (e.bloccato) break; }
  }
  if (!file && primo.bloccato) { aMano(primo); return false; }
  if (!file) throw primo;
  const domanda = 'Trovato «' + file.name + '» del ' + new Date(t.data * 1000).toLocaleString(I18N.codice) + '.\n\nCaricarlo?'
    + (G.aperto() && nonSalvato() ? '\n\nATTENZIONE: le modifiche non salvate dell\'albero aperto andranno perse.' : '');
  if (!confirm(domanda)) return false;
  chiudiDlg();
  await apri(file);
  return true;
}

const quandoTesto = d => { const x = new Date(d * 1000); return [x.toLocaleDateString(I18N.codice), x.toLocaleTimeString(I18N.codice, { hour: '2-digit', minute: '2-digit' })]; };
/** lo scaricamento e' impedito: lo fa l'utente dall'app Telegram e sceglie il file */
function aMano(errore) {
  const t = errore.bloccato, [giorno, ora] = quandoTesto(t.data);
  dlg('Scarica il file da Telegram', `<p>${esc(errore.message)}</p>
    <p>Nella chat ho trovato «${esc(t.doc.file_name)}» del ${esc(giorno)} alle ${esc(ora)}.</p>
    <p>Apri Telegram, scarica quel file, poi sceglilo qui.</p>
    <div class="azioni"><button type="button" class="btn" id="tgchiudi">Annulla</button><label class="btn primary">Scegli il file scaricato<input type="file" id="tgfile" accept=".gramps,.gpkg,.xml" hidden></label></div>`,
  () => {
    $('#tgchiudi').onclick = chiudiDlg;
    $('#tgfile').onchange = async e => {
      const file = e.target.files[0]; if (!file) return;
      chiudiDlg(); await apri(file);
      if (G.aperto()) annota(t.doc, ultimaModifica(G.S.doc));
    };
  });
}
function nota(testo) {
  chiudiNota();
  const n = document.createElement('div'); n.id = 'tgnota'; n.className = 'banner'; n.setAttribute('role', 'status');
  n.innerHTML = `<span>${esc(testo)}</span><button type="button" aria-label="Chiudi">×</button>`;
  n.querySelector('button').onclick = chiudiNota;
  $('#banner').after(n);
}

// ---------------------------------------------------------------- vince il piu' nuovo
const persone = doc => new Set([...doc.getElementsByTagName('person')].map(p => p.getAttribute('handle')));
let controllo = null;
/** se nella chat c'e' una versione piu' nuova di quella di partenza la carica; true se l'ha fatto */
function controlla(c) {
  if (controllo) return controllo;
  controllo = (async () => {
    if (!c || !c.token || !c.chat || S.base === null || !G.aperto()) return false;
    for (const t of (await candidati(c)).slice(0, 5)) {
      const visti = leggi().visti || {};
      if (chiaveFile(t.doc) in visti && visti[chiaveFile(t.doc)] <= S.base) return false;
      if (t.doc.file_size > LIMITE) continue;
      let file, letto;
      try { file = await scaricaDa(c, t); letto = await G.leggi(await file.arrayBuffer()); }
      catch (e) {
        if (!e.bloccato) continue;                        // illeggibile: si guarda il precedente
        if (t.data <= S.base) return false;               // mandato prima dell'ultima modifica che ho
        const [giorno, ora] = quandoTesto(t.data);
        S.impedito = true;
        nota('Nella chat c\'è «' + t.doc.file_name + '» del ' + giorno + ' alle ' + ora + ', che da qui non posso scaricare: scaricalo da Telegram e aprilo.');
        return false;
      }
      const quando = ultimaModifica(letto.doc);
      annota(t.doc, quando);
      if (quando <= S.base) return false;
      const mie = persone(G.S.doc), loro = persone(letto.doc);
      if (mie.size && ![...mie].some(h => loro.has(h))) {  // un albero che non c'entra non sostituisce il tuo
        setBanner('Nella chat Telegram c\'è un database DIVERSO più recente («' + file.name + '»): non lo carico da solo. Usa «Recupera» o «Unisci database».', true);
        return false;
      }
      await vince(file, quando);
      return true;
    }
    return false;
  })().finally(() => { controllo = null; });
  return controllo;
}
async function vince(file, quando) {
  clearTimeout(S.timer); S.timer = null;
  let mio = null;
  if (G.S.modifiche !== S.allineate) {                    // le tue modifiche non si perdono: copia scaricata
    const e = await G.esporta();
    mio = new File([e.blob], e.nome.replace('_mod_', '_mia_copia_'));
    scaricaBlob(mio, mio.name);
  }
  await apri(file, quando);
  dlg('È arrivata una versione più nuova', `<p>Nella chat Telegram c'era un database <b>più recente</b> del tuo («${esc(file.name)}»): <b>ha vinto il più nuovo</b> ed è quello che vedi ora.</p>
    ${mio ? `<p>Avevi <b>modifiche non ancora inviate</b>: le ho <b>scaricate</b> in «${esc(mio.name)}». Puoi riunirle (sui dati diversi vince il più recente e il vecchio resta in nota).</p>
    <div class="azioni"><button type="button" class="btn" id="tgno">Tieni solo la versione nuova</button><button type="button" class="btn primary" id="tgfondi">Unisci anche le mie modifiche</button></div>`
    : '<div class="azioni"><button type="button" class="btn primary" id="tgno">Va bene</button></div>'}`,
  () => {
    $('#tgno').onclick = chiudiDlg;
    if ($('#tgfondi')) $('#tgfondi').onclick = async () => { chiudiDlg(); setView('unisci'); await aggiungiFontiUnione([mio]); };
  });
}
/** apre un file arrivato da Telegram: diventa la versione di partenza */
async function apri(file, quando) {
  S.daChat = true;
  try { await apriFile(file); } finally { S.daChat = false; }
  chiudiDlg();
  S.base = quando === undefined ? ultimaModifica(G.S.doc) : quando; S.allineate = G.S.modifiche;
  avvisaLimiti(leggi()).catch(() => { /* rete assente: nessun avviso */ });
}
/** appena aperto un file dal computer: se la chat ne ha uno piu' nuovo, vince quello */
function aperto() {
  if (S.daChat) return;
  S.base = ultimaModifica(G.S.doc); S.allineate = G.S.modifiche;
  chiudiNota(); S.impedito = false;
  if (attivo()) controlla(leggi()).then(caricato => caricato || S.impedito || avvisaLimiti(leggi())).catch(e => { S.errore = 'Non riesco a controllare la chat: ' + e.message; pulsante(); });
}
function sorveglia() {
  if (!attivo() || !G.aperto() || !$('#start').hidden || document.visibilityState !== 'visible' || !$('#dlg').hidden || S.timer) return;
  controlla(leggi()).catch(() => { /* si riprova al giro dopo */ });
}
setInterval(sorveglia, PERIODO);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sorveglia(); });

// ---------------------------------------------------------------- permessi
const PONTE = 'http://127.0.0.1:8793';
async function permessoNegato() {
  for (const name of ['loopback-network', 'local-network-access']) {
    try { return (await navigator.permissions.query({ name })).state === 'denied'; } catch (e) { /* nome non conosciuto da questo browser */ }
  }
  return false;
}
/** chiama il ponte (cosi' il browser chiede il permesso) e controlla cosa puo' fare il bot */
async function controllaPermessi(x, scrivere) {
  const addr = x.ponte || PONTE;
  let ponte = false;
  scrivere(['Se il browser chiede il permesso, premi «Consenti».']);
  try { const r = await fetch(addr + '/ping', { credentials: 'omit', referrerPolicy: 'no-referrer' }); ponte = r.ok && (await r.text()) === 'ponte'; } catch (e) { /* spento o bloccato */ }
  const righe = [ponte ? '✓ Ponte raggiunto: scaricamento automatico attivo.'
    : await permessoNegato() ? '✗ Il browser blocca l\'accesso al ponte: clicca l\'icona a sinistra dell\'indirizzo → Impostazioni sito → consenti «App sul dispositivo», poi ricarica.'
    : '○ Ponte non avviato (facoltativo): senza, i file li scarichi da Telegram e li scegli qui.'];
  if (x.token && x.chat) {
    try {
      const chat = await api(x.token, 'getChat?chat_id=' + encodeURIComponent(x.chat)), gruppo = /group/.test(chat.type);
      righe.push('✓ Il bot è nella chat «' + (chat.title || chat.first_name || x.chat) + '».');
      if (gruppo) righe.push((await api(x.token, 'getMe')).can_read_all_group_messages ? '✓ Il bot legge i messaggi del gruppo.'
        : '✗ Privacy del bot attiva: in @BotFather usa /setprivacy → Disable, poi togli e rimetti il bot nel gruppo.');
      let fissa = chat.type === 'private', cancella = chat.type === 'private';
      if (!fissa) {
        const io = await api(x.token, 'getChatMember?chat_id=' + encodeURIComponent(x.chat) + '&user_id=' + x.token.split(':')[0]);
        fissa = io.status === 'creator' || (io.status === 'administrator' && (io.can_pin_messages || io.can_edit_messages));   // il permesso del gruppo non vale per i bot
        cancella = io.status === 'creator' || !!io.can_delete_messages;
      }
      righe.push(fissa ? '✓ Il bot può fissare i backup.' : '✗ Il bot non può fissare: in Telegram apri il gruppo → Amministratori → aggiungi il bot con il permesso «Fissare messaggi».');
      if (chat.type !== 'private') righe.push(cancella ? '✓ Il bot toglie da solo le notifiche «ha fissato…» dei backup.' : '○ Per togliere le notifiche «ha fissato…» (facoltativo): Amministratori → il bot → attiva «Elimina messaggi».');
    } catch (e) { righe.push(e.message); }
  }
  scrivere(righe);
  return ponte ? addr : '';
}

// ---------------------------------------------------------------- maschera
function maschera() {
  const c = leggi(), daAvvio = !$('#start').hidden;
  dlg('Telegram: backup e archivio', `<p>Usa una chat Telegram come <b>archivio</b> del tuo albero: <b>a ogni modifica</b> il file viene mandato lì e, se il bot può, <b>fissato in alto</b>.</p>
    <details class="tgaiuto" open><summary><b>Mini guida (5 passi)</b></summary><ol>
      <li><b>Crea il bot.</b> In Telegram apri <a href="https://t.me/BotFather" target="_blank" rel="noopener noreferrer">@BotFather ↗</a>, scrivi <b>/newbot</b>, scegli un nome: ti dà il <b>token</b>. Incollalo qui sotto.</li>
      <li><b>Scegli la chat.</b> <em>Solo tu:</em> apri il tuo bot e scrivigli «ciao». <em>Con altri:</em> crea un gruppo e aggiungi il bot.</li>
      <li><b>Solo per i gruppi: disattiva la privacy del bot.</b> In @BotFather: <b>/setprivacy</b> → scegli il bot → <b>Disable</b>. Poi <b>togli e rimetti</b> il bot nel gruppo e, <b>se puoi</b>, rendilo <b>amministratore</b>: così fissa i backup. Con il permesso <b>«Elimina messaggi»</b> toglie anche le notifiche «ha fissato…». <b>Funziona anche senza</b>.</li>
      <li>Premi <b>«Trova il chat id»</b>.</li>
      <li>Lascia la spunta su «Invia un backup» e salva.</li></ol>
      <p><b>Se nella chat c'è un file più nuovo del tuo, vince quello</b> (anche se mandato da un'altra persona): viene caricato e le tue modifiche non inviate sono scaricate come copia.</p>
      <p>Telegram <b>non</b> mostra a un bot i messaggi di <b>altri bot</b>: di quelli vede solo il file <b>fissato in alto</b>. Se manca un file, <b>inoltralo</b> nella chat.</p></details>
    <label>Token del bot<input id="tgtoken" type="password" autocomplete="off" value="${esc(c.token || '')}" placeholder="123456:ABC…"></label>
    <label>Chat id<input id="tgchat" autocomplete="off" value="${esc(c.chat || '')}" placeholder="es. 123456789"></label>
    <p><button type="button" class="linkino" id="tgtrova">Trova il chat id</button></p>
    <p><button type="button" class="btn" id="tgperm">✔ Controlla e consenti i permessi</button></p>
    <ul id="tgesito" class="tgesito" hidden></ul>
    <details class="tgaiuto"${c.ponte ? ' open' : ''}><summary><b>Scaricamento automatico (facoltativo)</b></summary>
      <p>Telegram <b>non permette</b> alle pagine web di scaricare i file: senza altro, li scarichi dall'app e li scegli qui. Per farlo in automatico avvia sul <b>tuo computer</b> il programmino <a href="https://github.com/Ludv1c0/albero-genealogico/blob/main/tools/ponte-telegram.py" target="_blank" rel="noopener noreferrer">ponte-telegram.py ↗</a> e scrivi qui il suo indirizzo.</p>
      <label>Indirizzo del ponte<input id="tgponte" autocomplete="off" value="${esc(c.ponte || '')}" placeholder="http://127.0.0.1:8793"></label></details>
    <label class="chk"><input type="checkbox" id="tgauto"${c.auto || (daAvvio && !c.token) ? ' checked' : ''}> Invia i backup <b>automaticamente</b></label>
    <label>Ogni quante modifiche<input type="number" id="tgogni" min="1" max="1000" value="${esc(c.ogni || 1)}"></label>
    <p class="note">Puoi sempre inviare subito con il tasto «Salva» accanto a «Telegram».</p>
    <p class="note">⚠ Il database (<b>anche i dati di persone viventi</b>) viene inviato ai <b>server di Telegram</b>, non cifrato da questo programma: valgono le condizioni e la privacy policy di Telegram, e non ci si assume alcuna responsabilità. Token e chat id restano <b>solo in questo browser</b>.</p>
    <p class="note"><b>${ARCHIVIO.AVVISO}</b></p>
    <p class="note" id="tgstato">${esc(S.errore || S.stato)}</p>
    <div class="azioni"><button type="button" class="btn danger" id="tgvia">Cancella</button>${daAvvio ? '' : '<button type="button" class="btn" id="tgora">Invia ora</button>'}
      <button type="button" class="btn" id="tgsalva">${daAvvio ? 'Collega soltanto' : 'Salva'}</button><button type="button" class="btn${daAvvio ? ' primary' : ''}" id="tgprendi">${daAvvio ? 'Collega e apri l\'ultimo backup' : '⤓ Recupera l\'ultimo file'}</button></div>`,
  () => {
    const no = t => { $('#derr').textContent = t; $('#derr').hidden = !t; };
    const campi = () => {
      const x = { ogni: Math.min(1000, Math.max(1, Math.floor(+$('#tgogni').value) || 1)), token: $('#tgtoken').value.trim(), chat: $('#tgchat').value.trim(), auto: $('#tgauto').checked, ponte: $('#tgponte').value.trim().replace(/\/+$/, '') };
      if (x.ponte && !/^(https:\/\/|http:\/\/(127\.0\.0\.1|localhost)(:\d+)?($|\/))/.test(x.ponte)) { no('L\'indirizzo deve iniziare con https:// (http solo per localhost).'); return null; }
      if (!tokenValido(x.token)) { no('Il token ha la forma 123456:ABC… (te lo dà @BotFather).'); return null; }
      if (!x.chat) { no('Manca il chat id.'); return null; }
      no(''); return x;
    };
    const lavora = async (b, fn) => { b.disabled = true; try { await fn(); } catch (e) { if ($('#derr')) no(e.message); else setBanner(e.message, true); } finally { b.disabled = false; } };
    $('#tgsalva').onclick = () => { const x = campi(); if (!x) return; conserva(x); S.errore = ''; chiudiDlg(); pulsante(); if (x.auto) setBanner('Backup su Telegram attivo: parte dopo ogni modifica.'); };
    $('#tgvia').onclick = () => { try { localStorage.removeItem(K); } catch (e) {} clearTimeout(S.timer); S.errore = S.stato = ''; S.ora = 0; chiudiNota(); chiudiDlg(); pulsante(); setBanner('Token e chat id cancellati da questo browser.'); };
    $('#tgperm').onclick = e => lavora(e.target, async () => {
      const x = { token: $('#tgtoken').value.trim(), chat: $('#tgchat').value.trim(), ponte: $('#tgponte').value.trim().replace(/\/+$/, '') };
      if (x.token && !tokenValido(x.token)) x.token = '';
      const usato = await controllaPermessi(x, righe => { const u = $('#tgesito'); if (!u) return; u.hidden = false; u.innerHTML = righe.map(r => `<li>${esc(r)}</li>`).join(''); });
      // il ponte trovato si scrive da solo nel campo: basta salvare
      if (usato && $('#tgponte')) { $('#tgponte').value = usato; const s = leggi(); if (s.token) { s.ponte = usato; scrivi(s); } }
    });
    $('#tgtrova').onclick = e => lavora(e.target, async () => {
      const token = $('#tgtoken').value.trim();
      if (!tokenValido(token)) return no('Inserisci prima il token.');
      const visti = (await api(token, 'getUpdates?limit=100&offset=-100')).map(u => u.message || u.channel_post || u.my_chat_member).filter(Boolean);
      // i gruppi diventati supergruppi non vanno proposti col vecchio id
      const lasciate = new Set(visti.filter(x => x.migrate_to_chat_id).map(x => x.chat.id));
      const m = visti.filter(x => !lasciate.has(x.chat.id) && !x.migrate_to_chat_id).pop();
      if (!m) return no('Non trovo messaggi: scrivi qualcosa al bot e riprova.');
      $('#tgchat').value = m.chat.id; no('');
      let avviso = '';
      if (m.chat.type === 'group' || m.chat.type === 'supergroup') { const io = await api(token, 'getMe'); if (!io.can_read_all_group_messages) avviso = ' ⚠ La privacy del bot è ancora ATTIVA: in @BotFather usa /setprivacy → Disable, poi togli e rimetti il bot nel gruppo (passo 3).'; }
      $('#tgstato').textContent = avviso + ' Trovata la chat «' + (m.chat.title || [m.chat.first_name, m.chat.last_name].filter(Boolean).join(' ') || m.chat.username || m.chat.id) + '». Controlla che sia quella giusta.';
    });
    if ($('#tgora')) $('#tgora').onclick = e => lavora(e.target, async () => { const x = campi(); if (!x) return; conserva(x); await invia(x); });
    $('#tgprendi').onclick = e => lavora(e.target, async () => { const x = campi(); if (!x) return; conserva(x); await recupera(x); });
  });
}

/** dalla schermata iniziale, gia' collegati: un clic solo */
async function apriUltimo() {
  const b = $('#tg0apri'), m = $('#startmsg'); b.disabled = true; m.textContent = 'Cerco su Telegram…';
  try { await recupera(leggi()); if (!$('#start').hidden) m.textContent = ''; }
  catch (e) { m.textContent = e.message; }
  finally { b.disabled = false; }
}

const collegato = () => { const c = leggi(); if (!c.token || !c.chat) throw new Error('Telegram non è collegato: l\'utente deve farlo dal pulsante Telegram.'); return c; };
/** tiene fissato solo l'ultimo albero: toglie dai fissati i vecchi DATABASE mandati dal bot.
    Testi, foto, altri file e cio' che hanno fissato gli altri restano. Solo se il bot puo' fissare. */
async function togliVecchiFissati(c, nuovo, ricordati) {
  const io = +c.token.split(':')[0], leggiChat = () => api(c.token, 'getChat?chat_id=' + encodeURIComponent(c.chat));
  const togli = id => api(c.token, 'unpinChatMessage', modulo({ chat_id: c.chat, message_id: id }));
  let chat = await leggiChat();
  if (chat.type !== 'private') {
    const m = await api(c.token, 'getChatMember?chat_id=' + encodeURIComponent(c.chat) + '&user_id=' + io);
    if (!(m.status === 'creator' || (m.status === 'administrator' && (m.can_pin_messages || m.can_edit_messages)))) return;
  }
  // quelli che ha fissato questo programma si tolgono per numero
  let tolto = false;
  for (const id of ricordati || []) if (id !== nuovo) { try { await togli(id); tolto = true; } catch (e) { /* gia' tolto o cancellato */ } }
  if (tolto) chat = await leggiChat();
  // gli altri (inviati da un altro dispositivo): Telegram ne mostra uno alla volta, il piu' recente
  for (let i = 0; i < 30; i++) {
    let p = chat.pinned_message;
    // subito dopo una rimozione Telegram puo' rispondere «nessun fissato»: si riprova
    for (let k = 0; !p && tolto && k < 2; k++) { await new Promise(ok => setTimeout(ok, 1500)); p = (await leggiChat()).pinned_message; }
    if (!p || p.message_id === nuovo || !p.from || p.from.id !== io || !p.document || !/\.(gramps|gpkg)$/i.test(p.document.file_name || '')) return;
    await togli(p.message_id); tolto = true;
    chat = await leggiChat();
    if (chat.pinned_message && chat.pinned_message.message_id === p.message_id) return;     // non si e' tolto: basta
  }
}
async function inviaOra() { await invia(collegato()); if (S.errore) throw new Error(S.errore); return { ok: true, stato: S.stato }; }
async function recuperaCollegato() { const t = await ultimo(collegato()); if (!t) throw new Error('Nessun database nella chat.'); const c = collegato(); await apri(await scaricaDa(c, t)); return { caricato: G.S.nomeFile }; }

return { salva, togliVecchiFissati, inviaOra, recuperaCollegato, apriUltimo, aperto, controlla, sorveglia, maschera, programma, azzera, pulsante, recupera, ultimo, attivo, S };
})();
