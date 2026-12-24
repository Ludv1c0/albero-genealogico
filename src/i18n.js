/* ====================================================================================
   LINGUE. Il programma è scritto in italiano; ogni altra lingua è un file a parte
   Tutte le scritte stanno in un foglio, src/lingue.tsv (una riga per frase italiana, una
   colonna per lingua), incorporato dal build; l'utente puo' aggiungere una colonna sua,
   conservata solo nel browser.
   La traduzione avviene sullo schermo: un testo senza traduzione resta in italiano.
   Le traduzioni sono sempre trattate come testo: possono contenere solo <b> <i> <em>
   <strong> <br> e i <a> già presenti nell'originale.
   ==================================================================================== */
const I18N = (function () {
'use strict';
const CHIAVE = 'albero-lingua', EXTRA = 'albero-lingue-extra';
const ITALIANO = { _nome: 'Italiano', _dir: 'ltr', testi: {} };
const leggi = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
const aggiunte = () => leggi(EXTRA, {});
const elenco = () => Object.assign({ it: ITALIANO }, typeof LINGUE === 'undefined' ? {} : LINGUE, aggiunte());

/** scelta dell'utente, altrimenti la lingua del browser, altrimenti inglese */
function rileva() {
  const l = elenco();
  let scelta = null; try { scelta = localStorage.getItem(CHIAVE); } catch (e) {}
  if (scelta && l[scelta]) return scelta;
  for (const x of navigator.languages || [navigator.language || '']) { const c = String(x).toLowerCase().split('-')[0]; if (l[c]) return c; }
  return l.en ? 'en' : 'it';
}

let codice = 'it', testi = {}, modelli = [], osservatore = null, raccolta = null;
const norma = s => String(s).replace(/\s+/g, ' ').trim();
const fuga = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function prepara() {
  modelli = Object.keys(testi).filter(k => /\{\d\}/.test(k) && testi[k]).map(k => {
    const ordine = []; let re = '';
    const pezzi = k.split(/(\{\d\})/);
    // davanti a " di " si prende il più possibile: "cugino di 1° grado di Anna" si taglia all'ultimo "di"
    pezzi.forEach((p, j) => { const m = p.match(/^\{(\d)\}$/); if (m) { ordine.push(+m[1]); re += pezzi[j + 1] === ' di ' && /\u00e8 $/.test(pezzi[j - 1]) ? '([\\s\\S]+)' : '([\\s\\S]+?)'; } else re += fuga(p); });
    const peso = k.replace(/\{\d\}/g, '').length;
    // modelli corti e in minuscolo ("circa {0}"): solo se c'è un numero, per non toccare le note
    return { re: new RegExp('^' + re + '$'), ordine, v: testi[k], peso, numero: peso < 7 && /^\p{Ll}/u.test(k) };
  }).sort((a, b) => b.peso - a.peso);
}
/** traduzione di una frase, o null se non c'è */
function cerca(s, profondita) {
  const k = norma(s);
  if (!k) return null;
  if (testi[k]) return testi[k];
  if ((profondita || 0) > 2) return null;
  for (const m of modelli) {
    const g = k.match(m.re); if (!g || (m.numero && !/\d/.test(g.slice(1).join('')))) continue;
    const val = []; m.ordine.forEach((n, i) => { val[n] = cerca(g[i + 1], (profondita || 0) + 1) || g[i + 1]; });
    return m.v.replace(/\{(\d)\}/g, (_, n) => val[n] == null ? '' : val[n]);
  }
  return null;
}
/** frase (anche su più righe) tradotta; invariata se non c'è traduzione */
function t(s) {
  if (codice === 'it' && !raccolta) return s;
  if (raccolta && /\p{L}{2}/u.test(s)) raccolta.add(norma(s));
  const intera = cerca(s);
  if (intera != null) { const a = String(s).match(/^\s*/)[0], z = String(s).match(/\s*$/)[0]; return a + intera + z; }
  return String(s).includes('\n') ? String(s).split('\n').map(r => r ? t(r) : r).join('\n') : s;
}

// ------------------------------------------------------------------ sullo schermo
const IN_LINEA = new Set(['B', 'STRONG', 'I', 'EM', 'BR', 'A']);
const SALTA = 'script,style,textarea,[data-nt],.aimsg.user,#stanteprima';
const ATTRIBUTI = ['title', 'placeholder', 'aria-label'];
/** elemento con testo e sola formattazione dentro: si traduce la frase intera */
function composto(el) {
  const f = el.children; if (!f.length) return false;
  for (const c of f) if (!IN_LINEA.has(c.tagName) || c.children.length) return false;
  return [...el.childNodes].some(n => n.nodeType === 3 && /\p{L}/u.test(n.nodeValue));
}
const chiaveComposta = nodi => norma([...nodi].map(n => {
  if (n.nodeType === 3) return n.nodeValue;
  if (n.nodeType !== 1) return '';
  const tag = n.tagName.toLowerCase();
  return tag === 'br' ? '<br>' : `<${tag}>${n.textContent}</${tag}>`;
}).join(''));
function scriviComposto(el, originali, traduzione) {
  const link = originali.filter(n => n.tagName === 'A'), nuovi = [];
  const stili = originali.filter(n => n.nodeType === 1 && n.tagName !== 'A' && n.tagName !== 'BR');
  const re = /<(b|strong|i|em|a)>([\s\S]*?)<\/\1>|<br\s*\/?>/g;
  let ultimo = 0, m;
  while ((m = re.exec(traduzione))) {
    if (m.index > ultimo) nuovi.push(document.createTextNode(traduzione.slice(ultimo, m.index)));
    ultimo = re.lastIndex;
    if (!m[1]) nuovi.push(document.createElement('br'));
    else if (m[1] === 'a') {                       // il collegamento originale, con i suoi eventi
      const a = link.shift();
      if (a) { if (a._i18nA == null) a._i18nA = a.textContent; a.textContent = m[2]; nuovi.push(a); } else nuovi.push(document.createTextNode(m[2]));
    } else { const e = document.createElement(m[1]); e.textContent = m[2]; const o = stili.find(x => x.tagName === e.tagName); if (o) { stili.splice(stili.indexOf(o), 1); e.className = o.className; } nuovi.push(e); }
  }
  if (ultimo < traduzione.length) nuovi.push(document.createTextNode(traduzione.slice(ultimo)));
  el.replaceChildren(...nuovi);
}
function nodoTesto(n) {
  if (n._i18n && n.nodeValue === n._i18n.v) return;
  const s = n.nodeValue; if (!/\p{L}/u.test(s)) return;
  const v = t(s);
  if (v !== s) { n._i18n = { o: s, v }; n.nodeValue = v; }
}
function attributi(el) {
  for (const a of ATTRIBUTI) {
    const s = el.getAttribute(a); if (!s) continue;
    const m = el._i18nAt || (el._i18nAt = {});
    if (m[a] && m[a].v === s) continue;
    const v = t(s);
    if (v !== s) { m[a] = { o: s, v }; el.setAttribute(a, v); }
  }
}
function traduci(n) {
  if (n.nodeType === 3) { if (n.parentElement && !n.parentElement.closest(SALTA)) nodoTesto(n); return; }
  if (n.nodeType !== 1 || n.closest(SALTA)) return;
  attributi(n);
  if (composto(n)) {
    if (n._i18nC) return;
    const originali = [...n.childNodes], k = chiaveComposta(originali);
    if (raccolta) raccolta.add(k);
    const v = cerca(k);
    if (v != null) { n._i18nC = originali; scriviComposto(n, originali, v); return; }
  }
  for (const c of [...n.childNodes]) traduci(c);
}
function ripristina(n) {
  if (n.nodeType === 3) { if (n._i18n) { n.nodeValue = n._i18n.o; n._i18n = null; } return; }
  if (n.nodeType !== 1) return;
  if (n._i18nAt) { for (const [a, x] of Object.entries(n._i18nAt)) n.setAttribute(a, x.o); n._i18nAt = null; }
  if (n._i18nC) { for (const x of n._i18nC) if (x._i18nA != null) { x.textContent = x._i18nA; x._i18nA = null; } n.replaceChildren(...n._i18nC); n._i18nC = null; }
  for (const c of [...n.childNodes]) ripristina(c);
}
function cambiamenti(lista) {
  for (const m of lista) {
    if (m.type === 'childList') {
      // contenuto riscritto dal programma: la frase composta va ritradotta
      if (m.target._i18nC && m.addedNodes.length) { m.target._i18nC = null; traduci(m.target); } else m.addedNodes.forEach(traduci);
    } else traduci(m.target);
  }
  osservatore.takeRecords();   // le nostre scritture non contano
}
/** i mesi sono usati per comporre le date: si cambiano alla fonte */
let MESI_IT = null;
function mesi(l) { if (!MESI_IT) MESI_IT = MESI.slice(); MESI.splice(0, 12, ...(Array.isArray(l._mesi) && l._mesi.length === 12 ? l._mesi.map(String) : MESI_IT)); }

function usa(c) {
  const l = elenco()[c] || ITALIANO;
  codice = elenco()[c] ? c : 'it'; testi = l.testi || {}; prepara(); mesi(l);
  document.documentElement.lang = codice;
  document.documentElement.dir = l._dir === 'rtl' ? 'rtl' : 'ltr';
}
function imposta(c) {
  try { localStorage.setItem(CHIAVE, c); } catch (e) {}
  if (osservatore) osservatore.disconnect();
  ripristina(document.body);
  usa(c);
  if (G.aperto()) render();
  traduci(document.body); guarda(); menu();
}
function guarda() { osservatore = osservatore || new MutationObserver(cambiamenti); osservatore.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTI }); }

// ------------------------------------------------------------------ scelta e lingue aggiunte
function menu() {
  const l = elenco();
  document.querySelectorAll('select.lingue').forEach(s => {
    s.replaceChildren(...Object.entries(l).map(([c, x]) => new Option(x._nome || c, c, false, c === codice)), new Option(t('➕ Aggiungi una lingua…'), '+'));
    s.onchange = () => { if (s.value === '+') { s.value = codice; maschera(); } else imposta(s.value); };
  });
}
// l'apostrofo davanti impedisce ai fogli di calcolo di leggere una formula o di mangiare le virgolette
const scriviCella = s => /^[+\-=@"']/.test(s) ? "'" + s : s;
function leggiCella(c) {
  if (c.length > 1 && c[0] === '"' && c[c.length - 1] === '"') c = c.slice(1, -1).replace(/""/g, '"');
  return c.startsWith("'") ? c.slice(1) : c;
}
/** foglio con tutte le frasi: italiano, inglese come riferimento, colonna "xx" da compilare */
function modello() {
  const en = (typeof LINGUE !== 'undefined' && LINGUE.en) || { testi: {} };
  const righe = [['italiano', 'en', 'xx'], ['_nome', 'English', ''], ['_dir', 'ltr', 'ltr'], ['_mesi', (en._mesi || []).join('|'), ''],
    ...Object.keys(en.testi).map(k => [k, en.testi[k], ''])];
  return '\ufeff' + righe.map(r => r.map(scriviCella).join('\t')).join('\n') + '\n';
}
/** dal foglio alle lingue: le colonne identiche a quelle gia' incluse si ignorano */
function daTabella(testo) {
  const righe = String(testo).replace(/^\ufeff/, '').split(/\r?\n/).filter(r => r.trim()).map(r => r.split('\t').map(leggiCella));
  const incluse = typeof LINGUE === 'undefined' ? {} : LINGUE;
  return (righe[0] || []).slice(1).map((c, i) => {
    const colonna = Object.fromEntries(righe.slice(1).filter(r => r[i + 1]).map(r => [r[0], r[i + 1]]));
    const { _nome, _dir, _mesi, ...testi } = colonna;
    return { _codice: c, _nome, _dir, _mesi: _mesi ? _mesi.split('|') : null, testi };
  }).filter(l => Object.keys(l.testi).length && !(incluse[l._codice] && Object.entries(l.testi).every(([k, v]) => incluse[l._codice].testi[k] === v)));
}
function aggiungi(dati) {
  const c = String(dati && dati._codice || '').toLowerCase();
  if (!/^[a-z]{2,3}(-[a-z0-9]{2,8})?$/.test(c) || c === 'xx' || c === 'it' || !dati.testi || typeof dati.testi !== 'object') throw new Error('File di lingua non valido: servono _codice, _nome e testi.');
  const pulito = Object.fromEntries(Object.entries(dati.testi).filter(([, v]) => typeof v === 'string' && v));
  const tutte = aggiunte();
  tutte[c] = { _nome: String(dati._nome || c).slice(0, 40), _dir: dati._dir === 'rtl' ? 'rtl' : 'ltr', _mesi: dati._mesi, testi: pulito };
  localStorage.setItem(EXTRA, JSON.stringify(tutte));
  return c;
}
function maschera() {
  dlg('Aggiungi una lingua', `<p>Scarica il foglio con tutte le scritte e aprilo con Excel, Numbers o LibreOffice. Riempi la colonna <b>xx</b>, sostituisci <b>xx</b> con la sigla della lingua (es. pt, ru, ko), salva come testo separato da tabulazioni e ricarica il file. La lingua resta <b>solo in questo browser</b>.</p>
    <div class="row2"><button class="btn" id="lgmod">⬇ Scarica il modello</button><label class="btn pri">Carica il file di lingua<input type="file" id="lgfile" accept=".tsv,.txt,.json" hidden></label></div><p id="lgerr" class="muted"></p>`);
  $('#lgmod').onclick = () => scaricaBlob(new Blob([modello()], { type: 'text/tab-separated-values' }), 'lingua.tsv');
  $('#lgfile').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const testo = await f.text(), lette = testo.trim().startsWith('{') ? [JSON.parse(testo)] : daTabella(testo);
      if (!lette.length) throw new Error('File di lingua non valido: servono _codice, _nome e testi.');
      const c = lette.map(aggiungi).pop(); chiudiDlg(); imposta(c);
    } catch (err) { $('#lgerr').textContent = t(err.message); }
  };
}
function avvia() {
  for (const n of ['confirm', 'alert', 'prompt']) { const vero = window[n].bind(window); window[n] = (m, ...r) => vero(m == null ? m : t(String(m)), ...r); }
  usa(rileva()); traduci(document.body); guarda(); menu();
}
return { avvia, imposta, t, elenco, rileva, aggiungi, modello, daTabella, traduci,
  get codice() { return codice; }, raccogli(s) { raccolta = s; traduci(document.body); } };
})();
