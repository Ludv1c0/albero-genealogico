// Uso: node tests/esegui.mjs <database.gramps> <cartella-risultati>
// Avvia un Chrome headless con profilo temporaneo (non tocca il tuo), esegue le prove e chiude.
import { spawn, execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const [dati, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const radice = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

// pacchetto .gpkg finto, con un file media
execFileSync('python3', ['-I', '-c', `
import tarfile,io,sys
with tarfile.open(sys.argv[2],'w:gz',format=tarfile.USTAR_FORMAT) as t:
    d=open(sys.argv[1],'rb').read(); i=tarfile.TarInfo('data.gramps'); i.size=len(d); t.addfile(i,io.BytesIO(d))
    m=b'contenuto-media'*100; i=tarfile.TarInfo('foto/prova.jpg'); i.size=len(m); t.addfile(i,io.BytesIO(m))
`, dati, path.join(out, 'ingresso.gpkg')]);

const porta = 9333 + Math.floor(Math.random() * 500);
const chrome = spawn(CHROME, ['--headless=new', '--no-first-run', '--lang=it-IT', '--accept-lang=it-IT', '--remote-debugging-port=' + porta, '--user-data-dir=' + mkdtempSync(path.join(tmpdir(), 'alb-')), '--window-size=1440,900', 'about:blank'], { stdio: 'ignore' });
try {
  let pagina;
  for (let i = 0; i < 60 && !pagina; i++) {
    await new Promise(r => setTimeout(r, 250));
    try { pagina = (await (await fetch(`http://127.0.0.1:${porta}/json`)).json()).find(p => p.type === 'page'); } catch {}
  }
  const ws = new WebSocket(pagina.webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  let id = 0; const attese = new Map(), errori = [];
  ws.onmessage = m => {
    const d = JSON.parse(m.data);
    if (d.id) attese.get(d.id)(d);
    else if (d.method === 'Runtime.exceptionThrown') errori.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
    else if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') errori.push(d.params.entry.text);
    else if (d.method === 'Page.javascriptDialogOpening') send('Page.handleJavaScriptDialog', { accept: true });
  };
  const send = (method, params = {}) => new Promise(r => { attese.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const val = async e => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result.result.value; };
  const foto = async nome => { await new Promise(r => setTimeout(r, 300)); writeFileSync(path.join(out, nome + '.png'), Buffer.from((await send('Page.captureScreenshot')).result.data, 'base64')); };
  await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
  await send('Page.navigate', { url: 'file://' + path.join(radice, 'albero-genealogico.html') });
  await new Promise(r => setTimeout(r, 1500));
  await foto('0-avvio');
  const b = f => readFileSync(f).toString('base64');
  await val(`window.DATI=${JSON.stringify(b(dati))};window.PACCHETTO=${JSON.stringify(b(path.join(out, 'ingresso.gpkg')))};1`);
  const R = JSON.parse(await val(readFileSync(path.join(radice, 'tests/nel-browser.js'), 'utf8')));
  if (R.export) writeFileSync(path.join(out, 'uscita.gramps'), Buffer.from(R.export, 'base64'));
  if (R.gpkg) writeFileSync(path.join(out, 'uscita.gpkg'), Buffer.from(R.gpkg, 'base64'));
  await val(`setBanner(''); 1`);
  const viste = { '1-nuclei': "setView('nuclei')", '2-antenati': "setView('antenati')", '3-tutto': "setView('tutto');document.querySelector('[data-z=reset]').click()", '4-ventaglio': "setView('fan')", '5-elenco': "setView('liste')", '6-relazioni': "setView('rel')", '7-aggiungi': "setView('nuclei');dlgAggiungi(FOCUS)" };
  for (const [n, e] of Object.entries(viste)) { await val(e + ';1'); await foto(n); }
  console.log(JSON.stringify({ superate: R.ok.length, fallite: R.ko, info: R.info, nomeExport: R.nomeExport, erroriConsole: errori }, null, 1));
  ws.close();
} finally { chrome.kill(); }
