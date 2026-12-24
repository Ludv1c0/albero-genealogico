// Prova su un database ricco (es. example.gramps di Gramps): carica, modifica poco, esporta.
// Uso: node tests/completezza.mjs <database> <cartella>   (scrive originale-uscita.gramps)
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
const [dati, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const radice = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const porta = 9800 + Math.floor(Math.random() * 90);
const chrome = spawn(CHROME, ['--headless=new', '--no-first-run', '--lang=it-IT', '--accept-lang=it-IT', '--remote-debugging-port=' + porta, '--user-data-dir=' + mkdtempSync(path.join(tmpdir(), 'alb-')), '--window-size=1440,900', 'about:blank'], { stdio: 'ignore' });
const dorme = ms => new Promise(r => setTimeout(r, ms));
try {
  let pagina;
  for (let i = 0; i < 60 && !pagina; i++) { await dorme(250); try { pagina = (await (await fetch(`http://127.0.0.1:${porta}/json`)).json()).find(p => p.type === 'page'); } catch {} }
  const ws = new WebSocket(pagina.webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  let id = 0; const attese = new Map(), errori = [];
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) attese.get(d.id)(d); else if (d.method === 'Runtime.exceptionThrown') errori.push(d.params.exceptionDetails.exception?.description); };
  const send = (method, params = {}) => new Promise(r => { attese.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const val = async e => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result.result.value; };
  await send('Runtime.enable'); await send('Page.enable');
  await send('Page.navigate', { url: 'file://' + path.join(radice, 'albero-genealogico.html') });
  await dorme(1500);
  await val(`window.D=Uint8Array.from(atob(${JSON.stringify(readFileSync(dati).toString('base64'))}),c=>c.charCodeAt(0));1`);
  const tempi = await val(`(async()=>{const T={};const m=async(n,f)=>{const t=performance.now();await f();T[n]=Math.round(performance.now()-t)};
    SALVA.ogni10=false;
    await m('carica',()=>Albero.carica(D.buffer,'esempio.gramps'));
    T.persone=Object.keys(DB.people).length;
    for(const v of ['nuclei','antenati','fan','liste','rel','rami','life','map','story','tutto']) await m(v,()=>setView(v));
    setView('nuclei');
    await m('una_modifica',()=>Albero.chiama('aggiungi_nota',{id:ME,testo:'prova'}));
    return T})()`);
  const scheda = await val(`(()=>{const p=Object.values(DB.people).sort((a,b)=>(b.ev.length+b.attr.length+b.note.length+b.url.length+Object.keys(b.altro).length*3)-(a.ev.length+a.attr.length+a.note.length+a.url.length+Object.keys(a.altro).length*3))[0];centra(p.id);return document.querySelector('#person').innerText.slice(0,900)})()`);
  writeFileSync(path.join(out, 'scheda.png'), Buffer.from((await send('Page.captureScreenshot')).result.data, 'base64'));
  const b64 = await val(`(async()=>{const u=new Uint8Array(await (await Albero.esporta()).blob.arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)})()`);
  writeFileSync(path.join(out, 'uscita.gramps'), Buffer.from(b64, 'base64'));
  console.log(JSON.stringify({ tempi_ms: tempi, scheda, erroriConsole: errori }, null, 1));
  ws.close();
} finally { chrome.kill(); }
