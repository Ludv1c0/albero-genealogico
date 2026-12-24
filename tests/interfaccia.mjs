// Controlla l'impaginazione a varie dimensioni di finestra (zoom 100%), tema e deselezione.
// Uso: node tests/interfaccia.mjs <database.gramps> <cartella per le immagini>
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
const [dati, out] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const radice = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const porta = 9400 + Math.floor(Math.random() * 90);
const chrome = spawn(CHROME, ['--headless=new', '--no-first-run', '--lang=it-IT', '--accept-lang=it-IT', '--remote-debugging-port=' + porta, '--user-data-dir=' + mkdtempSync(path.join(tmpdir(), 'alb-')), 'about:blank'], { stdio: 'ignore' });
const dorme = ms => new Promise(r => setTimeout(r, ms));
let ok = 0; const no = [];
const t = (nome, vero, extra) => { if (vero) ok++; else no.push(nome + (extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
try {
  let pagina;
  for (let i = 0; i < 60 && !pagina; i++) { await dorme(250); try { pagina = (await (await fetch(`http://127.0.0.1:${porta}/json`)).json()).find(p => p.type === 'page'); } catch {} }
  const ws = new WebSocket(pagina.webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  let id = 0; const attese = new Map();
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) attese.get(d.id)(d); else if (d.method === 'Page.javascriptDialogOpening') send('Page.handleJavaScriptDialog', { accept: true }); };
  const send = (method, params = {}) => new Promise(r => { attese.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const val = async e => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result.result.value; };
  const misura = (w, h) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  const sistema = v => send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: v }] });
  const foto = async n => { await dorme(250); writeFileSync(path.join(out, n + '.png'), Buffer.from((await send('Page.captureScreenshot')).result.data, 'base64')); };
  const tasto = async k => { await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code: k, windowsVirtualKeyCode: 27 }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: k }); };
  const clic = async sel => { await val(`document.querySelector(${JSON.stringify(sel)}).scrollIntoView({block:'nearest'})`); const p = await val(`(()=>{const r=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`); for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: p[0], y: p[1], button: 'left', clickCount: 1 }); await dorme(200); };
  await send('Page.enable'); await misura(1440, 780); await sistema('light');
  await send('Page.navigate', { url: 'file://' + path.join(radice, 'albero-genealogico.html') });
  await dorme(1500);

  // tema: ogni clic deve cambiare davvero, con il sistema sia chiaro sia scuro
  const sfondo = () => val(`getComputedStyle(document.body).backgroundColor`);
  for (const s of ['light', 'dark']) {
    await sistema(s); await val(`localStorage.removeItem('albero-tema'); applicaTema(null)`);
    let prima = await sfondo();
    for (let i = 1; i <= 4; i++) { await clic('#tema0'); const dopo = await sfondo(); t(`tema (sistema ${s}) clic ${i} cambia`, dopo !== prima, dopo); prima = dopo; }
  }
  await val(`applicaTema(null)`); await sistema('light');
  await val(`(async()=>{await Albero.carica(Uint8Array.from(atob(${JSON.stringify(readFileSync(dati).toString('base64'))}),c=>c.charCodeAt(0)).buffer,'prova.gramps'); setBanner('');return 1})()`);

  const viste = ['nuclei', 'antenati', 'fan', 'discendenti', 'tutto', 'liste', 'rami', 'rel', 'calc', 'life', 'map', 'story', 'unisci'];
  for (const [w, h] of [[1920, 960], [1440, 780], [1366, 650], [1280, 620], [1152, 560], [1024, 600], [820, 900], [390, 780]]) {
    await misura(w, h); await dorme(150);
    const largo = w > 980 && h >= 480;
    for (const v of viste) {
      await val(`setView('${v}'); setBanner(''); 1`); await dorme(60);
      const m = await val(`(()=>{const d=document.documentElement, st=document.querySelector('.main.albero .stage'), r=st&&st.getBoundingClientRect(), mr=document.querySelector('#main').getBoundingClientRect();
        const fuori=[...document.querySelectorAll('.top .btn, #tabs button, .top input')].filter(e=>{const b=e.getBoundingClientRect();return b.width&&(b.right>innerWidth+1||b.left<0)}).map(e=>e.textContent||e.id);
        return {sw:d.scrollWidth, sh:d.scrollHeight, W:innerWidth, H:innerHeight, fuori, st: r&&{alto:Math.round(r.height), sotto:Math.round(r.bottom)}, main:Math.round(mr.height)}})()`);
      const dove = `${w}x${h} ${v}`;
      t(dove + ': niente scorrimento orizzontale', m.sw <= m.W, [m.sw, m.W]);
      if (w > 700) t(dove + ': pulsanti e schede tutti visibili', !m.fuori.length, m.fuori);
      if (largo) {
        t(dove + ': la pagina sta nella finestra', m.sh <= m.H, [m.sh, m.H]);
        t(dove + ': area principale utile', m.main >= 300, m.main);
        if (m.st) t(dove + ': albero intero visibile', m.st.sotto <= m.H && m.st.alto >= 180, m.st);
      }
    }
    await val(`setView('nuclei'); 1`); await foto(`chiaro-${w}x${h}`);
    await val(`dlgAggiungi(FOCUS); 1`);
    t(`${w}x${h} finestra di dialogo dentro lo schermo`, await val(`(()=>{const b=document.querySelector('#dlg .box').getBoundingClientRect();return b.left>=0&&b.right<=innerWidth+1})()`));
    await val(`chiudiDlg(); document.getElementById('aib0').click(); 1`);
    t(`${w}x${h} assistente dentro lo schermo`, await val(`(()=>{const b=document.getElementById('aip').getBoundingClientRect();return b.left>=0&&b.right<=innerWidth+1&&b.top>=0&&b.bottom<=innerHeight+1})()`));
    await val(`document.getElementById('aib0').click(); 1`);
  }

  // deseleziona: pulsante, tasto Esc, e si riseleziona cliccando
  await misura(1366, 650);
  const stato = () => val(`({vista:VIEW, pannello:!!document.querySelector('#person'), evidenziati:document.querySelectorAll('.card-p.sel').length, visibili:VISIBILI.size, tutti:Object.keys(DB.people).length, largo:Math.round(document.getElementById('main').getBoundingClientRect().width), titolo:document.querySelector('#main h2').textContent})`);
  await val(`setView('nuclei'); 1`);
  const prima = await stato();
  await clic('#person .desel'); let s = await stato();
  t('✕ Deseleziona: vista completa senza selezione', s.vista === 'tutto' && !s.pannello && !s.evidenziati && s.visibili === s.tutti && s.largo > prima.largo && s.titolo === 'Albero completo', s);
  await foto('deselezionato');
  await clic('.card-p'); s = await stato();
  t('un clic su una persona la riseleziona', s.pannello && s.evidenziati === 1, s);
  await val(`document.activeElement.blur(); 1`); await tasto('Escape'); await dorme(200); s = await stato();
  t('tasto Esc: deseleziona', !s.pannello && !s.evidenziati && s.vista === 'tutto', s);
  await val(`vai(ME); 1`); s = await stato(); t('dalla ricerca si riseleziona', s.pannello, s);

  // guida, Esc nelle finestre, bolla che non copre i comandi, preferenze ricordate
  await val(`vai(ME); setView('nuclei'); 1`);
  await clic('#guida'); t('la guida spiega il doppio clic', await val(`/Doppio clic/.test(document.getElementById('dlg').textContent)`));
  await foto('guida');
  await tasto('Escape'); await dorme(200); s = await stato();
  t('Esc chiude la guida senza deselezionare', s.pannello && await val(`document.getElementById('dlg').hidden`), s);
  for (const [w, h] of [[1366, 650], [820, 900]]) {
    await misura(w, h);
    for (const senza of [false, true]) {
      await val(senza ? `deseleziona(); 1` : `vai(ME); setView('nuclei'); 1`);
      await val(`document.querySelector('.zoom').scrollIntoView({block:'end'}); 1`);
      t(`${w}x${h}${senza ? ' senza selezione' : ''}: la bolla non copre «Vedi tutto»`, await val(`(()=>{const a=document.querySelector('[data-z=reset]').getBoundingClientRect(), b=document.getElementById('aib0').getBoundingClientRect(); return a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top})()`));
    }
  }
  await misura(1366, 650); await val(`vai(ME); setView('nuclei'); window.scrollTo(0,0); 1`);
  await val(`(()=>{const o=document.getElementById('og'); o.value='3'; o.dispatchEvent(new Event('change'))})(); applicaTema('light'); 1`);
  await clic('#tema');
  await val(`window.onbeforeunload=null; 1`);
  await send('Page.navigate', { url: 'file://' + path.join(radice, 'albero-genealogico.html') });
  await dorme(1500);
  t('tema e opzioni ricordati alla riapertura', await val(`document.documentElement.dataset.theme==='dark' && OPZ.generazioni===3`), await val(`[document.documentElement.dataset.theme, OPZ.generazioni]`));
  await val(`(async()=>{await Albero.carica(Uint8Array.from(atob(${JSON.stringify(readFileSync(dati).toString('base64'))}),c=>c.charCodeAt(0)).buffer,'prova.gramps'); setBanner('');return 1})()`);

  // telefono vero: tocco, dito che trascina, pizzico, doppio tocco, scheda dal basso
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 });
  const tocca = async (type, punti) => { await send('Input.dispatchTouchEvent', { type, touchPoints: punti.map(([x, y], i) => ({ x, y, id: i })) }); await dorme(40); };
  const tap = async (x, y) => { await tocca('touchStart', [[x, y]]); await tocca('touchEnd', []); };
  const centro = sel => val(`(()=>{const r=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();return [Math.round(r.x+r.width/2),Math.round(r.y+r.height/2), Math.round(r.height)]})()`);
  for (const [w, h] of [[390, 740], [360, 660], [740, 360]]) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: true });
    await val(`window.onbeforeunload=null; 1`);
    await send('Page.navigate', { url: 'file://' + path.join(radice, 'albero-genealogico.html') });
    await dorme(1500);
    t(`${w}x${h} telefono: nessun filtro sul tipo di file`, await val(`!document.getElementById('file').hasAttribute('accept')`));
    await val(`(async()=>{await Albero.carica(Uint8Array.from(atob(${JSON.stringify(readFileSync(dati).toString('base64'))}),c=>c.charCodeAt(0)).buffer,'prova.gramps'); setBanner('');return 1})()`);
    await val(`setView('nuclei'); vai(ME); 1`); await dorme(150);
    let m = await val(`(()=>{const d=document.documentElement, s=document.querySelector('.main.albero .stage').getBoundingClientRect(), f=document.querySelector('.foglio').getBoundingClientRect(); return {sw:d.scrollWidth, W:innerWidth, sh:d.scrollHeight, H:innerHeight, stage:Math.round(s.height), foglioSotto:Math.round(f.bottom), foglioAlto:Math.round(f.height)}})()`);
    t(`${w}x${h}: la pagina sta nello schermo`, m.sw <= m.W && m.sh <= m.H, m);
    t(`${w}x${h}: l'albero ha spazio`, m.stage >= (h > 500 ? 300 : 170), m.stage);
    t(`${w}x${h}: barra della scheda in basso`, Math.abs(m.foglioSotto - m.H) <= 2 && m.foglioAlto >= 44, m);
    await foto(`telefono-${w}x${h}`);
    t(`${w}x${h}: la bolla non copre «Vedi tutto»`, await val(`(()=>{const a=document.querySelector('[data-z=reset]').getBoundingClientRect(), b=document.getElementById('aib0').getBoundingClientRect(); return a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top})()`));
    const [sx, sy] = await centro('.main .stage');
    const vb = () => val(`document.getElementById('alb').getAttribute('viewBox').split(' ').map(Number)`);
    let a = await vb();
    await tocca('touchStart', [[sx - 30, sy], [sx + 30, sy]]);
    for (let i = 1; i <= 5; i++) await tocca('touchMove', [[sx - 30 - i * 12, sy], [sx + 30 + i * 12, sy]]);
    await tocca('touchEnd', []);
    let b = await vb(); t(`${w}x${h}: due dita che si allargano ingrandiscono`, b[2] < a[2] * .7, [a[2], b[2]]);
    await tocca('touchStart', [[sx, sy]]); for (let i = 1; i <= 4; i++) await tocca('touchMove', [[sx - i * 20, sy]]); await tocca('touchEnd', []);
    a = await vb(); t(`${w}x${h}: un dito trascina`, a[0] > b[0] && Math.abs(a[2] - b[2]) < 1, [b[0], a[0]]);
    // doppio tocco su un familiare: apre i suoi rami
    await val(`centra(ME); 1`); await dorme(150);
    const altro = await val(`(()=>{const s=document.querySelector('.main .stage').getBoundingClientRect(); for(const g of document.querySelectorAll('.card-p')){const r=g.getBoundingClientRect(), x=r.x+r.width/3, y=r.y+r.height/2; if(g.dataset.p!==ME && x>s.x+8 && x<s.right-8 && y>s.y+8 && y<s.bottom-60 && document.elementFromPoint(x,y)?.closest('.card-p')===g) return [x,y,g.dataset.p]} return null})()`);
    if (altro) { await tap(altro[0], altro[1]); const unico = await val(`FOCUS`); t(`${w}x${h}: un tocco seleziona`, unico === altro[2], unico);
      const [nx, ny] = await val(`(()=>{const r=document.querySelector('.card-p[data-p="${altro[2]}"]').getBoundingClientRect();return [r.x+r.width/3,r.y+r.height/2]})()`);
      await tap(nx, ny); await dorme(150); t(`${w}x${h}: doppio tocco apre i rami`, await val(`CENTRO`) === altro[2]); }
    else t(`${w}x${h}: un familiare toccabile sullo schermo`, false);
    let [fx, fy] = await centro('.foglio'); await tap(fx, fy); await dorme(250);
    t(`${w}x${h}: la scheda si apre`, await val(`document.getElementById('side').getBoundingClientRect().height > innerHeight*.5`));
    await foto(`telefono-scheda-${w}x${h}`);
    [fx, fy] = await centro('.foglio'); await tap(fx, fy); await dorme(250);
    t(`${w}x${h}: la scheda si richiude`, await val(`document.getElementById('side').getBoundingClientRect().height <= 53`));
    await val(`dlgPersona(ME); 1`);
    t(`${w}x${h}: modifica a tutto schermo`, await val(`(()=>{const r=document.querySelector('#dlg .box').getBoundingClientRect();return r.width>=innerWidth-1})()`));
    await val(`chiudiDlg(); dlgGuida(); 1`);
    t(`${w}x${h}: guida senza scorrimento orizzontale`, await val(`document.getElementById('dlg').scrollWidth <= innerWidth`));
    await val(`chiudiDlg(); 1`);
    for (const v of ['antenati','fan','liste','rami','rel','calc','life','map','story']) { await val(`setView('${v}'); 1`); await dorme(50); t(`${w}x${h} ${v}: niente scorrimento orizzontale della pagina`, await val(`document.documentElement.scrollWidth <= innerWidth`)); }
  }
  await send('Emulation.setTouchEmulationEnabled', { enabled: false });
  await misura(1366, 650); await val(`window.onbeforeunload=null; 1`);
  await send('Page.navigate', { url: 'file://' + path.join(radice, 'albero-genealogico.html') }); await dorme(1500);
  await val(`(async()=>{await Albero.carica(Uint8Array.from(atob(${JSON.stringify(readFileSync(dati).toString('base64'))}),c=>c.charCodeAt(0)).buffer,'prova.gramps'); setBanner('');return 1})()`);

  // tasto destro su una persona NON selezionata; selezione evidente; caselle vuote
  await misura(1366, 650); await val(`setView('nuclei'); centra(ME); setBanner(''); 1`); await dorme(150);
  const puntoAltro = () => val(`(()=>{const s=document.querySelector('.main .stage').getBoundingClientRect(); for(const g of document.querySelectorAll('.card-p')){const r=g.getBoundingClientRect(), x=r.x+r.width/3, y=r.y+r.height/2; if(g.dataset.p!==FOCUS && x>s.x+8 && x<s.right-8 && y>s.y+8 && y<s.bottom-60 && document.elementFromPoint(x,y)?.closest('.card-p')===g) return [x,y,g.dataset.p]} return null})()`);
  t('la persona selezionata è marcata', await val(`document.querySelectorAll('.card-p.sel .etichetta').length===1 && /Hai selezionato/.test(document.querySelector('.scelto').textContent) && /Hai selezionato/.test(document.querySelector('.hai').textContent)`));
  const [ax, ay, apid] = await puntoAltro(), prima_ = await val(`FOCUS`);
  const destro = async (x, y) => { for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'right', buttons: type === 'mousePressed' ? 2 : 0, clickCount: 1 }); await dorme(200); };
  await destro(ax, ay);
  t('tasto destro: menu della persona, senza selezionarla', await val(`!!document.getElementById('ctx') && MENU_PID==='${apid}' && FOCUS==='${prima_}'`));
  t('menu dentro lo schermo', await val(`(()=>{const r=document.getElementById('ctx').getBoundingClientRect();return r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight})()`));
  await foto('menu');
  await tasto('Escape'); await dorme(150);
  t('Esc chiude il menu e non deseleziona', await val(`!document.getElementById('ctx') && !!document.querySelector('#person')`));
  await destro(ax, ay);
  await val(`[...document.querySelectorAll('#ctx button')].find(b=>/togli legami/.test(b.textContent)).click(); 1`);
  t('dal menu si cambiano i legami di QUELLA persona', await val(`document.getElementById('dlg').textContent.includes(fullName(P('${apid}'))) && !document.getElementById('ctx')`));
  await val(`chiudiDlg(); 1`);
  const [bx, by] = await puntoAltro(); const vb0 = await val(`document.getElementById('alb').getAttribute('viewBox')`);
  await destro(bx, by); await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: bx + 150, y: by + 40 });
  t('dopo il tasto destro l\'albero non resta agganciato al mouse', await val(`document.getElementById('alb').getAttribute('viewBox')`) === vb0);
  await val(`chiudiMenu(); setView('liste'); 1`);
  const [lx, ly] = await val(`(()=>{const r=document.querySelector('tr.riga td:nth-child(2)').getBoundingClientRect();return [r.x+5,r.y+5]})()`);
  await destro(lx, ly); t('tasto destro anche negli elenchi', await val(`!!document.getElementById('ctx')`));
  await val(`chiudiMenu(); setView('nuclei'); centra(ME); 1`); await dorme(100);
  await val(`document.querySelector('.ghost').dispatchEvent(new MouseEvent('click',{bubbles:true})); 1`);
  t('la casella vuota dice cosa inserisce', await val(`/Casella vuota: inserisci (il padre|la madre) di/.test(document.getElementById('dlg').textContent) && !!document.getElementById('tuttip')`));
  await val(`chiudiDlg(); 1`);
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 });
  await val(`centra(ME); 1`); await dorme(150);
  const [tx_, ty_, tpid] = await puntoAltro(), sel_ = await val(`FOCUS`);
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: tx_, y: ty_, id: 0 }] }); await dorme(800);
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await dorme(300);
  t('tocco prolungato: stesso menu, senza selezionare', await val(`!!document.getElementById('ctx') && MENU_PID==='${tpid}' && FOCUS==='${sel_}'`), await val(`[!!document.getElementById('ctx'), MENU_PID, FOCUS]`));
  await val(`chiudiMenu(); 1`);
  await send('Emulation.setTouchEmulationEnabled', { enabled: false });

  // scheda laterale: la prima parte resta ferma mentre il resto scorre
  for (const [w, h] of [[1440, 780], [1280, 620], [390, 780]]) {
    await misura(w, h); await val(`SCHEDA_APERTA=${w < 700}; setView('nuclei'); centra(ME); setBanner(''); 1`); await dorme(150);
    const f = await val(`(()=>{const s=document.getElementById('side'), x=document.querySelector('.person .fissa'), g=document.querySelector('.person .grp'); const prima=x.getBoundingClientRect().top, gp=g.getBoundingClientRect().top; s.scrollTop=400; const r=x.getBoundingClientRect(), sr=s.getBoundingClientRect(); return {prima, dopo:r.top, alto:Math.round(r.height), pannello:Math.round(sr.height), scorso:gp-g.getBoundingClientRect().top}})()`);
    t(`${w}x${h}: intestazione della scheda ferma, il resto scorre`, f.scorso > 100 && f.dopo >= f.prima - 70 && f.dopo > 0 && f.pannello - f.alto > 120, f);
    await foto(`scheda-${w}x${h}`); await val(`document.getElementById('side').scrollTop=0; SCHEDA_APERTA=false; 1`);
  }
  await misura(1440, 780);

  // rami colorati
  await val(`localStorage.removeItem('albero-opzioni'); OPZ.colori=true; OPZ.generazioni=6; setView('nuclei'); centra(ME); setBanner(''); 1`); await dorme(150);
  const conta = () => val(`({forti:document.querySelectorAll('.alb path.forte').length, inramo:document.querySelectorAll('.card-p.inramo').length, fuori:document.querySelectorAll('.card-p.fuoriramo').length, col:document.querySelectorAll('.alb path.col').length, casella:document.getElementById('oc').checked})`);
  let c = await conta(); t('rami colorati attivi di partenza', c.casella && c.forti > 0 && c.inramo > 1 && c.fuori > 0 && c.col > 0, c);
  t('i genitori del selezionato sono nella linea', await val(`parentsOf(FOCUS).every(p=>document.querySelector('.card-p[data-p="'+p+'"]').classList.contains('inramo')) && siblingsOf(FOCUS).every(p=>{const e=document.querySelector('.card-p[data-p="'+p+'"]');return !e||e.classList.contains('fuoriramo')})`));
  const scontri = () => val(`(()=>{const v=ULTIMI_COLORI, toc=(a,b)=>a[0]<=b[2]&&b[0]<=a[2]&&a[1]<=b[3]&&b[1]<=a[3]; let n=0, tot=0, ev=0; for(let i=0;i<v.length;i++) for(let j=0;j<i;j++) if(toc(v[i].box,v[j].box)){tot++; if(v[i].tinta===v[j].tinta){n++; if(v[i].evidenza&&v[j].evidenza) ev++}} return {n,tot,ev}})()`);
  for (const v of ['nuclei', 'antenati', 'discendenti', 'tutto']) { await val(`setView('${v}'); 1`); const k = await scontri(); t(v + ': collegamenti che si toccano con colori diversi', k.ev === 0 && k.n <= k.tot * 0.03, k); await foto('rami-' + v); }
  await val(`setView('nuclei'); deseleziona(); 1`); c = await conta(); let k = await scontri();
  t('senza selezione: tutto colorato, niente attenuato', c.col > 0 && !c.forti && !c.fuori && k.n <= k.tot * 0.03, [c, k]);
  await val(`vai(ME); setView('nuclei'); 1`); await dorme(100); await clic('#oc'); c = await conta();
  t('la casella li toglie', !c.casella && !c.forti && !c.col && !c.fuori && await val(`JSON.parse(localStorage.getItem('albero-opzioni')).colori===false`), c);
  await clic('#oc'); c = await conta(); t('e li rimette', c.forti > 0, c);
  await val(`setView('liste'); 1`); t('solo nelle viste ad albero', await val(`!document.getElementById('oc')`));
  await val(`setView('nuclei'); applicaTema('dark'); 1`); await foto('rami-scuro'); await val(`applicaTema('light'); 1`);

  // immagini in tema scuro per controllo a occhio
  await val(`applicaTema('dark')`);
  for (const v of ['nuclei', 'fan', 'liste', 'rel', 'life', 'map']) { await val(`setView('${v}'); 1`); await foto('scuro-' + v); }
  await val(`setView('nuclei'); dlgPersona(ME); 1`); await foto('scuro-modifica');
  await val(`chiudiDlg(); document.getElementById('aib0').click(); 1`); await foto('scuro-assistente');
  console.log(JSON.stringify({ superate: ok, fallite: no.slice(0, 30), totaleFallite: no.length }, null, 1));
  ws.close();
} finally { chrome.kill(); }
