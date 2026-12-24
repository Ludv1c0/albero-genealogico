// Schermate (in inglese) per il README, SOLO dal database di fantasia (MAI dati veri). Uso: node tests/schermate.mjs
// Prima: python3 -I demo/genera.py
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
  await val(`localStorage.setItem('albero-lingua','en');location.reload();1`); await dorme(1500);
  await foto('01-avvio');
  await val(`(async()=>{await Albero.carica(Uint8Array.from(atob(${JSON.stringify(readFileSync(path.join(radice, 'demo/famiglia_inventata.gramps')).toString('base64'))}),c=>c.charCodeAt(0)).buffer,'demo_family.gramps');window.W=ME;centra(W);setBanner('');return 1})()`);
  await val(`window.cugino=id=>Object.keys(DB.people).find(p=>{const r=bloodRel(id,p);return r&&!r.self&&r.da===2&&r.db===2})||Object.keys(DB.people)[7];1`);
  await foto('02-nuclei');
  const scena = [
    ['03-antenati', `OPZ.generazioni=4;setView('antenati')`],
    ['04-ventaglio', `setView('fan')`],
    ['05-aggiungi-parente', `OPZ.generazioni=4;setView('nuclei');dlgAggiungi(W)`],
    ['06-modifica', `chiudiDlg();dlgPersona(W)`],
    ['07-elenco-ricerca', `chiudiDlg();setView('liste')`],
    ['08-relazioni', `setView('rel');setTimeout(()=>document.querySelector('#rtab').closest('.card').scrollIntoView(),50)`],
    ['09-gradi-parentela', `CALC={a:W,b:cugino(W)};setView('calc');window.scrollTo(0,0)`],
    ['10-assistente', `setView('nuclei');window.scrollTo(0,0);document.getElementById('aib0').click()`],
    ['11-scura', `document.getElementById('aib0').click();document.documentElement.dataset.theme='dark';setView('antenati')`]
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
  const stampe = [['17-stampa-medievale', "tipo:'albero',tema:'miniatura',generazioni:3"], ['18-stampa-futuro', "tipo:'costellazione',tema:'neon',generazioni:4"],
    ['19-filo', "tipo:'legame',tema:'pergamena',id2:cugino(W)"], ['20-fiume', "tipo:'fiume',tema:'botanico',generazioni:3"], ['21-casa', "tipo:'casa',tema:'pergamena',generazioni:2"],
    ['22-calendario', "tipo:'calendario',tema:'botanico'"], ['23-carte', "tipo:'carte',tema:'araldico'"], ['24-nomi', "tipo:'nomi',tema:'notte'"], ['25-oca', "tipo:'oca',tema:'pergamena',generazioni:3"]];
  await val(`document.getElementById('aib').style.display='none';1`).catch(()=>{});
  await send('Runtime.evaluate',{expression:"document.head.insertAdjacentHTML('beforeend','<style id=senzaai>#aib{display:none!important}</style>')"});
  for (const [f, o] of stampe) {
    await val(`STAMPE.imposta({id:W,${o}});setView('stampe');setBanner('');1`);
    // solo il disegno, intero
    const r = await val(`(()=>{const e=document.querySelector('#stanteprima svg');e.scrollIntoView({block:'start'});const b=e.getBoundingClientRect();return {x:b.x,y:b.y+scrollY,width:b.width,height:b.height}})()`);
    await dorme(350);
    writeFileSync(path.join(out, f + '.png'), Buffer.from((await send('Page.captureScreenshot', { captureBeyondViewport: true, clip: { ...r, scale: 1 } })).result.data, 'base64'));
  }
  // unione di due database di fantasia
  await val(`(async()=>{setView('unisci');await aggiungiFontiUnione([new File([Uint8Array.from(atob('${readFileSync(path.join(radice, 'demo/famiglia_cugini.gramps')).toString('base64')}'),c=>c.charCodeAt(0))],'cousins_family.gramps')]);setBanner('');window.scrollTo(0,0);return 1})()`);
  await foto('14-unisci');
  // altre lingue, anche da destra a sinistra
  await val(`setView('nuclei');centra(ME);I18N.imposta('ar');setBanner('');window.scrollTo(0,0);1`);
  await foto('26-arabo');
  // vista su misura e archivio (foto e documento disegnati sul momento: nessun file vero)
  await val(`I18N.imposta('en');setView('nuclei');centra(W);OPZ.su=2;OPZ.giu=1;OPZ.linea='paterna';setView('misura');setBanner('');window.scrollTo(0,0);for(let e=document.getElementById('person');e;e=e.parentElement)e.scrollTop=0;1`);
  await foto('28-su-misura');
  await val(`setView('tempo');TEMPO.vai(1990);setBanner('');window.scrollTo(0,0);1`);
  await foto('30-tempo');
  await val(`setView('tutto');centra(W);document.getElementById('gon').click();document.getElementById('gpc').click();setBanner('');1`);
  await foto('31-linea-genetica');
  await val(`GEN.spegni();render();1`);
  await val(`(async()=>{const c=document.createElement('canvas');c.width=240;c.height=290;const g=c.getContext('2d');g.fillStyle='#d9c7a7';g.fillRect(0,0,240,290);g.fillStyle='#6b5638';g.beginPath();g.arc(120,108,52,0,7);g.fill();g.beginPath();g.ellipse(120,290,95,115,0,Math.PI,0);g.fill();
    const b=await new Promise(ok=>c.toBlob(ok,'image/png'));setView('nuclei');centra(W);
    ARCHIVIO.imposta(true);await ARCHIVIO.allega('person',W,[new File([b],'portrait.png',{type:'image/png'})]);
    await ARCHIVIO.allega('person',W,[new File(['%PDF-1.4 demo'],'Ellis Island passenger list.pdf',{type:'application/pdf'})]);
    await new Promise(ok=>setTimeout(ok,900));setBanner('');const a=document.getElementById('archivio');let s=a.parentElement;while(s&&!(s.scrollHeight>s.clientHeight+5&&/auto|scroll/.test(getComputedStyle(s).overflowY)))s=s.parentElement;
    if(s)s.scrollTop+=a.getBoundingClientRect().top-s.getBoundingClientRect().top-8;return 1})()`);
  await foto('29-archivio');
  await val(`I18N.imposta('ja');STAMPE.imposta({tipo:'ventaglio',tema:'china',generazioni:3,id:W});setView('stampe');setBanner('');window.scrollTo(0,0);1`);
  await foto('27-giapponese');
  ws.close(); console.log('ok');
} finally { chrome.kill(); }
