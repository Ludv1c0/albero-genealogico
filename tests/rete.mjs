// Registra OGNI richiesta di rete mentre si usa il programma (senza assistente AI).
// Uso: node tests/rete.mjs <database.gramps> [indirizzo pubblicato]
// Atteso: in locale nessuna richiesta; online solo letture GET della pagina stessa, senza corpo.
import { spawn } from 'node:child_process';
import { readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
const [dati, indirizzo] = process.argv.slice(2);
const radice = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const porta = 9700 + Math.floor(Math.random() * 90), scarichi = mkdtempSync(path.join(tmpdir(), 'alb-dl-'));
const chrome = spawn(CHROME, ['--headless=new', '--no-first-run', '--lang=it-IT', '--accept-lang=it-IT', '--remote-debugging-port=' + porta, '--user-data-dir=' + mkdtempSync(path.join(tmpdir(), 'alb-')), 'about:blank'], { stdio: 'ignore' });
const dorme = ms => new Promise(r => setTimeout(r, ms));
try {
  let pagina;
  for (let i = 0; i < 60 && !pagina; i++) { await dorme(250); try { pagina = (await (await fetch(`http://127.0.0.1:${porta}/json`)).json()).find(p => p.type === 'page'); } catch {} }
  const ws = new WebSocket(pagina.webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  let id = 0; const attese = new Map(), richieste = [], dettagli = [];
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) attese.get(d.id)(d); else if (d.method === 'Network.requestWillBeSent') { const q = d.params.request; richieste.push(q.url); dettagli.push(q.method + ' ' + q.url + (q.hasPostData ? ' CON CORPO' : '')); } else if (d.method === 'Network.webSocketCreated') richieste.push(d.params.url); };
  const send = (method, params = {}) => new Promise(r => { attese.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const val = async e => (await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true })).result.result.value;
  await send('Network.enable'); await send('Page.enable'); await send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: scarichi });
  await send('Page.navigate', { url: indirizzo || 'file://' + path.join(radice, 'albero-genealogico.html') });
  await dorme(1500);
  const n = await val(`(async()=>{
    await Albero.carica(Uint8Array.from(atob(${JSON.stringify(readFileSync(dati).toString('base64'))}),c=>c.charCodeAt(0)).buffer,'prova.gramps');
    for (const v of ['nuclei','antenati','fan','discendenti','tutto','liste','rami','rel','calc','life','map','story']) setView(v);
    setView('nuclei'); document.querySelector('details.ricerca').open = true;   // collegamenti visibili ma non cliccati
    document.getElementById('aib0').click();                                     // assistente aperto, non configurato
    Albero.chiama('aggiungi_nota',{id:ME,testo:'prova'}); await scarica(); dlgPersona(ME); chiudiDlg();
    return Object.keys(DB.people).length })()`);
  await dorme(2000);
  const esterne = richieste.filter(u => !/^(file|data|blob):/.test(u));
  console.log(JSON.stringify({ persone: n, richiesteTotali: richieste.length, tipi: [...new Set(richieste.map(u => u.split(':')[0]))], richiesteEsterne: esterne, dettagli: indirizzo ? dettagli : undefined, cookie: await val('document.cookie') }));
  ws.close();
} finally { chrome.kill(); }
