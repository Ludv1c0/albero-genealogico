// Prova l'unione di database. Dati di fantasia + (facoltativo) un database reale.
// Uso: node tests/unione.mjs <cartella di lavoro> [database.gramps]
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { tmpdir } from 'node:os';
import path from 'node:path';
const [out, reale] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const radice = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

/** costruisce un piccolo database: persone {k,n,s,g,nato,change}, famiglie {f,m,ch} */
function db(pre, persone, famiglie, note = '') {
  const h = k => `_${pre}${k}`;
  let ev = '', pe = '', fa = '';
  persone.forEach((p, i) => {
    if (p.nato) ev += `<event handle="${h('e' + p.k)}" change="${p.change || 1000}" id="E${String(i).padStart(4, '0')}"><type>Birth</type><dateval val="${p.nato}"/></event>\n`;
    pe += `<person handle="${h(p.k)}" change="${p.change || 1000}" id="I${String(i).padStart(4, '0')}"><gender>${p.g}</gender><name type="Birth Name"><first>${p.n}</first><surname>${p.s}</surname></name>${p.nato ? `<eventref hlink="${h('e' + p.k)}" role="Primary"/>` : ''}`
      + famiglie.map((f, j) => (f.ch || []).includes(p.k) ? `<childof hlink="${h('f' + j)}"/>` : '').join('')
      + famiglie.map((f, j) => f.f === p.k || f.m === p.k ? `<parentin hlink="${h('f' + j)}"/>` : '').join('') + `</person>\n`;
  });
  famiglie.forEach((f, j) => { fa += `<family handle="${h('f' + j)}" change="1000" id="F${String(j).padStart(4, '0')}"><rel type="Married"/>${f.f ? `<father hlink="${h(f.f)}"/>` : ''}${f.m ? `<mother hlink="${h(f.m)}"/>` : ''}${(f.ch || []).map(c => `<childref hlink="${h(c)}"/>`).join('')}</family>\n`; });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<database xmlns="http://gramps-project.org/xml/1.7.1/">\n<header><created date="2026-01-01" version="5.2.2"/><researcher/></header>\n<events>\n${ev}</events>\n<people>\n${pe}</people>\n<families>\n${fa}</families>\n${note}</database>\n`;
}
const P = (k, n, s, g, nato, change) => ({ k, n, s, g, nato, change });
const base = db('aa', [P('mario', 'Mario', 'Rossi', 'M', '1950-03-02'), P('anna', 'Anna', 'Bianchi', 'F', '1952'), P('luca', 'Luca', 'Rossi', 'M', '1980-05-05'), P('omonimo', 'Paolo', 'Verdi', 'M', '1900')],
  [{ f: 'mario', m: 'anna', ch: ['luca'] }]);
// database di un'altra persona: identificativi diversi, nomi scritti un po' diversamente, parenti in piu'
const altro = db('zz', [P('m', 'Mario Giuseppe', 'Rossi', 'M', '1950', 2000), P('a', 'Anna', 'Bianchi', 'F', '1952-07-01', 2000), P('l', 'Luca', 'Rossi', 'M', '1980-05-05', 2000),
  P('s', 'Sara', 'Rossi', 'F', '1983', 2000), P('n', 'Nino', 'Rossi', 'M', '1920', 2000), P('p', 'Paolo', 'Verdi', 'M', '1990', 2000)],
  [{ f: 'm', m: 'a', ch: ['l', 's'] }, { f: 'n', ch: ['m'] }]);
// stesso database modificato da qualcun altro: stessi identificativi, un dato cambiato piu' di recente
const copia = base.replace('val="1950-03-02"/>', 'val="1951-03-02"/>').replace(/(handle="_aaemario" change=")1000/, '$13000');

const porta = 9500 + Math.floor(Math.random() * 90);
const chrome = spawn(CHROME, ['--headless=new', '--no-first-run', '--lang=it-IT', '--accept-lang=it-IT', '--remote-debugging-port=' + porta, '--user-data-dir=' + mkdtempSync(path.join(tmpdir(), 'alb-')), 'about:blank'], { stdio: 'ignore' });
const dorme = ms => new Promise(r => setTimeout(r, ms));
let ok = 0; const no = [], errori = [], domande = [];
const t = (nome, vero, extra) => { if (vero) ok++; else no.push(nome + (extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
try {
  let pagina;
  for (let i = 0; i < 60 && !pagina; i++) { await dorme(250); try { pagina = (await (await fetch(`http://127.0.0.1:${porta}/json`)).json()).find(p => p.type === 'page'); } catch {} }
  const ws = new WebSocket(pagina.webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  let id = 0; const attese = new Map();
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) attese.get(d.id)(d);
    else if (d.method === 'Page.javascriptDialogOpening') { domande.push(d.params.message); send('Page.handleJavaScriptDialog', { accept: true }); }
    else if (d.method === 'Runtime.exceptionThrown') errori.push(d.params.exceptionDetails.exception?.description); };
  const send = (method, params = {}) => new Promise(r => { attese.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const val = async e => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result.result.value; };
  const foto = async n => { await dorme(250); writeFileSync(path.join(out, n + '.png'), Buffer.from((await send('Page.captureScreenshot')).result.data, 'base64')); };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: out });
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: 'file://' + path.join(radice, 'albero-genealogico.html') }); await dorme(1500);
  const carica = (xml, nome) => val(`(async()=>{await Albero.carica(new TextEncoder().encode(${JSON.stringify(xml)}).buffer,${JSON.stringify(nome)}); setView('unisci'); return 1})()`);
  const aggiungi = (xml, nome) => val(`(async()=>{await aggiungiFontiUnione([new File([${JSON.stringify(xml)}],${JSON.stringify(nome)})]); return 1})()`);
  const r = () => val(`(()=>{const r=anteprimaUnione(); return {agganci:r.agganci.map(g=>({k:g.k,stato:g.stato,p:g.p,a:g.a,b:g.b,ha:g.ha,motivi:g.motivi,mancanti:g.mancanti})), conflitti:r.conflitti.map(c=>({k:c.k,campo:c.campo,attuale:c.attuale,nuovo:c.nuovo,recente:c.recente,scelta:c.scelta||null})), riepilogo:r.riepilogo, nuovi:r.nuovi}})()`);
  const premi = async sel => { await val(`document.querySelector(${JSON.stringify(sel)}).click()`); await dorme(150); };
  const coerente = () => val(`(()=>{const q=(s)=>[...G.S.doc.getElementsByTagName(s)]; const h=new Map([...G.S.doc.getElementsByTagName('*')].filter(e=>e.getAttribute('handle')).map(e=>[e.getAttribute('handle'),e])); const err=[];
    for(const e of G.S.doc.getElementsByTagName('*')){const l=e.getAttribute('hlink'); if(l&&!h.has(l)) err.push('rotto '+e.localName)}
    for(const f of q('family')){const fh=f.getAttribute('handle'); for(const c of f.children){ if(['father','mother','childref'].includes(c.localName)){const p=h.get(c.getAttribute('hlink')); const t=c.localName==='childref'?'childof':'parentin'; if(![...p.children].some(x=>x.localName===t&&x.getAttribute('hlink')===fh)) err.push('manca '+t)}}}
    for(const tipo of ['person','family','event','note']){const ids=q(tipo).filter(e=>e.parentNode.localName!=='database').map(e=>e.getAttribute('id')); if(new Set(ids).size!==ids.length) err.push('id doppi '+tipo)}
    return err})()`);

  // ---- database indipendenti
  await carica(base, 'mio.gramps'); await aggiungi(altro, 'cugino.gramps');
  let a = await r();
  t('riconosce che sono database diversi', a.riepilogo[0].identificativo === 0, a.riepilogo);
  const di = (lista, nome) => lista.find(g => g.b.startsWith(nome));
  t('propone Mario con percentuale e motivi', di(a.agganci, 'Mario')?.stato === 'proposta' && di(a.agganci, 'Mario').p >= 60 && di(a.agganci, 'Mario').motivi.some(m => /figlio/.test(m)), di(a.agganci, 'Mario'));
  t('omonimo con date lontane non proposto', !di(a.agganci, 'Paolo'), a.agganci);
  t('segnala i figli che non trova', di(a.agganci, 'Mario').mancanti.some(m => /Sara/.test(m)), di(a.agganci, 'Mario'));
  t('nulla agganciato senza conferma', a.agganci.every(g => g.stato === 'proposta'), a.agganci);
  t('pulsante bloccato finche\' non si risponde', await val(`document.getElementById('unvai').disabled`));
  await foto('unione-proposte');
  await val(`applicaTema('light'); setBanner(''); 1`);
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 1150, deviceScaleFactor: 1, mobile: false }); await foto('14-unisci');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false }); await val(`applicaTema(null); 1`);
  await premi(`[data-unsi="${di(a.agganci, 'Mario').k}"]`); a = await r();
  t('confermato Mario, Anna e Luca seguono', ['Anna', 'Luca'].every(n => di(a.agganci, n)?.stato === 'conseguenza') && di(a.agganci, 'Mario').stato === 'confermato', a.agganci.map(g => [g.b, g.stato]));
  t('Sara e Nino restano nuovi', !di(a.agganci, 'Sara') && !di(a.agganci, 'Nino') && a.nuovi.person === 3, a.nuovi);
  await premi(`[data-unno="${di(a.agganci, 'Luca').k}"]`); a = await r();
  t('si puo\' sganciare', di(a.agganci, 'Luca')?.stato === 'separate', a.agganci.map(g => [g.b, g.stato]));
  await premi(`[data-unripensa="${di(a.agganci, 'Luca').k}"]`); a = await r();
  t('e ripensarci', di(a.agganci, 'Luca')?.stato === 'conseguenza');
  t('conflitti sui dati', a.conflitti.some(c => c.campo === 'nome' && c.scelta === null) && a.conflitti.some(c => c.campo === 'data'), a.conflitti);
  await foto('unione-agganci');
  await premi('[data-untutti="rec"]');
  t('scelte complete, pulsante attivo', await val(`!document.getElementById('unvai').disabled`));
  await premi('#unvai'); await dorme(800);
  t('nasce un file nuovo', await val(`G.S.nomeFile==='unione_mio.gramps' && SALVA.auto===null`));
  const m = await val(`(()=>{const P=Object.values(DB.people), di=n=>P.find(p=>p.n.startsWith(n)); const mario=di('Mario'), f=DB.families[mario.fs[0]];
    return {n:P.length, marii:P.filter(p=>p.n.startsWith('Mario')).length, figli:f.ch.map(c=>DB.people[c].n).sort(), padre:mario.fc.length&&DB.people[DB.families[mario.fc[0]].f].n, fam:Object.keys(DB.families).length, note:mario.note.map(x=>x.testo).join(' | ')}})()`);
  t('una sola copia di ciascuno', m.n === 7 && m.marii === 1 && m.fam === 2, m);
  t('figli e nonno collegati', m.figli.join() === 'Luca,Sara' && m.padre === 'Nino', m);
  t('nota «prima era» con la data', /prima era «Mario»/.test(m.note) && /modificato in data/.test(m.note), m.note);
  let err = await coerente(); t('collegamenti coerenti', !err.length, err);
  await foto('unione-fatta');
  await val(`G.annulla(); aggiorna(); 1`);
  t('annulla riporta alla base', await val(`Object.keys(DB.people).length===4`));

  // ---- stessa origine, scelta automatica
  await carica(base, 'mio.gramps'); await aggiungi(copia, 'copia.gramps');
  a = await r();
  t('stessa origine riconosciuta', a.riepilogo[0].identificativo === 4 && !a.agganci.length && a.riepilogo[0].nuove === 0, a.riepilogo);
  t('un solo conflitto, il piu\' recente e\' il nuovo', a.conflitti.length === 1 && a.conflitti[0].recente === 'N', a.conflitti);
  const prima = domande.length; await premi('#unauto');
  t('la scelta automatica avvisa', domande.length > prima && /non è|NON/i.test(domande.at(-1)), domande.at(-1));
  await premi('#unvai'); await dorme(600);
  const l = await val(`(()=>{const p=Object.values(DB.people).find(p=>p.n==='Mario'); return {d:p.b.data.y, n:Object.keys(DB.people).length, note:p.ev.length, testi:[...G.S.doc.getElementsByTagName('note')].map(n=>n.textContent)}})()`);
  t('vince il piu\' recente, il vecchio in nota', l.d === 1951 && l.n === 4 && l.testi.some(x => /prima era «02\/03\/1950»/.test(x)), l);
  err = await coerente(); t('coerente (stessa origine)', !err.length, err);
  // unire di nuovo lo stesso file non deve cambiare nulla
  await aggiungi(copia, 'copia.gramps'); a = await r();
  t('riunire lo stesso file non aggiunge doppioni', !Object.keys(a.nuovi).length, a.nuovi);

  // ---- database reale unito a se stesso e a quello di fantasia, poi salvato per Gramps
  if (reale) {
    const b64 = readFileSync(reale).toString('base64');
    await val(`(async()=>{await Albero.carica(Uint8Array.from(atob('${b64}'),c=>c.charCodeAt(0)).buffer,'reale.gramps'); setView('unisci'); await aggiungiFontiUnione([new File([Uint8Array.from(atob('${b64}'),c=>c.charCodeAt(0))],'stesso.gramps')]); return 1})()`);
    a = await r();
    t('reale + se stesso: niente di nuovo, niente conflitti', !Object.keys(a.nuovi).length && !a.conflitti.length && !a.agganci.length, [a.nuovi, a.conflitti.length, a.agganci.length]);
    await aggiungi(altro, 'cugino.gramps');
    const n0 = await val(`Object.keys(DB.people).length`);
    await premi('#unauto'); await premi('#unvai'); await dorme(1200);
    const n1 = await val(`Object.keys(DB.people).length`); t('reale + estraneo: aggiunte 6 persone', n1 === n0 + 6, [n0, n1]);
    err = await coerente(); t('coerente (reale)', !err.length, err);
    const xml = await val(`G.xml()`); writeFileSync(path.join(out, 'unito.gramps'), gzipSync(xml));
  }
  ws.close();
} finally { chrome.kill(); }
console.log(JSON.stringify({ superate: ok, fallite: no, erroriConsole: errori }, null, 1));
