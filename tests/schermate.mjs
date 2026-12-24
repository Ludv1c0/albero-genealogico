// Schermate per il README, da un albero dimostrativo (MAI dati privati). Uso: node tests/schermate.mjs <file.gramps>
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
const radice = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const out = path.join(radice, 'docs/img'); mkdirSync(out, { recursive: true });
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const porta = 9600 + Math.floor(Math.random() * 90);
const chrome = spawn(CHROME, ['--headless=new', '--no-first-run', '--remote-debugging-port=' + porta, '--user-data-dir=' + mkdtempSync(path.join(tmpdir(), 'alb-')), 'about:blank'], { stdio: 'ignore' });
const dorme = ms => new Promise(r => setTimeout(r, ms));
try {
  let pagina;
  for (let i = 0; i < 60 && !pagina; i++) { await dorme(250); try { pagina = (await (await fetch(`http://127.0.0.1:${porta}/json`)).json()).find(p => p.type === 'page'); } catch {} }
  const ws = new WebSocket(pagina.webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  let id = 0; const attese = new Map();
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) attese.get(d.id)(d); };
  const send = (method, params = {}) => new Promise(r => { attese.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const val = async e => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result.result.value; };
  const foto = async n => { await dorme(350); writeFileSync(path.join(out, n + '.png'), Buffer.from((await send('Page.captureScreenshot')).result.data, 'base64')); };
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
  await send('Page.navigate', { url: 'file://' + path.join(radice, 'albero-genealogico.html') });
  await dorme(1500);
  await foto('01-avvio');
  await val(`(async()=>{await Albero.carica(Uint8Array.from(atob(${JSON.stringify(readFileSync(process.argv[2]).toString('base64'))}),c=>c.charCodeAt(0)).buffer,'esempio.gramps');window.W=ME;centra(W);setBanner('');return 1})()`);
  await foto('02-nuclei');
  const scena = [
    ['03-antenati', `OPZ.generazioni=4;setView('antenati')`],
    ['04-ventaglio', `setView('fan')`],
    ['05-aggiungi-parente', `OPZ.generazioni=4;setView('nuclei');dlgAggiungi(W)`],
    ['06-modifica', `chiudiDlg();dlgPersona(W)`],
    ['07-elenco-ricerca', `chiudiDlg();setView('liste')`],
    ['08-relazioni', `setView('rel');setTimeout(()=>document.querySelector('#rtab').closest('.card').scrollIntoView(),50)`],
    ['09-gradi-parentela', `CALC={a:W,b:(Object.values(DB.people).find(p=>p.id!==W&&p.n.startsWith('Victoria'))||Object.values(DB.people)[1]).id};setView('calc');window.scrollTo(0,0)`],
    ['10-assistente', `setView('nuclei');window.scrollTo(0,0);document.getElementById('aib0').click()`],
    ['11-scura', `document.getElementById('aib0').click();document.documentElement.dataset.theme='dark';document.getElementById('tema').textContent='☾ Tema: scuro';setView('antenati')`]
  ];
  for (const [n, e] of scena) { await val(e + ';setBanner(\'\');1'); await foto(n); }
  // menu col tasto destro e telefono
  await val(`applicaTema('light');document.getElementById('aip').hidden=true;setView('nuclei');centra(ME);setBanner('');1`);
  await val(`(()=>{const e=[...document.querySelectorAll('.card-p')].find(g=>g.dataset.p!==ME && g.getBoundingClientRect().x>300 && g.getBoundingClientRect().x<700); const r=e.getBoundingClientRect(); menuPersona(e.dataset.p, r.x+90, r.y+30, e); return 1})()`);
  await foto('12-menu');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 780, deviceScaleFactor: 2, mobile: true });
  await val(`chiudiMenu();centra(ME);setBanner('');1`);
  await foto('13-telefono');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await val(`applicaTema('light');setView('nuclei');centra(ME);setBanner('');localStorage.removeItem('albero-telegram');TG.maschera();1`);
  await foto('15-telegram');
  await val(`chiudiDlg();document.querySelector('#side .ricerca').open=true;document.querySelector('#side .ricerca').scrollIntoView({block:'start'});setBanner('');1`);
  await foto('16-ricerche');
  for (const [f, o] of [['17-stampa-medievale', "tipo:'albero',tema:'miniatura'"], ['18-stampa-futuro', "tipo:'costellazione',tema:'neon'"]]) {
    await val(`STAMPE.imposta({${o}});setView('stampe');setBanner('');document.querySelector('#stanteprima').scrollIntoView({block:'start'});1`);
    await foto(f);
  }
  ws.close(); console.log('ok');
} finally { chrome.kill(); }
