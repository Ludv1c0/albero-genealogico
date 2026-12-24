// Navigazione con mouse e tastiera veri. Uso: node tests/navigazione.mjs <database.gramps> <cartella>
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const [dati, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const radice = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const porta = 9900 + Math.floor(Math.random() * 90);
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
  const val = async e => (await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true })).result.result.value;
  const foto = async n => { await dorme(250); writeFileSync(path.join(out, n + '.png'), Buffer.from((await send('Page.captureScreenshot')).result.data, 'base64')); };
  const mouse = (type, x, y, extra) => send('Input.dispatchMouseEvent', Object.assign({ type, x, y, button: 'left', clickCount: 1 }, extra));
  const clic = async (x, y) => { await mouse('mouseMoved', x, y, { button: 'none' }); await mouse('mousePressed', x, y); await mouse('mouseReleased', x, y); await dorme(150); };
  const centroDi = sel => val(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`);
  const clicSu = async sel => { const p = await centroDi(sel); if (!p) return false; await clic(...p); return true; };
  const scrivi = async t => { await send('Input.insertText', { text: t }); await dorme(150); };
  const tasto = async key => { await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode: key === 'Enter' ? 13 : 27, text: key === 'Enter' ? '\r' : undefined }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key }); await dorme(200); };
  const R = { ok: [], ko: [] }; const t = (n, c, x) => (c ? R.ok : R.ko).push(n + (!c && x !== undefined ? ' → ' + x : ''));

  await send('Runtime.enable'); await send('Page.enable');
  await send('Page.navigate', { url: 'file://' + path.join(radice, 'albero-genealogico.html') });
  await dorme(1500);
  await val(`Albero.carica(Uint8Array.from(atob(${JSON.stringify(readFileSync(dati).toString('base64'))}),c=>c.charCodeAt(0)).buffer,'prova.gramps')`);
  await val(`setBanner('');1`);
  const principale = await val('ME');

  // clic su una scheda diversa da quella selezionata, visibile nel riquadro
  const altra = await val(`(()=>{const s=document.querySelector('#alb').getBoundingClientRect();for(const g of document.querySelectorAll('#alb .card-p:not(.sel)')){const r=g.getBoundingClientRect();if(r.x>s.x+20&&r.right<s.right-20&&r.y>s.y+20&&r.bottom<Math.min(s.bottom,innerHeight)-60)return [g.dataset.p,r.x+40,r.y+18]}return null})()`);
  t('una seconda scheda è visibile', !!altra);
  const vbPrima = await val(`document.querySelector('#alb').getAttribute('viewBox')`);
  await clic(altra[1], altra[2]);
  t('clic: seleziona la persona', await val('FOCUS') === altra[0]);
  t('clic: il disegno non salta', await val(`document.querySelector('#alb').getAttribute('viewBox')`) === vbPrima);
  t('pannello dettagli aggiornato', await val(`document.querySelector('#person h2').textContent === (P(FOCUS).vuota?'Sconosciuto/a':fullName(P(FOCUS)))`));
  t('dettagli: fatti, parenti e ricerca online', await val(`(()=>{const x=document.querySelector('#person').textContent;return /Fatti/.test(x)&&/(Genitori|Figli|Fratelli|Coniugi)/.test(x)&&/Cerca online/.test(x)})()`));
  await foto('n1-dettagli');

  // trascinamento e rotellina
  const s = await val(`(()=>{const r=document.querySelector('#alb').getBoundingClientRect();return [r.x+10,r.y+10]})()`);
  await mouse('mouseMoved', s[0], s[1], { button: 'none' }); await mouse('mousePressed', s[0], s[1]);
  await mouse('mouseMoved', s[0] + 150, s[1] + 90, { buttons: 1 }); await mouse('mouseReleased', s[0] + 150, s[1] + 90); await dorme(150);
  const vbDrag = await val(`document.querySelector('#alb').getAttribute('viewBox')`);
  t('trascinamento: sposta l\'albero', vbDrag !== vbPrima);
  await mouse('mouseWheel', s[0] + 300, s[1] + 200, { button: 'none', deltaX: 0, deltaY: -240 }); await dorme(200);
  t('rotellina: ingrandisce', +(await val(`document.querySelector('#alb').getAttribute('viewBox').split(' ')[2]`)) < +vbDrag.split(' ')[2]);
  for (const z of ['in', 'out', 'reset']) await clicSu(`[data-z=${z}]`);
  t('pulsante «Vedi tutto»', await val(`document.querySelectorAll('#alb .card-p').length>50`));
  await foto('n2-vedi-tutto');

  // doppio clic per centrare
  await val(`centra(${JSON.stringify(principale)});1`);
  const d = await val(`(()=>{const s=document.querySelector('#alb').getBoundingClientRect();for(const g of document.querySelectorAll('#alb .card-p:not(.sel)')){const r=g.getBoundingClientRect();if(r.x>s.x+20&&r.right<s.right-20&&r.y>s.y+20&&r.bottom<Math.min(s.bottom,innerHeight)-60)return [g.dataset.p,r.x+40,r.y+18]}return null})()`);
  await clic(d[1], d[2]);
  const p2 = await centroDi(`#alb [data-p="${d[0]}"] .nm`); await clic(...p2);
  t('doppio clic: centra', await val('CENTRO') === d[0]);

  // ricerca dalla barra in alto
  await clicSu('#q'); const cognome = await val(`P(ME).s`); await scrivi(cognome.slice(0, 5)); await tasto('Enter');
  t('ricerca: porta alla persona', await val('CENTRO===FOCUS && !!document.querySelector("#alb .card-p.sel")'));

  // tutte le schede di navigazione, cliccate davvero
  for (const v of ['antenati', 'fan', 'discendenti', 'tutto', 'liste', 'rami', 'rel', 'calc', 'life', 'map', 'story', 'nuclei']) {
    await val('window.scrollTo(0,0);1'); await clicSu(`#tabs [data-v=${v}]`);
    t('scheda ' + v, await val(`VIEW===${JSON.stringify(v)} && document.querySelector('#main').textContent.length>20`));
  }
  // elenco: clic su una riga → dettagli
  await clicSu('#tabs [data-v=liste]');
  const riga = await val(`document.querySelectorAll('#etab tr.riga')[3].dataset.go`);
  await clicSu('#etab tr.riga:nth-of-type(4) td:nth-of-type(2)');
  t('elenco: clic su una riga mostra i dettagli', await val('FOCUS') === riga, await val('FOCUS'));
  await foto('n3-elenco');
  await clicSu('[data-act=relazioni]');
  t('«Tutte le relazioni» dal pannello', await val(`VIEW==='rel' && document.querySelectorAll('#rtab tr.riga').length>3`));
  await foto('n4-relazioni');
  // maschera di modifica aperta e chiusa con Esc
  await clicSu('#person [data-act=modifica]');
  t('pulsante Modifica apre la scheda', await val(`!document.querySelector('#dlg').hidden`));
  await foto('n5-modifica');
  await tasto('Escape');
  t('Esc chiude la scheda', await val(`document.querySelector('#dlg').hidden`));
  t('navigare non crea modifiche da salvare', await val('!nonSalvato()'));

  // finestra stretta (portatile piccolo / tablet)
  await send('Emulation.setDeviceMetricsOverride', { width: 800, height: 900, deviceScaleFactor: 1, mobile: false });
  await val(`setView('nuclei');window.scrollTo(0,0);1`); await dorme(400);
  t('finestra stretta: niente scorrimento laterale', await val('document.documentElement.scrollWidth<=innerWidth+2'), await val('document.documentElement.scrollWidth'));
  await foto('n6-stretta');

  console.log(JSON.stringify({ superate: R.ok.length, fallite: R.ko, erroriConsole: errori }, null, 1));
  ws.close();
} finally { chrome.kill(); }
