// Prove eseguite dentro la pagina. Nessun dato personale: le persone sono scelte in modo generico.
(async () => {
  const R = { ok: [], ko: [], info: {} };
  const t = (nome, cond, extra) => (cond ? R.ok : R.ko).push(nome + (cond || extra === undefined ? '' : ' → ' + extra));
  const bytes = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  const b64 = async blob => { const u = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
  const conta = xml => { const d = new DOMParser().parseFromString(xml, 'application/xml'), c = {}; for (const e of d.getElementsByTagName('*')) c[e.localName] = (c[e.localName] || 0) + 1; return c; };
  const norm_ = x => x.replace(/<([\w-]+)([^<>]*?)><\/\1>/g, '<$1$2/>').replace(/>\s+</g, '><').replace(/ change="\d+"/g, '');
  try {
    t('avvio: schermata di caricamento', !document.getElementById('start').hidden && document.getElementById('app').hidden);
    await Albero.carica(bytes(DATI).buffer, 'prova.gramps');
    const originale = new TextDecoder().decode(await new Response(new Blob([bytes(DATI)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    const n0 = Object.keys(DB.people).length;
    R.info.persone = n0; R.info.famiglie = Object.keys(DB.families).length; R.info.rami = rami().length;
    t('caricamento', n0 > 0);
    const a = conta(originale), b = conta(G.xml());
    t('lettura e riscrittura senza perdite', JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort()), JSON.stringify([a, b]));
    t('testo XML identico (spazi a parte)', norm_(originale.slice(originale.indexOf('<database'))).trim() === norm_(G.xml().slice(G.xml().indexOf('<database'))).trim());

    // ---- tutte le viste, senza schede sovrapposte
    for (const v of ['nuclei', 'antenati', 'discendenti', 'tutto', 'fan', 'liste', 'rami', 'rel', 'calc', 'life', 'map', 'story']) {
      try {
        setView(v);
        const carte = [...document.querySelectorAll('#alb .card-p,#alb .ghost')].map(g => g.getAttribute('transform').match(/-?[\d.]+/g).map(Number));
        let sopra = 0; for (let i = 0; i < carte.length; i++) for (let j = i + 1; j < carte.length; j++) if (Math.abs(carte[i][0] - carte[j][0]) < CW - 1 && Math.abs(carte[i][1] - carte[j][1]) < CH - 1) sopra++;
        t('vista ' + v, document.getElementById('main').textContent.length > 20 && !sopra && !document.getElementById('main').innerHTML.includes('NaN'), 'sovrapposte ' + sopra);
        if (carte.length) R.info[v] = carte.length + ' caselle';
      } catch (e) { t('vista ' + v, false, e.stack); }
    }
    for (const tab of ['persone', 'famiglie', 'eventi', 'luoghi', 'note', 'fonti', 'citazioni', 'media', 'archivi', 'etichette']) { ELENCO.tab = tab; setView('liste'); t('elenco ' + tab, !!document.querySelector('#etab table')); }
    ELENCO.tab = 'persone';

    // ---- operazioni via API
    const api = (n, x) => Albero.chiama(n, x);
    const nuova = (nome, sesso) => ({ nome, cognome: 'Prova', sesso, nascita: { anno: 1900 } });
    const base = api('nuova_persona', { dati: nuova('Base', 'M') }).id;
    t('nuovo ramo scollegato', rami().some(r => r.length === 1 && r[0] === base));
    const add = (legame, sesso, extra) => api('aggiungi_parente', Object.assign({ id: base, legame, nuova: nuova(legame, sesso) }, extra)).id;
    const pa = add('padre', 'M'), ma = add('madre', 'F');
    t('genitori', parentsOf(base).includes(pa) && parentsOf(base).includes(ma));
    const fr = add('fratello', 'M'); t('fratello', siblingsOf(base).includes(fr) && parentsOf(fr).includes(ma));
    const p1 = add('partner', 'F', { unione: 'Married' }), p2 = add('partner', 'F', { unione: 'Unmarried' });
    t('due partner distinti', spousesOf(base).includes(p1) && spousesOf(base).includes(p2) && DB.people[base].fs.length === 2);
    const f1 = add('figlio', 'M', { con: p1 }), f2 = add('figlia', 'F', { con: p2, unione: 'Unmarried' });
    t('figli da partner diversi', parentsOf(f1).includes(p1) && parentsOf(f2).includes(p2) && !parentsOf(f2).includes(p1));
    const bio = add('padre', 'M', { tipo_genitore: 'Birth', tipo_precedente: 'Adopted' });
    t('secondo padre (illegittimo)', DB.people[base].fc.length === 2 && parentsOf(base).includes(bio) && parentsOf(base).includes(pa) && F(DB.people[base].fc[0]).figli[base].frel === 'Adopted');
    const zio = add('zio', 'M', { lato: 'mother' }); t('zio', siblingsOf(ma).includes(zio));
    const cug = add('cugino', 'M', { lato: 'mother', zio }); t('cugino', parentsOf(cug).includes(zio) && /cugino/.test(relate(base, cug).label), relate(base, cug).label);
    const nonno = add('nonno', 'M', { lato: 'father' }); t('nonno', parentsOf(pa).includes(nonno) || parentsOf(bio).includes(nonno));
    const np = add('nipotez', 'M'); t('nipote da fratello', siblingsOf(base).some(s => childrenOf(s).includes(np)));
    const av = add('antenato', 'M', { generazioni: 4, lato: 'mother' }); t('antenato a 4 generazioni', bloodRel(base, av) && bloodRel(base, av).da === 4);
    const half = add('fratellastro', 'M', { lato: 'father' }); t('fratellastro', relate(base, half).label === 'fratellastro', relate(base, half).label);
    let errore = ''; try { api('aggiungi_parente', { id: av, legame: 'padre', altro_id: base }); } catch (e) { errore = e.message; }
    t('ciclo rifiutato', /antenata|occupato|gi[àa]/.test(errore), errore);
    const prima = G.xml(); try { api('aggiungi_parente', { id: base, legame: 'fratello', altro_id: pa }); } catch (e) {}
    t('errore = nessuna modifica', G.xml() === prima);
    // ramo orfano agganciato
    const orf = api('nuova_persona', { dati: nuova('Orfano', 'M') }).id, orfF = api('aggiungi_parente', { id: orf, legame: 'figlio', nuova: nuova('FiglioOrfano', 'M') }).id;
    api('aggiungi_parente', { id: fr, legame: 'partner', altro_id: orfF });
    t('ramo agganciato', rami().find(r => r.includes(orf)).includes(base));
    const q = Object.keys(DB.people).length; api('elimina_persona', { id: np }); api('annulla'); t('elimina e annulla', Object.keys(DB.people).length === q && !!DB.people[np]);
    api('salva_evento', { id: base, tipo: 'Death', data: { anno: 1970, mese: 3, giorno: 2, modo: 'circa' }, luogo: 'Luogoprova' });
    t('evento con luogo e data incerta', DB.people[base].d.data.mod === 'circa' && placeName(DB.people[base].d.p) === 'Luogoprova');
    api('aggiungi_nota', { id: base, testo: 'Nota <b> & "virgolette" àè' }); t('nota con caratteri speciali', DB.people[base].note[0].testo === 'Nota <b> & "virgolette" àè');
    api('persona_principale', { id: base }); t('persona principale salvata', G.xml().includes('<people home="') && ME === base);
    t('relazioni complete', api('relazioni', { id: base }).length >= 14);
    t('ricerca online: solo https', api('cerca_online', { id: base }).every(l => l.url.startsWith('https://')));
    for (const v of ['nuclei', 'antenati', 'tutto', 'fan', 'rel']) { centra(base); setView(v); }
    t('viste con i nuovi legami', true);

    // ---- maschere vere (clic)
    setView('nuclei'); centra(base);
    const senza = api('nuova_persona', { dati: nuova('Sola', 'F') }).id; api('aggiungi_parente', { id: senza, legame: 'madre', nuova: nuova('MadreSola', 'F') }); centra(senza);
    const buco = document.querySelector('#alb .ghost'); t('casella tratteggiata presente', !!buco);
    buco.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    document.getElementById('nn').value = 'PadreDaBuco'; document.getElementById('ok').click();
    t('casella tratteggiata → padre inserito', parentsOf(senza).some(i => DB.people[i].n === 'PadreDaBuco'), parentsOf(senza).join());
    for (const s of ['base', 'eventi', 'note', 'fam', 'xml']) { dlgPersona(base, s); t('scheda modifica ' + s, !document.getElementById('dlg').hidden); }
    const semp = x => x.replace(/ change="\d+"/g, '');
    let x0 = G.xml(); dlgPersona(base, 'base'); document.getElementById('ok').click(); t('salva senza cambiare nulla = stessi dati', semp(G.xml()) === semp(x0));
    x0 = G.xml(); dlgPersona(base, 'note'); document.getElementById('ok').click(); t('salva note invariate', semp(G.xml()) === semp(x0));
    dlgPersona(base, 'xml'); document.getElementById('ok').click(); t('salva XML invariato', document.getElementById('dlg').hidden && DB.people[base].note.length === 1);
    dlgFamiglia(DB.people[base].fs[0]); document.getElementById('ok').click(); t('maschera famiglia', document.getElementById('dlg').hidden);
    dlgAggiungi(base); t('aggiunta a stella', !!document.querySelector('#dlg .stella')); document.querySelector('#dlg [data-sp="1"]').click(); t('partner fuori dal matrimonio preimpostato', document.getElementById('xun').value === 'Unmarried'); chiudiDlg();

    // ---- chiusura e salvataggi
    await new Promise(r => setTimeout(r, 500)); SALVA.ogni10 = true; SALVA.ultimaCopia = G.S.modifiche; let copie = 0;
    const clickVero = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) copie++; else clickVero.call(this); };
    for (let i = 0; i < 25; i++) api('aggiungi_nota', { id: base, testo: 'n' + i });
    await new Promise(r => setTimeout(r, 500)); HTMLAnchorElement.prototype.click = clickVero;
    t('copia automatica ogni 10 modifiche (25 → 2)', copie === 2, copie);
    const ev = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(ev); t('avviso alla chiusura con modifiche', ev.defaultPrevented);
    await new Promise(r => setTimeout(r, 450)); t('allarme dell\'app se si resta nella pagina', /perderai tutto/.test(document.getElementById('dlg').textContent)); chiudiDlg();
    const ev2 = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(ev2); t('si oppone anche al secondo tentativo', ev2.defaultPrevented); await new Promise(r => setTimeout(r, 450)); chiudiDlg();
    await schermataIniziale(); t('recupero di emergenza sconsigliato', /SCONSIGLIATO/.test(document.getElementById('riprendi').textContent) && /mai scaricate/.test(document.getElementById('riprendi').textContent));
    document.getElementById('rip').click(); await new Promise(r => setTimeout(r, 400)); t('recupero funziona e resta «non salvato»', !document.getElementById('app').hidden && nonSalvato() && !!DB.people[base]);
    chiudiLavoro(); t('messaggio «non hai salvato»', /perderai tutto/.test(document.getElementById('dlg').textContent)); chiudiDlg();

    // ---- assistente AI con finto server
    const veroFetch = window.fetch, chiamate = [];
    let passo = 0;
    window.fetch = async (url, o) => {
      if (/\/models/.test(url)) return new Response('{"data":[]}', { status: 200 });
      chiamate.push({ url, o });
      const m = passo++ === 0 ? { role: 'assistant', content: null, tool_calls: [{ id: 't1', type: 'function', function: { name: 'aggiungi_nota', arguments: JSON.stringify({ id: base, testo: 'scritta dalla AI' }) } }] } : { role: 'assistant', content: 'Fatto <img src=x onerror=alert(1)>' };
      return new Response(JSON.stringify({ choices: [{ message: m }] }), { status: 200 });
    };
    const note0 = DB.people[base].note.length;
    document.getElementById('aib0').click();
    document.getElementById('aiurl').value = 'http://esempio.invalid/v1'; document.getElementById('aimod').value = 'finto'; document.getElementById('aisave').click();
    t('indirizzo http non locale rifiutato', !document.getElementById('aierr').hidden);
    document.getElementById('aiurl').value = 'https://esempio.invalid/v1'; document.getElementById('aikey').value = 'chiave-di-prova-123'; document.getElementById('aiok').checked = true; document.getElementById('aisave').click();
    t('chiave nella memoria del browser', (localStorage.getItem('albero-ai') || '').includes('chiave-di-prova-123'));
    document.getElementById('aiin').value = 'aggiungi una nota'; document.getElementById('aif').requestSubmit();
    await new Promise(r => setTimeout(r, 300));
    t('assistente: di partenza chiede il consenso, si può togliere', document.getElementById('aicons').value === 'chiedi' && [...document.getElementById('aicons').options].some(o => o.value === 'libero'));
    const conf = document.querySelector('.msg.conferma button'); t('la modifica AI chiede conferma', !!conf && DB.people[base].note.length === note0);
    conf.click(); await new Promise(r => setTimeout(r, 300));
    t('modifica AI applicata', DB.people[base].note.length === note0 + 1);
    t('risposta AI mostrata come testo, non HTML', !document.querySelector('#ailog img'));
    t('chiave inviata solo al server scelto', chiamate.every(c => c.url === 'https://esempio.invalid/v1/chat/completions') && chiamate[0].o.headers.Authorization === 'Bearer chiave-di-prova-123');
    t('la chiave non finisce nel file', !G.xml().includes('chiave-di-prova'));
    window.fetch = veroFetch; localStorage.removeItem('albero-ai'); AI.azzera();

    // ---- salvataggio automatico (la finestra di scelta del file è simulata)
    let scritture = 0, ultimo = null;
    const vero = window.showSaveFilePicker;
    window.showSaveFilePicker = async () => ({ name: 'auto.gramps', createWritable: async () => ({ write: async b => { ultimo = b; }, close: async () => { scritture++; } }) });
    await apriFile(new File([bytes(DATI)], 'prova.gramps'));
    t('all\'apertura propone il salvataggio automatico', /Non farci affidamento/.test(document.getElementById('dlg').textContent));
    t('avviso fisso «non farci affidamento»', /non farci affidamento/.test(document.getElementById('avvisoauto').textContent));
    document.getElementById('si').click(); await new Promise(r => setTimeout(r, 300));
    api('nuova_persona', { dati: nuova('Automatica', 'F') }); await new Promise(r => setTimeout(r, 1200));
    const scritto = ultimo ? new TextDecoder().decode(await new Response(ultimo.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : '';
    t('il file scelto viene aggiornato a ogni modifica', scritture === 2 && scritto.includes('Automatica') && !nonSalvato(), scritture);
    window.showSaveFilePicker = vero;

    // ---- tema
    const sfondo = () => getComputedStyle(document.body).backgroundColor, tema = document.getElementById('tema');
    const t0 = sfondo(); tema.click(); const t1 = sfondo(); tema.click();
    t('tema: ogni clic passa all\'altro', t0 !== t1 && sfondo() === t0, t0 + ' / ' + t1);
    localStorage.removeItem('albero-tema'); applicaTema(null);

    // ---- apertura con salvataggio nel file, e scrittura che fallisce (file e finestre simulati)
    {
      const copie = [], veroScarica = window.scaricaBlob, veroOpen = window.showOpenFilePicker;
      window.scaricaBlob = (blob, nome) => copie.push({ blob, nome });
      let scritte = 0, rotto = false;
      const file = new File([bytes(DATI)], 'famiglia.gramps');
      window.showOpenFilePicker = async () => [{ name: file.name, getFile: async () => file, requestPermission: async () => 'granted',
        createWritable: async () => { if (rotto) throw new DOMException('permesso revocato', 'NotAllowedError'); return { write: async () => {}, close: async () => { scritte++; } }; } }];
      const attendi = () => new Promise(r => setTimeout(r, 1200));
      await apriConSalvataggio();
      t('chiede conferma prima di sovrascrivere', /scritta SOPRA/.test(document.getElementById('dlg').textContent));
      document.getElementById('si').click(); await attendi();
      t('scarica la copia dell\'originale prima di tutto', copie.length === 1 && /^famiglia_originale_.*\.gramps$/.test(copie[0].nome) && copie[0].blob.size === file.size, copie.map(c => c.nome));
      api('nuova_persona', { dati: nuova('Nelfile', 'F') }); await attendi();
      t('salva nel file aperto', scritte === 1 && !nonSalvato() && !SALVA.errore, scritte);
      rotto = true; api('nuova_persona', { dati: nuova('Persa', 'F') }); await attendi();
      t('se non riesce a scrivere lo dice forte', /NON funziona/.test(document.getElementById('dlg').textContent) && document.getElementById('avvisoauto').classList.contains('grave') && /NON si aggiorna/.test(document.getElementById('stato').textContent) && nonSalvato());
      chiudiDlg(); rotto = false; document.querySelector('[data-auto=riprova]').click(); await attendi();
      t('«Riprova» rimette a posto', !SALVA.errore && !nonSalvato() && !document.getElementById('avvisoauto').classList.contains('grave'), SALVA.errore);
      window.scaricaBlob = veroScarica; window.showOpenFilePicker = veroOpen; SALVA.auto = null;
    }

    // ---- impostazioni dell'assistente: servizi preimpostati
    {
      localStorage.removeItem('albero-ai'); sessionStorage.removeItem('albero-ai');
      const rete = window.fetch; window.fetch = async () => new Response('{"data":[]}', { status: 200 });
      const aip = document.getElementById('aip'); aip.hidden = true; AI.apri();
      const sel = document.getElementById('aiserv'), url = document.getElementById('aiurl'), testo = () => aip.textContent;
      t('OpenRouter preselezionato con il link per la chiave', sel.value === 'openrouter' && url.value === 'https://openrouter.ai/api/v1' && !!aip.querySelector('a[href="https://openrouter.ai/settings/keys"]') && /Richiedi qui la chiave API/.test(testo()));
      t('avviso su privacy, responsabilità e chiave locale', /privacy policy/.test(testo()) && /non ci si assume/.test(testo()) && /solo in questo browser/.test(testo()) && !/gratu/i.test(testo()));
      const attesi = { openai: 'api.openai.com', gemini: 'generativelanguage.googleapis.com', claude: 'api.anthropic.com', mistral: 'api.mistral.ai', ollama: 'localhost' };
      const sbagliati = Object.entries(attesi).filter(([k, h]) => { sel.value = k; sel.onchange(); return new URL(url.value).hostname !== h; });
      t('ogni servizio imposta il suo indirizzo', !sbagliati.length, sbagliati);
      sel.value = 'altro'; sel.onchange(); url.value = 'https://mio.esempio/v1'; url.oninput();
      t('indirizzo libero accettato', sel.value === 'altro' && url.value === 'https://mio.esempio/v1');
      aip.hidden = true; window.fetch = rete;
    }

    // ---- modelli in elenco, chiave che resta, storico delle conversazioni
    {
      localStorage.removeItem('albero-ai'); localStorage.removeItem('albero-ai-chat'); AI.azzera();
      const vero = window.fetch, chieste = [];
      window.fetch = async (url, o) => {
        chieste.push({ url, o });
        if (/\/models/.test(url)) return new Response(JSON.stringify({ data: /openrouter/.test(url)
          ? [{ id: 'aa/con-strumenti', supported_parameters: ['tools'] }, { id: 'aa/senza', supported_parameters: [] }, { id: 'bb/x:free', supported_parameters: ['tools'] }]
          : [{ id: 'models/uno' }, { id: 'text-embedding-9' }, { id: 'due' }] }), { status: 200 });
        const q = JSON.parse(o.body).messages.filter(m => m.role === 'user').at(-1).content;
        return new Response(JSON.stringify({ choices: [{ message: { role: 'assistant', content: 'risposta a ' + q } }] }), { status: 200 });
      };
      const aip = document.getElementById('aip'), $id = i => document.getElementById(i), un = () => new Promise(r => setTimeout(r, 150));
      const scegli = v => { $id('aiserv').value = v; $id('aiserv').onchange(); };
      const voci = () => [...$id('aisel').options].map(o => o.value).filter(Boolean);
      aip.hidden = true; AI.apri(); await un();
      t('aprire l\'assistente la prima volta non contatta nessuno', !chieste.length, chieste.map(c => c.url));
      $id('aimod').click(); await un();
      t('elenco modelli di OpenRouter: solo con strumenti', voci().join() === 'aa/con-strumenti', voci());
      $id('aisel').value = 'aa/con-strumenti'; $id('aisel').onchange();
      t('scelta dall\'elenco compila il modello', $id('aimod').value === 'aa/con-strumenti');
      t('senza impostazioni salvate non c\'è «Torna alla chat»', !$id('aiback'));
      $id('aikey').value = 'chiave-A'; $id('aiok').checked = true; $id('aisave').click();
      $id('aiset').click(); await un();
      t('riaprendo le impostazioni la chiave c\'è ancora', $id('aikey').value === 'chiave-A' && $id('aimod').value === 'aa/con-strumenti' && $id('aiok').checked);
      scegli('openai'); await un();
      t('un altro servizio non riceve la chiave di prima', $id('aikey').value === '' && !chieste.some(c => /openai\.com/.test(c.url) && (c.o.headers.Authorization || '').includes('chiave-A')));
      $id('aikey').value = 'chiave-B'; $id('aikey').onchange(); await un();
      t('con la chiave arriva l\'elenco, senza i non adatti', voci().join() === 'due,uno', voci());
      $id('aimod').value = 'uno'; $id('aiok').checked = true; $id('aisave').click(); $id('aiset').click(); await un();
      scegli('openrouter'); await un();
      t('tornando al primo servizio si ritrovano chiave e modello', $id('aikey').value === 'chiave-A' && $id('aimod').value === 'aa/con-strumenti');
      $id('aiback').click();
      t('«Torna alla chat» non salva né perde nulla', !!$id('aiin') && JSON.parse(localStorage.getItem('albero-ai')).chiave === 'chiave-B');
      const scrivi = async q => { $id('aiin').value = q; $id('aif').requestSubmit(); await un(); };
      for (let i = 1; i <= 12; i++) { $id('ainew').click(); await scrivi('domanda ' + i); }
      let lista = JSON.parse(localStorage.getItem('albero-ai-chat'));
      t('si conservano le ultime 10 conversazioni', lista.length === 10 && lista[0].titolo === 'domanda 12' && lista[9].titolo === 'domanda 3', lista.map(x => x.titolo));
      $id('ainew').click(); t('nuova chat vuota', !/domanda/.test($id('ailog').textContent));
      $id('aistor').click(); t('storico visibile', aip.querySelectorAll('[data-chat]').length === 10);
      aip.querySelectorAll('[data-chat]')[4].click();
      t('si riapre una conversazione', /domanda 8/.test($id('ailog').textContent) && /risposta a domanda 8/.test($id('ailog').textContent));
      await scrivi('ancora'); lista = JSON.parse(localStorage.getItem('albero-ai-chat'));
      t('e si continua da lì', lista.length === 10 && lista[0].titolo === 'domanda 8' && lista[0].messaggi.length === 4, lista[0]);
      t('nello storico non c\'è la chiave', !localStorage.getItem('albero-ai-chat').includes('chiave-'));
      AI.azzera(); aip.hidden = true; AI.apri();
      t('cambiando albero la chat riparte vuota, lo storico resta', !/ancora/.test($id('ailog').textContent) && JSON.parse(localStorage.getItem('albero-ai-chat')).length === 10);
      $id('aistor').click(); aip.querySelector('[data-via]').click(); t('si cancella una conversazione', aip.querySelectorAll('[data-chat]').length === 9);
      $id('aiback').click(); $id('aiset').click(); await un(); $id('aidel').click(); await un();
      t('«Cancella chiave» toglie solo quella del servizio mostrato', !localStorage.getItem('albero-ai').includes('chiave-B') && localStorage.getItem('albero-ai').includes('chiave-A'), localStorage.getItem('albero-ai'));
      window.fetch = vero; localStorage.removeItem('albero-ai'); localStorage.removeItem('albero-ai-chat'); AI.azzera();
    }

    // ---- backup su Telegram (finto server)
    {
      const vero = window.fetch, veroConfirm = window.confirm, chiamate = [];
      let fissato = null, spedito = null, guasto = false, numero = 0;
      const si = r => new Response(JSON.stringify({ ok: true, result: r }), { status: 200 });
      window.fetch = async (url, o) => {
        chiamate.push(url);
        if (/\/file\/bot/.test(url)) return new Response(spedito);
        const metodo = url.split('/').pop().split('?')[0];
        if (guasto) return new Response(JSON.stringify({ ok: false, description: 'chat not found' }), { status: 400 });
        if (metodo === 'sendDocument') { spedito = o.body.get('document'); return si({ message_id: 7, document: { file_unique_id: 'u' + (++numero), file_id: 'f' + numero, file_name: spedito.name } }); }
        if (metodo === 'pinChatMessage') { fissato = { date: 1790000000, document: { file_unique_id: 'u' + numero, file_id: 'f1', file_name: spedito.name, file_size: spedito.size } }; return si(true); }
        if (metodo === 'getChat') return si({ id: 5, pinned_message: fissato });
        if (metodo === 'getUpdates') return si([{ message: { chat: { id: 5, first_name: 'Io' }, date: 1700000000, text: 'ciao' } }]);
        if (metodo === 'getFile') return si({ file_path: 'documents/file_1' });
        return si(true);
      };
      const $id = i => document.getElementById(i), un = ms => new Promise(r => setTimeout(r, ms));
      localStorage.removeItem('albero-telegram');
      await Albero.carica(bytes(DATI).buffer, 'prova.gramps'); chiudiDlg(); TG.azzera();
      api('nuova_persona', { dati: nuova('SenzaTelegram', 'F') }); await un(9000);
      t('senza impostazioni non contatta Telegram', !chiamate.length, chiamate);
      $id('tg').click(); $id('tgtoken').value = '123:abc'; $id('tgtrova').click(); await un(200);
      t('trova il chat id', $id('tgchat').value === '5', $id('tgchat').value);
      $id('tgauto').checked = true; $id('tgsalva').click();
      api('nuova_persona', { dati: nuova('Uno', 'F') }); api('nuova_persona', { dati: nuova('Ultima', 'F') }); await un(10000);
      t('dopo le modifiche un solo backup, fissato in alto', chiamate.filter(u => /sendDocument/.test(u)).length === 1 && !!fissato && /_backup_.*\.gramps$/.test(spedito.name), chiamate.map(u => u.split('/').pop()));
      t('il file inviato contiene le modifiche e non il token', await (async () => { const x = new TextDecoder().decode(await new Response(spedito.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); return x.includes('Ultima') && !x.includes('123:abc'); })());
      window.confirm = () => true;
      await Albero.carica(bytes(DATI).buffer, 'vecchio.gramps'); chiudiDlg();
      await TG.recupera({ token: '123:abc', chat: '5' }); await un(300); chiudiDlg();
      t('recupera e carica l\'ultimo backup', Object.values(DB.people).some(p => p.n === 'Ultima') && /_backup_/.test(G.S.nomeFile), G.S.nomeFile);
      spedito = new File(['non un albero'], 'rotto.gramps'); fissato.document.file_name = 'rotto.gramps';
      let msg = ''; try { await TG.recupera({ token: '123:abc', chat: '5' }); } catch (e) { msg = e.message; }
      t('un file non valido non viene caricato', /non è un database/.test(msg) && /_backup_/.test(G.S.nomeFile), msg);
      fissato = null; { const x = JSON.parse(localStorage.getItem('albero-telegram') || '{}'); delete x.visto; localStorage.setItem('albero-telegram', JSON.stringify(x)); } msg = ''; try { await TG.recupera({ token: '123:abc', chat: '5' }); } catch (e) { msg = e.message; }
      t('se non c\'è nulla lo dice', /non trovo/.test(msg) && /inoltralo/.test(msg), msg);
      guasto = true; api('nuova_persona', { dati: nuova('Persa', 'F') }); await un(10000);
      t('se l\'invio fallisce lo dice', /NON riuscito/.test($id('banner').textContent) && /⚠/.test($id('tg').textContent));
      // dalla pagina di apertura dei file
      guasto = false; localStorage.removeItem('albero-telegram'); chiudiDlg(); await schermataIniziale();
      t('riquadro Telegram nella pagina di apertura', /Collega un tuo bot/.test($id('tg0testo').textContent) && $id('tg0apri').hidden);
      spedito = new File([bytes(DATI)], 'daltelegram.gramps'); fissato = { date: 1790000000, document: { file_id: 'f2', file_name: 'daltelegram.gramps', file_size: spedito.size } };
      $id('tg0').click(); $id('tgtoken').value = '123:abc'; $id('tgchat').value = '5';
      t('dall\'avvio: backup proposto attivo, niente «Invia ora»', $id('tgauto').checked && !$id('tgora'));
      $id('tgprendi').click(); await un(600); chiudiDlg();
      t('collega e apre in un colpo', !$id('app').hidden && G.S.nomeFile === 'daltelegram.gramps' && TG.attivo(), G.S.nomeFile);
      await schermataIniziale();
      t('poi basta un clic', !$id('tg0apri').hidden && /Collegato/.test($id('tg0testo').textContent));
      $id('tg0apri').click(); await un(600); chiudiDlg();
      t('apre l\'ultimo backup', !$id('app').hidden && G.S.nomeFile === 'daltelegram.gramps');
      // ---- vince il piu' nuovo
      chiudiDlg(); localStorage.removeItem('albero-telegram'); localStorage.setItem('albero-telegram', JSON.stringify({ token: '123:abc', chat: '5', auto: true }));
      const copie = [], veroScarica = window.scaricaBlob; window.scaricaBlob = (b, n) => copie.push(n);
      const versione = async (nomePersona, spostamento) => {
        await G.apri(bytes(DATI).buffer, 'prova.gramps');
        let xml = G.xml();
        const p = G.S.doc.getElementsByTagName('person')[0].getAttribute('handle');
        xml = xml.replace(new RegExp('(handle="' + p + '"[^>]*change=")\\d+'), '$1' + (Math.floor(Date.now() / 1000) + spostamento)).replace('</people>', '<person handle="_altro' + nomePersona + '" change="' + (Math.floor(Date.now() / 1000) + spostamento) + '" id="I9' + Math.abs(spostamento) + '"><gender>F</gender><name type="Birth Name"><first>' + nomePersona + '</first></name></person></people>');
        return new File([xml], nomePersona + '.gramps');
      };
      const nuovoFile = await versione('DaAltri', 100000), vecchioFile = await versione('Vecchia', -999999999);
      const metti = (f, u) => { spedito = f; fissato = { date: 1790000000 + u, document: { file_unique_id: 'x' + u, file_id: 'x' + u, file_name: f.name, file_size: f.size } }; };
      const nomi = () => Object.values(DB.people).map(p => p.n);
      fissato = null; await apriFile(new File([bytes(DATI)], 'locale.gramps')); await un(300); chiudiDlg();
      metti(vecchioFile, 1); await TG.controlla({ token: '123:abc', chat: '5' });
      t('un file più vecchio nella chat non sostituisce', !nomi().includes('Vecchia') && G.S.nomeFile === 'locale.gramps', G.S.nomeFile);
      metti(nuovoFile, 2); await apriFile(new File([bytes(DATI)], 'locale.gramps')); await un(500);
      t('all\'apertura vince il più nuovo della chat', nomi().includes('DaAltri') && G.S.nomeFile === 'DaAltri.gramps' && /più recente/.test($id('dlg').textContent) && !copie.length, G.S.nomeFile);
      chiudiDlg();
      // qualcun altro manda una versione mentre io ho una modifica da inviare
      fissato = null; localStorage.setItem('albero-telegram', JSON.stringify({ token: '123:abc', chat: '5', auto: true }));
      await apriFile(new File([bytes(DATI)], 'locale.gramps')); await un(500); chiudiDlg();
      const inviiPrima = chiamate.filter(u => /sendDocument/.test(u)).length;
      api('nuova_persona', { dati: nuova('MiaModifica', 'F') });
      metti(await (async () => { const f = nuovoFile; return f; })(), 3); await un(10000);
      t('il mio invio non scavalca la versione più nuova', chiamate.filter(u => /sendDocument/.test(u)).length === inviiPrima && nomi().includes('DaAltri'), nomi().slice(-3));
      t('le mie modifiche sono scaricate come copia', copie.length === 1 && /mia_copia/.test(copie[0]) && !!$id('tgfondi'), copie);
      $id('tgfondi').click(); await un(400);
      t('e si possono riunire', VIEW === 'unisci' && /mia_copia/.test($id('main').textContent));
      metti(await versione('Estranea', 5), 9);
      spedito = new File([(await spedito.text()).replace(/handle="_/g, 'handle="_z').replace(/hlink="_/g, 'hlink="_z').replace(/change="\d+"/g, 'change="' + (Math.floor(Date.now() / 1000) + 200000) + '"')], 'estraneo.gramps');
      await apriFile(new File([bytes(DATI)], 'locale.gramps')); await un(500);
      t('un albero estraneo non sostituisce il mio', G.S.nomeFile === 'locale.gramps' && /DIVERSO/.test($id('banner').textContent), G.S.nomeFile);
      chiudiDlg();
      {
        // ---- resta fissato solo l'ultimo database del bot
        const prima = window.fetch, rispondi = x => new Response(JSON.stringify({ ok: true, result: x }), { headers: { 'content-type': 'application/json' } });
        const msg = (id, chi, nome) => ({ message_id: id, date: 1700000000 + id, from: { id: chi }, document: nome ? { file_name: nome, file_unique_id: 'x' + id, file_id: 'f' + id } : undefined, text: nome ? undefined : 'ciao' });
        const giro = async (fissati, admin) => {
          const tolti = [];
          window.fetch = async (u, o) => {
            if (/getChatMember/.test(u)) return rispondi({ status: admin ? 'administrator' : 'member', can_pin_messages: admin });
            if (/getChat\?/.test(u)) return rispondi({ type: 'supergroup', pinned_message: fissati.filter(m => !tolti.includes(m.message_id)).sort((a, b) => b.date - a.date)[0] });
            if (/unpinChatMessage/.test(u)) { tolti.push(+o.body.get('message_id')); return rispondi(true); }
            return prima(u, o);
          };
          await TG.togliVecchiFissati({ token: '123:abc', chat: '5' }, 999); return tolti.join();
        };
        const base = [msg(1, 123, null), msg(2, 77, 'altro.gramps'), msg(3, 123, 'a_backup.gramps'), msg(4, 123, 'b_backup.gpkg')];
        t('fissati: toglie i vecchi database del bot e si ferma al file di un altro', await giro(base, true) === '4,3');
        t('fissati: documenti che non sono database restano', await giro([msg(5, 123, 'a.gramps'), msg(6, 123, 'note.pdf')], true) === '');
        t('fissati: senza diritti di amministratore non tocca nulla', await giro(base, false) === '');
        // dopo una rimozione Telegram risponde per un momento «nessun fissato»
        const pila = [msg(3, 123, 'a_backup.gramps'), msg(4, 123, 'b_backup.gramps')], via = []; let vuoto = 0;
        window.fetch = async (u, o) => {
          if (/getChatMember/.test(u)) return rispondi({ status: 'administrator', can_pin_messages: true });
          if (/getChat\?/.test(u)) { if (vuoto) { vuoto--; return rispondi({ type: 'supergroup' }); } return rispondi({ type: 'supergroup', pinned_message: pila.filter(m => !via.includes(m.message_id)).sort((a, b) => b.date - a.date)[0] }); }
          if (/unpinChatMessage/.test(u)) { via.push(+o.body.get('message_id')); vuoto = 1; return rispondi(true); }
          return prima(u, o);
        };
        await TG.togliVecchiFissati({ token: '123:abc', chat: '5' }, 999, []);
        t('fissati: aspetta e toglie anche quelli sotto', via.join() === '4,3', via.join());
        window.fetch = prima;
      }
      // ---- bot non amministratore: invia, non fissa, dice fin dove vede
      const conLimiti = window.fetch, risposta = x => new Response(JSON.stringify(x), { headers: { 'content-type': 'application/json' } });
      fissato = null; localStorage.setItem('albero-telegram', JSON.stringify({ token: '123:abc', chat: '5', auto: true }));
      window.fetch = async (u, o) => {
        if (/pinChatMessage/.test(u)) return risposta({ ok: false, description: 'not enough rights to manage pinned messages' });
        if (/getChatMember/.test(u)) return risposta({ ok: true, result: { status: 'member' } });
        if (/getChat\?/.test(u)) return risposta({ ok: true, result: { type: 'supergroup' } });
        if (/getUpdates/.test(u)) return risposta({ ok: true, result: [] });
        return conLimiti(u, o);
      };
      await apriFile(new File([bytes(DATI)], 'locale.gramps')); await un(400);
      t('bot non amministratore senza file: chiede di inoltrare', /non vede nessun database/.test(($id('tgnota') || {}).textContent || ''), ($id('tgnota') || {}).textContent);
      api('nuova_persona', { dati: nuova('SenzaPin', 'F') }); await un(10000);
      t('senza diritti invia lo stesso e non dà errore', /non fissato/.test(TG.S.stato) && !TG.S.errore, TG.S.errore || TG.S.stato);
      await apriFile(new File([bytes(DATI)], 'locale.gramps')); await un(600);
      t('alla riapertura dice data e ora dell\'ultimo che vede, o lo carica', /L'ultimo database che vedo è del .+ alle \d\d:\d\d/.test(($id('tgnota') || {}).textContent || '') || /più recente/.test($id('dlg').textContent), ($id('tgnota') || {}).textContent);
      chiudiDlg(); TG.azzera(); t('cambiando file l\'avviso sparisce', !$id('tgnota'));
      // ---- Telegram non lascia scaricare i file: si sceglie a mano, oppure si passa dal ponte
      // ---- controllo dei permessi con un clic
      window.fetch = async (u, o) => (u === 'http://127.0.0.1:8793/ping' ? new Response('ponte') : /getMe/.test(u) ? risposta({ ok: true, result: { can_read_all_group_messages: true } }) : window.__lim(u, o));
      window.__lim = async (u, o) => (/getChatMember/.test(u) ? risposta({ ok: true, result: { status: 'member' } }) : /getChat\?/.test(u) ? risposta({ ok: true, result: { type: 'supergroup', title: 'Prova', permissions: { can_pin_messages: false } } }) : conLimiti(u, o));
      localStorage.setItem('albero-telegram', JSON.stringify({ token: '123:abc', chat: '5' })); TG.maschera(); $id('tgperm').click(); await un(400);
      const esito = $id('tgesito').textContent;
      t('permessi: ponte trovato e scritto nel campo', /Ponte raggiunto/.test(esito) && $id('tgponte').value === 'http://127.0.0.1:8793', esito);
      t('permessi: dice che il bot non può fissare e come fare', /non può fissare/.test(esito) && /legge i messaggi/.test(esito), esito);
      window.fetch = async (u, o) => { if (/\/ping/.test(u)) throw new TypeError('Failed to fetch'); return window.__lim(u, o); };
      $id('tgperm').click(); await un(400);
      t('permessi: ponte spento, lo dice', /Ponte non avviato/.test($id('tgesito').textContent), $id('tgesito').textContent); chiudiDlg();
      window.fetch = conLimiti;
      const indirizzi = [];
      window.fetch = async (u, o) => {
        if (/\/file\/bot/.test(u)) { indirizzi.push(u); if (u.startsWith('https://api.telegram.org')) throw new TypeError('Failed to fetch'); return new Response(spedito); }
        return conLimiti(u, o);
      };
      spedito = new File([bytes(DATI)], 'bloccato.gramps'); fissato = { date: 1795000000, document: { file_unique_id: 'b1', file_id: 'b1', file_name: 'bloccato.gramps', file_size: spedito.size } };
      localStorage.setItem('albero-telegram', JSON.stringify({ token: '123:abc', chat: '5' }));
      await TG.recupera({ token: '123:abc', chat: '5' }); await un(300);
      t('scaricamento impedito: dice quale file e lo fa scegliere', !!$id('tgfile') && /bloccato\.gramps/.test($id('dlg').textContent) && !/Failed to fetch/.test($id('dlg').textContent), $id('dlg').textContent.slice(0, 150));
      chiudiDlg();
      await TG.recupera({ token: '123:abc', chat: '5', ponte: 'http://127.0.0.1:8793' }); await un(300); chiudiDlg();
      t('col ponte scarica e apre', indirizzi.some(u => u.startsWith('http://127.0.0.1:8793/file/bot')) && G.S.nomeFile === 'bloccato.gramps', G.S.nomeFile);
      window.fetch = conLimiti;
      window.scaricaBlob = veroScarica;
      window.fetch = vero; window.confirm = veroConfirm; localStorage.removeItem('albero-telegram'); TG.azzera();
    }

    // ---- collegamenti al Portale Antenati
    {
      await Albero.carica(bytes(DATI).buffer, 'prova.gramps'); chiudiDlg();
      const id = api('nuova_persona', { dati: nuova('Cesare', 'M') }).id;
      api('salva_evento', { id, tipo: 'Birth', data: { anno: 1884 }, luogo: 'Brescia (BS), Italia' });
      const l = linkRicerca(id).filter(x => /antenati/.test(x.url)).map(x => x.url);
      t('Antenati precompilato: nome, località e registri dell\'anno', l.length === 3 && /search-nominative\/\?(cognome=[^&]*&)?nome=Cesare/.test(l[0]) && /localita=Brescia$/.test(l[1]) && /search-registry\/\?localita=Brescia&anno=1884$/.test(l[2]), l);
    }

    // ---- l'assistente puo' fare cio' che fa l'utente
    {
      await Albero.carica(bytes(DATI).buffer, 'prova.gramps'); chiudiDlg(); localStorage.removeItem('albero-telegram');
      const aperte = [], vo = window.open; window.open = u => { aperte.push(u); return {}; };
      const id = api('nuova_persona', { dati: nuova('Agente', 'M') }).id;
      api('modifica_persona', { id, cognome: 'Prova', titolo: 'dott.' });
      t('apre una ricerca', api('apri_ricerca', { id, portale: 'Ellis' }).aperta === 'Ellis Island' && /statueofliberty.*first_name=Agente&last_name=Prova/.test(aperte[0]), aperte);
      const cisei = linkRicerca(id).find(l => l.nome === 'CISEI');
      t('CISEI con modulo già compilato', cisei.campi.input_cognome === 'Prova' && /name="input_cognome" value="Prova"/.test(bloccoRicerca(DB.people[id])));
      window.open = () => null; t('se il browser blocca, lo dice', api('apri_ricerca', { id, portale: 'Google' }).aperta === false); window.open = vo;
      const c = api('aggiungi_parente', { id, legame: 'partner', nuova: nuova('Sposa', 'F') }).id, f = DB.people[id].fs[0];
      api('evento_famiglia', { famiglia_id: f, tipo: 'Marriage', data: { anno: 1900 }, luogo: 'Lodi' }); api('imposta_unione', { famiglia_id: f, unione: 'Married' });
      t('matrimonio e tipo di unione', api('famiglia', { famiglia_id: f }).unione === 'Married' && api('famiglia', { famiglia_id: f }).eventi.length === 1);
      api('elimina_evento', { famiglia_id: f, evento_id: api('famiglia', { famiglia_id: f }).eventi[0].evento_id });
      t('toglie un evento', !api('famiglia', { famiglia_id: f }).eventi.length);
      const fg = api('aggiungi_parente', { id, legame: 'figlio', nuova: nuova('Figlio', 'M') }).id;
      api('relazione_figlio', { famiglia_id: DB.people[fg].fc[0], figlio_id: fg, verso_padre: 'Adopted' });
      t('figlio adottivo', DB.families[DB.people[fg].fc[0]].figli[fg].frel === 'Adopted');
      api('aggiungi_nota', { id, testo: 'uno' }); api('modifica_nota', { id, nota_id: api('persona', { id }).note[0].nota_id, testo: 'due' });
      api('imposta_attributi', { id, attributi: [{ tipo: 'Soprannome', val: 'x' }] }); api('imposta_indirizzi_web', { id, indirizzi: [{ href: 'https://esempio.it' }] });
      const p = api('persona', { id }); t('note, attributi, indirizzi, titolo', p.note[0].testo === 'due' && p.attributi.length === 1 && p.indirizzi_web.length === 1 && p.titolo === 'dott.', p);
      t('XML leggibile e riscrivibile', (api('modifica_xml', { id, xml: api('leggi_xml', { id }).xml.replace('due', 'due') }), true));
      const l = api('luoghi', { testo: 'Lodi' })[0]; api('modifica_luogo', { id: l.id, lat: '45.3', lon: '9.5' }); t('modifica un luogo', DB.places[l.id].lat === 45.3);
      api('cambia_vista', { vista: 'antenati' }); api('opzioni_albero', { generazioni: 3, colora_rami: false }); t('cambia vista e opzioni', VIEW === 'antenati' && OPZ.generazioni === 3 && !OPZ.colori);
      api('opzioni_albero', { generazioni: 6, colora_rami: true }); api('deseleziona'); t('deseleziona', deselezionato()); api('mostra', { id });
      t('Telegram non collegato: lo dice', await api('telegram_invia').then(() => false, e => /non è collegato/.test(e.message)));
      t('azioni delicate chiedono conferma', ['apri_ricerca', 'scarica_file', 'telegram_recupera', 'unione_esegui'].every(n => Albero.elenco().find(x => x.nome === n).conferma) && ['elimina_evento', 'modifica_xml', 'sostituisci_persona'].every(n => Albero.elenco().find(x => x.nome === n).distruttivo));
      t('unione senza file: lo spiega', /Nessun file/.test(api('unione_stato').nota));
    }

    // ---- stampe d'arte: ogni tipo in ogni tema e' un SVG valido, senza buchi
    {
      await Albero.carica(bytes(DATI).buffer, 'prova.gramps'); chiudiDlg();
      const guaste = [];
      for (const tipo of Object.keys(STAMPE.TIPI)) for (const tema of Object.keys(STAMPE.TEMI)) {
        api('crea_stampa', { tipo, tema, dedica: 'a <b> & "c"' });
        const svg = STAMPE.disegna().svg;
        if (new DOMParser().parseFromString(svg, 'image/svg+xml').querySelector('parsererror') || /NaN|undefined|Infinity/.test(svg.replace(/base64,[^)]*/g, ''))) guaste.push(tipo + '/' + tema);
      }
      t('tutte le stampe sono valide', !guaste.length, guaste);
      api('crea_stampa', { tipo: 'attestato', tema: 'miniatura' });
      t('l\'attestato dice che è decorativo', /senza alcun valore legale/.test(STAMPE.disegna().svg));
      t('la scheda mostra l\'anteprima', VIEW === 'stampe' && !!document.querySelector('#stanteprima svg'));
      const png = await STAMPE.png(); t('esporta in PNG', png.blob.size > 20000 && /\.png$/.test(png.nome), png.blob.size);
      api('crea_stampa', { tipo: 'vita', tema: 'pergamena' }); t('corsivo incorporato nell\'immagine', /@font-face\{font-family:'Dancing Script'/.test(STAMPE.disegna().svg));
      api('crea_stampa', { tipo: 'ventaglio', tema: 'pergamena', generazioni: 2, carta: 'A3' }); const poche = STAMPE.leggibilita().mm;
      api('crea_stampa', { tipo: 'ventaglio', generazioni: 5, carta: 'A4' }); const molte = STAMPE.leggibilita();
      t('meno generazioni = testo più grande', poche > molte.mm * 1.3, [poche, molte.mm]);
      t('avvisa se si legge male', molte.mm >= 1.8 || /si legge male/.test(molte.html), molte);
      t('scaricare chiede conferma', Albero.elenco().find(x => x.nome === 'scarica_stampa').conferma);
      setView('nuclei');
    }

    // ---- pacchetto .gpkg: i media restano
    await Albero.carica(bytes(PACCHETTO).buffer, 'prova.gpkg');
    api('nuova_persona', { dati: nuova('NelPacchetto', 'M') });
    R.gpkg = await b64((await Albero.esporta()).blob);

    // ---- creazioni nuove, calendario con scelta di chi mostrare
    for (const tipo of ['legame', 'fiume', 'casa', 'calendario', 'carte', 'nomi', 'oca']) {
      api('crea_stampa', { tipo, tema: 'pergamena' }); const svg = STAMPE.disegna().svg;
      t('disegno ' + tipo, !new DOMParser().parseFromString(svg, 'image/svg+xml').querySelector('parsererror') && !/NaN|undefined|\[object/.test(svg), svg.match(/.{60}(NaN|undefined|\[object).{40}/));
    }
    const vociCal = () => (STAMPE.disegna().svg.match(/>[✶†] /g) || []).length;
    api('crea_stampa', { tipo: 'calendario', chi: 'tutti', date_defunti: 'entrambe' }); const tutti = vociCal();
    api('crea_stampa', { tipo: 'calendario', chi: 'tutti', date_defunti: 'nascita' }); const nascite = vociCal();
    api('crea_stampa', { tipo: 'calendario', chi: 'vivi' }); const vivi = STAMPE.disegna().svg;
    api('crea_stampa', { tipo: 'calendario', chi: 'morti', date_defunti: 'nascita' }); const morti = STAMPE.disegna().svg;
    t('calendario: senza date di morte ci sono meno voci', nascite < tutti && !/>† /.test(morti), nascite + ' ' + tutti);
    t('calendario: i soli vivi non hanno date di morte', !/>† /.test(vivi));
    STAMPE.imposta({ chi: 'tutti', date_defunti: 'entrambe' }); setView('stampe');
    t('calendario: le due scelte sono nella barra', !!$('#stchi') && !!$('#stmorte'));
    {
      // compleanno dei vivi + data di morte dei defunti, senza nozze
      const svg = opz => { api('crea_stampa', Object.assign({ tipo: 'calendario', anniversari: false }, opz)); return STAMPE.disegna().svg; };
      const voci = (s, segno) => (s.match(new RegExp('>' + segno + ' [^<]*', 'g')) || []).filter(v => !v.includes('    ')).sort().join();   // senza la legenda
      const soloVivi = svg({ chi: 'vivi' }), misto = svg({ chi: 'tutti', date_defunti: 'morte' }), soloDefunti = svg({ chi: 'morti', date_defunti: 'morte' });
      const n = (s, g) => voci(s, g).split(',').filter(Boolean).length, dette = [n(soloVivi, '✶'), n(misto, '✶'), n(soloDefunti, '†'), n(misto, '†'), n(soloDefunti, '✶'), n(misto, '⚭'), (misto.match(/>\+\d+</g) || []).join()];
      // i mesi affollati si troncano (+N): in quel caso basta che non compaia nulla di estraneo
      const dentro = (a, b) => voci(a[0], a[1]).split(',').every(v => !v || voci(b, a[1]).includes(v));
      t('calendario: compleanni solo dei vivi e date di morte dei defunti', dentro([misto, '✶'], soloVivi) && dentro([misto, '†'], soloDefunti) && n(misto, '†') > 0 && !n(soloDefunti, '✶') && !n(misto, '⚭'), dette.join(' '));
      STAMPE.imposta({ anniversari: true, date_defunti: 'entrambe', chi: 'tutti' });
    }
    {
      // ---- archivio di foto e documenti, e vista su misura
      const salvato = (await G.esporta()), primaXml = G.xml(), primaTar = G.S.tar, primaFmt = G.S.formato, primoNome = G.S.nomeFile;
      const tela = document.createElement('canvas'); tela.width = 40; tela.height = 50; tela.getContext('2d').fillRect(0, 0, 40, 50);
      const foto = new File([await new Promise(ok => tela.toBlob(ok, 'image/png'))], 'ritratto à.png', { type: 'image/png' });
      const atto = new File(['%PDF-1.4 prova'], 'registro di Ellis Island.pdf', { type: 'application/pdf' });
      const chi = Object.values(DB.people).find(p => p.ev.length && p.fc.length).id;
      select(chi); setView('nuclei'); centra(chi);
      localStorage.removeItem('albero-archivio'); ARCHIVIO.imposta(false);
      t('archivio: di partenza il caricamento è spento', !document.getElementById('archfile') && !!document.querySelector('[data-arch="attiva"]'));
      document.querySelector('[data-arch="attiva"]').click();
      t('archivio: prima di attivare avvisa che Telegram non basta', /NON va considerato recuperabile/.test(document.getElementById('dlg').textContent) && !document.getElementById('archfile'));
      document.getElementById('si').click();
      t('archivio: dopo la conferma si può caricare, con l\'avviso in vista', !!document.getElementById('archfile') && !!document.querySelector('.archavviso'));
      await ARCHIVIO.allega('person', chi, [atto, foto]);
      await ARCHIVIO.allega('event', DB.people[chi].ev[0].id, [atto]);
      await new Promise(ok => setTimeout(ok, 700));
      t('archivio: file collegati a persona ed evento, database diventato .gpkg', DB.people[chi].media.length === 2 && DB.people[chi].ev[0].media.length === 1 && G.S.formato === 'gpkg');
      t('archivio: la prima immagine è la foto profilo, in scheda e nell\'albero', !!ARCHIVIO.fotoProfilo(DB.people[chi]) && !!document.querySelector('#side img.profilo') && !!document.querySelector(`#alb [data-p="${chi}"] image`));
      t('archivio: la sezione nella scheda elenca tre file', document.querySelectorAll('#archivio .archl li').length === 3);
      const pacco = await G.esporta(), riletto = await G.leggi(await pacco.blob.arrayBuffer());
      const file = riletto.tar.filter(v => v.nome.startsWith('media/'));
      t('archivio: il pacchetto scaricato contiene i file', /\.gpkg$/.test(pacco.nome) && file.length === 3 && file.some(v => new TextDecoder().decode(v.corpo) === '%PDF-1.4 prova'));
      const mid = DB.people[chi].media[1].id;
      G.tx('x', () => G.op.profilo(chi, mid)); aggiorna();
      t('archivio: si può scegliere la foto profilo', DB.people[chi].media[0].id === mid);
      G.tx('x', () => G.op.stacca('person', chi, mid)); aggiorna();
      const dopo = await G.leggi(await (await G.esporta()).blob.arrayBuffer());
      t('archivio: un file tolto non resta nel pacchetto', DB.people[chi].media.length === 1 && dopo.tar.filter(v => v.nome.startsWith('media/')).length === 2);
      G.annulla(); aggiorna();
      const annullato = await G.leggi(await (await G.esporta()).blob.arrayBuffer());
      t('archivio: annullando il file ritorna', annullato.tar.filter(v => v.nome.startsWith('media/')).length === 3);
      {
        // unione: i file dell'altro database arrivano nel pacchetto
        const altro = await G.leggi(await (await G.esporta()).blob.arrayBuffer()), tenuto = G.xml(), tar = G.S.tar, fmt = G.S.formato;
        await G.apri(await salvato.blob.arrayBuffer(), primoNome);
        G.tx('x', () => UNIONE.fondi(G.S.doc, [{ nome: 'altro.gpkg', doc: altro.doc, formato: 'gpkg', tar: altro.tar }], { auto: true, scelte: {}, stessa: {} }));
        G.accogliFile(altro.tar); aggiorna();
        const unito = await G.leggi(await (await G.esporta()).blob.arrayBuffer());
        t('archivio: l\'unione porta anche foto e documenti', unito.tar.filter(v => v.nome.startsWith('media/')).length === 3 && DB.people[chi].media.length >= 2, DB.people[chi] && DB.people[chi].media.length);
        G.S.tar = tar; G.S.formato = fmt;
      }
      // vista su misura
      const persone = () => new Set([...document.querySelectorAll('#alb [data-p]')].map(x => x.dataset.p));
      const imposta = (k, v) => { const x = document.querySelector(`[data-ramo="${k}"]`); if (x.type === 'checkbox') x.checked = v; else x.value = v; x.dispatchEvent(new Event('change')); };
      setView('misura'); centra(chi);
      imposta('su', 1); imposta('giu', 0); imposta('fratelli', false); imposta('coniugi', false); imposta('linea', 'tutte');
      const genitori = persone(), attesi = [chi, ...parentsOf(chi)];
      t('su misura: un livello sopra mostra solo i genitori', genitori.size === attesi.length && attesi.every(x => genitori.has(x)), genitori.size + ' / ' + attesi.length);
      imposta('su', 40); const tutti = persone().size; imposta('linea', 'paterna'); const paterni = persone();
      const madre = DB.people[chi].fc.length && F(DB.people[chi].fc[0]).m;
      t('su misura: la sola linea paterna esclude la madre', paterni.size < tutti && !(madre && paterni.has(madre)), tutti + ' → ' + paterni.size);
      imposta('su', 0); imposta('giu', 0); imposta('linea', 'tutte');
      t('su misura: zero generazioni mostra la sola persona', persone().size === 1);
      imposta('su', 3); imposta('giu', 3); imposta('coniugi', true);
      ARCHIVIO.imposta(false);
      await G.apri(await salvato.blob.arrayBuffer(), primoNome); aggiorna(); setView('nuclei');
    }
    {
      // ---- schermo intero e date complete nelle stampe
      setView('nuclei'); document.querySelector('[data-pieno]').click();
      const r = document.querySelector('#main .stage').getBoundingClientRect();
      t('schermo intero: l\'albero occupa tutta la finestra', r.width >= innerWidth - 2 && r.height >= innerHeight - 2 && /Esci da schermo intero/.test(document.querySelector('[data-pieno]').textContent), r.width + 'x' + r.height);
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      t('schermo intero: Esc esce senza deselezionare', !document.getElementById('main').classList.contains('pieno') && !!document.querySelector('#alb .card-p.sel'));
      const chi = Object.values(DB.people).find(p => p.b && p.b.y && p.b.m && p.b.d && p.fc.length);
      for (const tipo of ['albero', 'ventaglio', 'casa']) {
        STAMPE.imposta({ tipo, id: chi.id });
        t('stampe (' + tipo + '): la data ha il giorno', new RegExp(chi.b.d + '/' + chi.b.m + '/' + chi.b.y).test(STAMPE.disegna().svg.replace(/>0/g, '>').replace(/\/0/g, '/')));
      }
      STAMPE.imposta({ tipo: 'calendario', id: chi.id });
    }
    {
      // ---- tasto «Salva» accanto a Telegram e invio ogni N modifiche
      const vero = window.fetch; let invii = 0;
      const ok = x => new Response(JSON.stringify({ ok: true, result: x }), { headers: { 'content-type': 'application/json' } });
      window.fetch = async (u, o) => {
        if (/sendDocument/.test(u)) { invii++; return ok({ message_id: invii, document: { file_unique_id: 's' + invii, file_id: 'f', file_name: 'a.gramps' } }); }
        if (/getUpdates/.test(u)) return ok([]);
        if (/getChatMember/.test(u)) return ok({ status: 'member' });
        if (/getChat\?/.test(u)) return ok({ type: 'supergroup' });
        return ok(true);
      };
      const attesa = () => new Promise(r => setTimeout(r, 9500));
      localStorage.setItem('albero-telegram', JSON.stringify({ token: '123:abc', chat: '5', auto: true, ogni: 3 }));
      TG.azzera(); G.S.modifiche = 0; TG.pulsante();
      const tasto = document.getElementById('tgsalvaora');
      t('Salva: il tasto sta accanto a Telegram quando il bot è collegato', !tasto.hidden && tasto.previousElementSibling.id === 'tg');
      api('nuova_persona', { dati: nuova('Uno', 'F') }); api('nuova_persona', { dati: nuova('Due', 'F') }); await attesa();
      t('ogni 3 modifiche: con 2 non invia e il tasto le conta', invii === 0 && /\(2\)/.test(tasto.textContent), invii + ' ' + tasto.textContent);
      api('nuova_persona', { dati: nuova('Tre', 'F') }); await attesa();
      t('ogni 3 modifiche: alla terza invia', invii === 1 && !/\(/.test(tasto.textContent), invii + ' ' + tasto.textContent);
      { const rt = riepilogoTesto(), testa = document.getElementById('riassunto').textContent;
        t('riassunto: persone, date, note, foto e data di modifica', /modificato il \d\d\/\d\d\/\d{4}/.test(rt) && /\d+ persone/.test(rt) && /\d+ date/.test(rt) && /\d+ note/.test(rt) && /\d+ foto e documenti/.test(rt), rt);
        t('riassunto sotto il titolo e il nome del file, aggiornato', testa.includes(Object.keys(DB.people).length + ' persone'), testa); }
      api('nuova_persona', { dati: nuova('Quattro', 'F') }); tasto.click(); await new Promise(r => setTimeout(r, 1500));
      t('Salva: invia subito', invii === 2, invii);
      t('Salva: compare l\'avviso di invio riuscito', /Inviato su Telegram/.test((document.querySelector('.avvisino') || {}).textContent || ''));
      await new Promise(r => setTimeout(r, 5200));
      t('Salva: l\'avviso sparisce dopo 5 secondi', !document.querySelector('.avvisino'));
      tasto.click(); await new Promise(r => setTimeout(r, 300));
      const ok3 = document.getElementById('rsi');
      t('Salva due volte lo stesso file: chiede conferma, OK spento col conto alla rovescia', !!ok3 && ok3.disabled && /3/.test(ok3.textContent) && invii === 2, invii);
      document.getElementById('rno').click(); await new Promise(r => setTimeout(r, 500));
      t('Salva: annullando non si invia nulla', invii === 2 && document.getElementById('dlg').hidden, invii);
      tasto.click(); await new Promise(r => setTimeout(r, 3400));
      const ok4 = document.getElementById('rsi');
      t('Salva: dopo 3 secondi OK si può premere', !!ok4 && !ok4.disabled);
      ok4.click(); await new Promise(r => setTimeout(r, 1500));
      t('Salva: confermando si reinvia', invii === 3, invii);
      {
        // il caso segnalato: modifico un legame e tolgo una persona dopo l'ultimo invio
        localStorage.setItem('albero-telegram', JSON.stringify(Object.assign(JSON.parse(localStorage.getItem('albero-telegram')), { auto: false })));
        const x = Object.keys(DB.people).find(p => parentsOf(p).length);
        api('nuova_persona', { dati: nuova('DaTogliere', 'M') });
        tasto.click(); await new Promise(r => setTimeout(r, 1500)); const prima = invii;
        G.tx('x', () => { G.op.sciogliGenitore(x, parentsOf(x)[0]); G.op.elimina(Object.keys(DB.people).find(p => DB.people[p].n === 'DaTogliere')); }); aggiorna();
        tasto.click(); await new Promise(r => setTimeout(r, 1500));
        t('dopo aver tolto un legame e una persona si invia senza dire che è identico', invii === prima + 1 && document.getElementById('dlg').hidden, invii - prima);
        localStorage.setItem('albero-telegram', JSON.stringify(Object.assign(JSON.parse(localStorage.getItem('albero-telegram')), { auto: true, ogni: 1 })));
        api('nuova_persona', { dati: nuova('AutoInvio', 'F') }); await attesa();
        t('invio automatico: compare l\'avviso', /automatico inviato/.test((document.querySelector('.avvisino') || {}).textContent || '') || invii === prima + 2, invii - prima);
        tasto.click(); await new Promise(r => setTimeout(r, 400));
        t('se l\'ha già inviata il backup automatico, lo dice con l\'orario', /backup automatico ha già inviato/.test(document.getElementById('dlg').textContent), document.getElementById('dlg').textContent.slice(0, 160));
        document.getElementById('rno').click(); await new Promise(r => setTimeout(r, 300));
      }
      localStorage.removeItem('albero-telegram'); TG.azzera(); TG.pulsante(); window.fetch = vero;
      t('Salva: senza bot collegato il tasto non c\'è', tasto.hidden);
    }
    {
      // ---- le notifiche «ha fissato» create dal bot vengono tolte, le altre no
      const vero = window.fetch, tolte = [];
      const ok = x => new Response(JSON.stringify({ ok: true, result: x }), { headers: { 'content-type': 'application/json' } });
      const serv = (id, da, file) => ({ message: { message_id: id, date: 1, chat: { id: 5 }, from: { id: da }, pinned_message: { message_id: 1, document: { file_unique_id: 'p' + id, file_id: 'f', file_name: file } } } });
      window.fetch = async (u, o) => {
        if (/getUpdates/.test(u)) return ok([serv(11, 123, 'a.gramps'), serv(12, 999, 'a.gramps'), serv(13, 123, 'foto.jpg'), { message: { message_id: 14, date: 1, chat: { id: 5 }, from: { id: 123 }, text: 'x' } }]);
        if (/deleteMessage/.test(u)) { tolte.push(+o.body.get('message_id')); return ok(true); }
        if (/getChat\?/.test(u)) return ok({ type: 'supergroup' });
        return ok(true);
      };
      localStorage.setItem('albero-telegram', JSON.stringify({ token: '123:abc', chat: '5', auto: true }));
      TG.aperto(); await TG.controlla({ token: '123:abc', chat: '5' }); await new Promise(r => setTimeout(r, 800));
      t('si cancella solo la notifica di fissaggio del bot su un file di albero', tolte.length === 1 && tolte[0] === 11, tolte);
      localStorage.removeItem('albero-telegram'); TG.azzera(); TG.pulsante(); window.fetch = vero;
    }
    {
      // ---- menu del tasto destro, più partner, più di due genitori, coppie dello stesso sesso
      const tenuto = G.xml(), crea = (n, g) => api('crea_persona', { dati: nuova(n, g) });
      const id = r => r.result && r.result.id || r.id;
      setView('nuclei');
      menuPersona(ME, 100, 100);
      const primo = document.querySelector('#ctx button');
      t('tasto destro: in testa e in evidenza «tutti i parenti»', /Tutti i parenti/.test(primo.textContent) && primo.classList.contains('principale'));
      primo.click();
      t('si apre la scheda dei parenti, con l\'altro genitore e il partner', !!document.getElementById('altrog') && !!document.querySelector('#dlg [data-k="partner"]')); chiudiDlg();
      let figlio, mamma;
      G.tx('x', () => { figlio = G.op.creaPersona({ n: 'Figlio', g: 'U' }); mamma = G.op.creaPersona({ n: 'MammaUno', g: 'F' }); }); aggiorna();
      api('aggiungi_parente', { id: figlio, legame: 'madre', altro_id: mamma });
      api('aggiungi_genitore', { id: figlio, nuova: nuova('MammaDue', 'F'), tipo_genitore: 'Adopted', con: mamma });
      t('due madri: entrambe genitori', parentsOf(figlio).length === 2 && parentsOf(figlio).every(x => DB.people[x].g === 'F'), parentsOf(figlio).length);
      api('aggiungi_genitore', { id: figlio, nuova: nuova('NuovoCompagno', 'M'), tipo_genitore: 'Stepchild', con: mamma });
      api('aggiungi_genitore', { id: figlio, nuova: nuova('Affidatario', 'M'), tipo_genitore: 'Foster' });
      t('più di due genitori, senza perdere i primi', parentsOf(figlio).length === 4 && parentsOf(figlio).includes(mamma), parentsOf(figlio).length);
      select(figlio); dlgAggiungi(figlio);
      t('la scheda elenca anche i genitori oltre il secondo', /Altri genitori/.test(document.getElementById('dlg').textContent)); chiudiDlg();
      for (const n of ['PartnerA', 'PartnerB']) api('aggiungi_parente', { id: mamma, legame: 'partner', nuova: nuova(n, 'F') });
      t('più partner, anche dello stesso sesso', spousesOf(mamma).filter(x => /^Partner/.test(DB.people[x].n)).length === 2, spousesOf(mamma).length);
      const riletto = await G.leggi(await (await G.esporta()).blob.arrayBuffer());
      t('il file con quattro genitori si rilegge', riletto.doc.getElementsByTagName('childof').length >= 2);
      await G.apri(new TextEncoder().encode(tenuto).buffer, G.S.nomeFile); aggiorna();
    }
    {
      // ---- ogni campo è un passo di annulla, suggerimenti, vista ricordata, consenso
      const tenuto = G.xml();
      const prima = localStorage.getItem('albero-vista'); localStorage.removeItem('albero-vista');
      t('di partenza: albero completo, primo in elenco', vistaRicordata() === 'tutto' && document.querySelector('#tabs button').dataset.v === 'tutto');
      document.querySelector('[data-v="fan"]').click();
      t('la vista scelta si ricorda', vistaRicordata() === 'fan');
      prima ? localStorage.setItem('albero-vista', prima) : localStorage.removeItem('albero-vista');
      const passa = e => { e.dispatchEvent(new PointerEvent('pointerover', { bubbles: true })); return e.title; };
      const senza = [...document.querySelectorAll('#tabs button, header.top button')].filter(b => !b.hidden && !passa(b));
      t('ogni vista e comando in alto ha la spiegazione', !senza.length, senza.map(b => b.id || b.textContent).join());
      t('le frecce stanno accanto alla stellina', document.getElementById('undo').parentElement === document.getElementById('principale').parentElement && !!document.querySelector('#undo svg'));
      const n0 = G.S.undo.length, chi = () => DB.people[ME];
      dlgPersona(ME, 'base');
      const scrivi = (id, v) => { const c = document.getElementById(id); c.value = v; c.dispatchEvent(new Event('change', { bubbles: true })); };
      const nome0 = chi().n, cogn0 = chi().s;
      scrivi('n', 'Primo'); scrivi('s', 'Secondo'); scrivi('ti', 'Dott.');
      t('ogni campo cambiato si salva subito, un passo ciascuno', chi().n === 'Primo' && chi().s === 'Secondo' && G.S.undo.length === n0 + 3, G.S.undo.length - n0);
      chiudiDlg();
      document.getElementById('undo').click(); document.getElementById('undo').click(); document.getElementById('undo').click();
      t('le frecce tornano indietro un campo alla volta', chi().n === nome0 && chi().s === cogn0);
      document.getElementById('redo').click();
      t('e rifanno', chi().n === 'Primo' && chi().s === cogn0);
      for (let i = 0; i < 35; i++) api('aggiungi_nota', { id: ME, testo: 'passo ' + i });
      for (let i = 0; i < 30; i++) document.getElementById('undo').click();
      t('almeno 30 passi indietro', chi().note.filter(n => /^passo/.test(n.testo)).length === 5);
      await G.apri(new TextEncoder().encode(tenuto).buffer, G.S.nomeFile); aggiorna();
    }
    {
      // ---- date di inizio e fine, scioglimento dei legami
      const tenuto = G.xml();
      let a1, a2, f1, f2;
      G.tx('x', () => { a1 = G.op.creaPersona({ n: 'Uno', g: 'F' }); a2 = G.op.creaPersona({ n: 'Due', g: 'M' }); f1 = G.op.creaPersona({ n: 'FiglioUno', g: 'U' }); f2 = G.op.creaPersona({ n: 'FiglioDue', g: 'U' }); }); aggiorna();
      api('aggiungi_parente', { id: a1, legame: 'partner', altro_id: a2 });
      for (const c of [f1, f2]) { api('aggiungi_genitore', { id: c, altro_id: a1, tipo_genitore: 'Birth' }); api('aggiungi_genitore', { id: c, altro_id: a2, tipo_genitore: 'Adopted', con: a1 }); }
      const fam = () => DB.people[a1].fs.find(x => DB.families[x].f === a2 || DB.families[x].m === a2);
      select(a1); dlgAggiungi(a1);
      const bottoni = () => [...document.querySelectorAll('#dlg [data-sciogli]')];
      t('nella scheda dei parenti si datano e sciolgono i legami', bottoni().length >= 3, bottoni().length);
      const scrivi = (id, v) => { const c = document.getElementById(id); c.value = v; c.dispatchEvent(new Event('change', { bubbles: true })); };
      bottoni().find(b => b.dataset.sciogli.startsWith('partner')).click();
      scrivi('iy', '1990'); document.getElementById('finita').click(); scrivi('fy', '2001'); document.getElementById('ok').click();
      const evd = () => DB.families[fam()].evd;
      t('relazione con data di inizio e di fine', evd().length === 2 && evd().some(e => e.y === 1990) && evd().some(e => e.y === 2001), evd().map(e => e.tipo + e.y).join());
      chiudiDlg(); dlgSciogli(f1, 'genitore', a2);
      scrivi('py', '1995'); scrivi('py2', '2005'); document.getElementById('ok').click();
      t('legame adottivo datato da … a', DB.people[f1].ev.some(e => e.tipo === 'Parental Link'));
      chiudiDlg(); dlgSciogli(f1, 'genitore', a2);
      document.getElementById('taglia').click(); [...document.querySelectorAll('#dlg .btn')].find(b => b.textContent === 'Cancella il legame').click();
      t('genitore tolto a un figlio solo: fratello e coppia restano', !parentsOf(f1).includes(a2) && parentsOf(f1).includes(a1) && parentsOf(f2).includes(a2) && spousesOf(a1).includes(a2), parentsOf(f1).length + ' ' + parentsOf(f2).length);
      chiudiDlg(); api('aggiungi_parente', { id: a1, legame: 'partner', nuova: nuova('Tre', 'F') });
      const tre = spousesOf(a1).find(x => DB.people[x].n === 'Tre'), ft = DB.people[a1].fs.find(x => [DB.families[x].f, DB.families[x].m].includes(tre));
      dlgSciogli(a1, 'partner', tre, ft);
      document.getElementById('taglia').click(); [...document.querySelectorAll('#dlg .btn')].find(b => b.textContent === 'Cancella il legame').click();
      t('legame sbagliato cancellato, le persone restano', !spousesOf(a1).includes(tre) && !!DB.people[tre]);
      const riletto = await G.leggi(await (await G.esporta()).blob.arrayBuffer());
      t('date e legami si rileggono dal file', /Relationship End|Divorce/.test(new XMLSerializer().serializeToString(riletto.doc)));
      chiudiDlg(); await G.apri(new TextEncoder().encode(tenuto).buffer, G.S.nomeFile); aggiorna();
    }
    {
      // ---- la famiglia nel tempo
      const tenuto = G.xml();
      let mamma, figlia, matrigna, fam;
      G.tx('x', () => { mamma = G.op.creaPersona({ n: 'Ada', g: 'F' }); figlia = G.op.creaPersona({ n: 'Bea', g: 'F' }); matrigna = G.op.creaPersona({ n: 'Cloe', g: 'F' }); }); aggiorna();
      G.tx('n', () => { for (const [i, y] of [[mamma, 1960], [figlia, 1985], [matrigna, 1965]]) G.op.evento('person', i, { tipo: 'Birth', data: { mod: 'esatta', qual: '', y } }); G.op.evento('person', mamma, { tipo: 'Death', data: { mod: 'esatta', qual: '', y: 2010 } }); }); aggiorna();
      api('aggiungi_genitore', { id: figlia, altro_id: mamma, tipo_genitore: 'Birth' });
      api('aggiungi_genitore', { id: figlia, altro_id: matrigna, tipo_genitore: 'Stepchild', dal_anno: 1995 });
      select(figlia); setView('tempo');
      const d = TEMPO.dati(), lg = (a, b) => d.legami.find(x => x.a === a && x.b === b);
      t('nel tempo: il legame di nascita compare con la figlia', lg(mamma, figlia) && Math.floor(lg(mamma, figlia).da) === 1985);
      t('il legame da matrigna nasce dopo, nell\'anno indicato', lg(matrigna, figlia) && Math.floor(lg(matrigna, figlia).da) === 1995, lg(matrigna, figlia) && lg(matrigna, figlia).da);
      t('nessun legame prima delle persone', d.legami.every(x => x.da >= d.nodi.get(x.a).nato && x.da >= d.nodi.get(x.b).nato));
      t('chi muore ha la data di spegnimento', Math.floor(d.nodi.get(mamma).morto) === 2010);
      const barra = document.getElementById('tbarra'); barra.value = 1990; barra.dispatchEvent(new Event('input'));
      t('la barra sposta nel tempo', Math.floor(TEMPO.stato().T) === 1990 && +document.getElementById('tanno').value === 1990);
      const an = document.getElementById('tanno'); an.value = 2012; an.dispatchEvent(new Event('change'));
      t('si sceglie un anno', Math.floor(TEMPO.stato().T) === 2012);
      const px = () => document.getElementById('tcanvas').toDataURL().length;
      t('il fotogramma è disegnato', px() > 20000, px());
      document.getElementById('tplay').click(); await new Promise(r => setTimeout(r, 500)); const andato = TEMPO.stato().T; document.getElementById('tplay').click();
      t('play e pausa', andato > 2012 && !TEMPO.stato().gira, andato);
      const video = await Promise.race([TEMPO.esporta({ scarica: false, velocita: 60 }), new Promise(r => setTimeout(() => r('lento'), 20000))]);
      t('il video si esporta', video && video !== 'lento' && video.size > 5000, video && (video.size + ' ' + video.type));
      setView('nuclei');
      await G.apri(new TextEncoder().encode(tenuto).buffer, G.S.nomeFile); aggiorna();
    }
    {
      // ---- nomi lunghi e markdown dell'assistente
      const tenuto = G.xml();
      G.tx('x', () => G.op.anagrafica(ME, { g: 'M', n: 'Sebastiano Francesco Salvatore', s: 'Lunghissimocognomecompostosenzaspazi Secondo', titolo: '', suffisso: '', chiamato: '', nick: '' })); aggiorna();
      select(ME); setView('nuclei'); await new Promise(r => setTimeout(r, 200));
      const g = document.querySelector(`.card-p[data-p="${ME}"]`), box = g.querySelector('rect.bg').getBBox(), testi = [...g.querySelectorAll('text.nm')];
      t('i nomi lunghi vanno a capo', testi.length >= 3 && testi.map(x => x.textContent).join(' ').includes('Salvatore'), testi.length);
      t('e stanno dentro la casella, che si allunga', testi.every(x => { const b = x.getBBox(); return b.x + b.width <= box.width + 1 && b.y + b.height <= box.height - 10; }), box.height);
      await G.apri(new TextEncoder().encode(tenuto).buffer, G.S.nomeFile); aggiorna();
      const d = markdown(document.createElement('div'), '## Titolo\n\n**grasso** e *corsivo*, `codice`, [sito](https://esempio.invalid/a) e https://esempio.invalid/b.\n\n| A | B |\n|---|--:|\n| 1 | **2** |\n\n- uno\n- due\n  - sotto\n\n1. primo\n\n<img src=x onerror=alert(1)> [no](javascript:alert(1)) ![f](https://esempio.invalid/f.png)');
      const q = s => d.querySelectorAll(s).length;
      t('markdown: titoli, grassetto, corsivo, codice, liste e tabelle', q('h4') === 1 && q('strong') === 2 && q('em') === 1 && q('code') === 1 && q('table td') === 2 && q('ul li') === 3 && q('ol li') === 1, d.innerHTML.slice(0, 300));
      t('markdown: collegamenti sicuri', q('a') === 3 && [...d.querySelectorAll('a')].every(a => a.protocol === 'https:' && a.rel.includes('noopener')));
      t('markdown: nessun HTML o immagine dal modello', !q('img') && !q('[onerror]') && d.textContent.includes('<img'));
    }
    {
      // ---- linea genetica
      const tenuto = G.xml(), id = {};
      G.tx('x', () => { for (const k of ['nonno', 'nonna', 'padre', 'zio', 'madre', 'io', 'sorella', 'mezzo', 'altra', 'cugino', 'figlio', 'nipote', 'patrigno']) id[k] = G.op.creaPersona({ n: k, g: 'U' }); }); aggiorna();
      const gen = (c, g, tipo, con) => api('aggiungi_genitore', { id: id[c], altro_id: id[g], tipo_genitore: tipo || 'Birth', con: con && id[con] });
      gen('padre', 'nonno'); gen('padre', 'nonna', 'Birth', 'nonno'); gen('zio', 'nonno'); gen('zio', 'nonna', 'Birth', 'nonno');
      gen('io', 'padre'); gen('io', 'madre', 'Birth', 'padre'); gen('sorella', 'padre'); gen('sorella', 'madre', 'Birth', 'padre');
      gen('mezzo', 'padre'); gen('mezzo', 'altra', 'Birth', 'padre'); gen('cugino', 'zio'); gen('figlio', 'io'); gen('nipote', 'figlio'); gen('io', 'patrigno', 'Stepchild', 'madre');
      const q = GEN.calcola(id.io).quota, vale = (k, v) => Math.abs((q.get(id[k]) || 0) - v) < 1e-9;
      t('DNA: genitori 50%, nonni 25%, fratelli 50%, mezzi 25%', vale('padre', .5) && vale('nonno', .25) && vale('sorella', .5) && vale('mezzo', .25), [...q].length);
      t('DNA: zii 25%, cugini 12,5%, figli 50%, nipoti 25%', vale('zio', .25) && vale('cugino', .125) && vale('figlio', .5) && vale('nipote', .25));
      t('DNA: nessuna quota a patrigno e nuovi partner', !q.has(id.patrigno) && !q.has(id.altra));
      CENTRO = id.io; select(id.io); setView('tutto');
      const c = () => document.getElementById('gon'), box = k => document.querySelector(`.card-p[data-p="${id[k]}"]`);
      t('linea genetica: nel pannello, spenta di partenza', c() && !c().checked && !document.getElementById('gpc'));
      c().click();
      t('accesa: consanguinei in risalto, gli altri sbiaditi', box('cugino').classList.contains('dna') && box('patrigno').classList.contains('fuoridna') && !document.querySelector('.card-p .quota'));
      document.getElementById('gpc').click();
      t('percentuali sulle caselle solo se richieste', box('cugino').querySelector('.quota').textContent.includes('12') && !box('altra').querySelector('.quota'), box('cugino').querySelector('.quota').textContent);
      c().click(); t('spegnendo torna tutto com\'era', !document.querySelector('.card-p.dna, .card-p.fuoridna'));
      GEN.spegni(); await G.apri(new TextEncoder().encode(tenuto).buffer, G.S.nomeFile); aggiorna();
    }
    {
      // ---- salva immagine e spazi richiudibili
      INTERFACCIA.ripristina(); setView('misura'); await new Promise(r => setTimeout(r, 200));
      const vero = HTMLAnchorElement.prototype.click, presi = [];
      HTMLAnchorElement.prototype.click = function () { presi.push(this.download); };
      const falso = document.createElement('style'); document.head.appendChild(falso);
      const fogli = [...document.styleSheets], rotto = { get cssRules() { throw new Error('SecurityError'); } };
      Object.defineProperty(document, 'styleSheets', { configurable: true, get: () => [...fogli, rotto] });
      document.querySelector('[data-act="svg"]').click(); await new Promise(r => setTimeout(r, 900));
      delete document.styleSheets; falso.remove(); HTMLAnchorElement.prototype.click = vero;
      t('salva immagine: PNG, anche con un foglio di stile illeggibile', presi.length === 1 && /\.png$/.test(presi[0]), presi.join());
      const vis = s => { const e = document.querySelector(s); return !!e && !!e.offsetParent; };
      document.getElementById('piegaopz').click();
      t('le righe delle opzioni si richiudono', !vis('.panelhead .opz') && vis('#piegaopz'));
      document.getElementById('piegaopz').click(); t('e si riaprono', vis('.panelhead .opz'));
      select(ME); const chi = FOCUS; document.getElementById('piegalato').click();
      t('la scheda laterale si richiude e la persona resta selezionata', !vis('#person') && FOCUS === chi && vis('#piegalato'), innerWidth);
      document.getElementById('piegalato').click(); t('e si riapre', vis('#person'));
      t('la testata della scheda scorre col resto', getComputedStyle(document.querySelector('.person .fissa')).position === 'static');
      document.getElementById('piegaviste').click();
      t('elenco delle viste richiuso: resta solo quella attuale', [...document.querySelectorAll('#tabs button[data-v]')].filter(b => b.offsetParent).length === 1);
      document.getElementById('piegaviste').click();
      t('di partenza le viste sono schede', !vis('#vistesel'));
      document.getElementById('impostazioni').click();
      const m = document.getElementById('imenu'); m.value = '1'; m.dispatchEvent(new Event('change'));
      t('dalle impostazioni diventano un menu a tendina', vis('#vistesel') && ![...document.querySelectorAll('#tabs button[data-v]')].some(b => b.offsetParent));
      chiudiDlg(); const v = document.getElementById('vistesel'); v.value = 'fan'; v.dispatchEvent(new Event('change'));
      t('il menu cambia vista', VIEW === 'fan');
      INTERFACCIA.ripristina(); ricordaVista('tutto'); setView('nuclei');
    }
    {
      // ---- tipo di evento: tendina raggruppata, vuota di partenza, solo nella lingua scelta
      const tenuto = G.xml();
      dlgEvento('person', ME, null, chiudiDlg);
      const et = document.getElementById('et'), opz = () => [...et.options];
      t('evento: nessun tipo precompilato', et.tagName === 'SELECT' && et.value === '');
      t('evento: voci raggruppate, senza il nome inglese', et.querySelectorAll('optgroup').length >= 4 && opz().some(o => o.value === 'Residence' && o.textContent === 'Residenza') && !opz().some(o => o.textContent === 'Residence'));
      const n0 = DB.people[ME].ev.length; document.getElementById('ok').click();
      t('evento: senza tipo non si salva', DB.people[ME].ev.length === n0 && !document.getElementById('derr').hidden);
      et.value = '*'; et.dispatchEvent(new Event('change'));
      document.getElementById('eta').value = 'Pellegrinaggio'; document.getElementById('ok').click();
      t('evento: si può scrivere un tipo nuovo', DB.people[ME].ev.some(e => e.tipo === 'Pellegrinaggio'));
      dlgEvento('person', ME, null, chiudiDlg);
      t('e poi compare nella tendina', [...document.getElementById('et').options].some(o => o.value === 'Pellegrinaggio'));
      chiudiDlg(); await G.apri(new TextEncoder().encode(tenuto).buffer, G.S.nomeFile); aggiorna();
    }
    {
      // ---- filmato: camera, verso, partenza, ordine, schermo intero
      const tenuto = G.xml(); setView('tempo');
      const d = TEMPO.dati(), ev = d.eventi.filter(e => e.c !== '✂');
      const anni = {}; d.eventi.forEach(e => (anni[Math.floor(e.t)] = anni[Math.floor(e.t)] || []).push(e.t));
      t('avvenimenti dello stesso anno in ordine, senza sovrapporsi', Object.values(anni).some(l => l.length > 1) && Object.values(anni).every(l => new Set(l.map(x => x.toFixed(4))).size >= l.length - 1));
      const S = TEMPO.sicura;
      for (const cam of TEMPO.camere) {
        TEMPO.scegli({ camera: cam, segui: 'vivi', partenza: '' });
        const fra = (x, sec) => { const u = TEMPO.orologio(x) + sec; let a = x, b = x + 60; for (let k = 0; k < 40; k++) { const m = (a + b) / 2; TEMPO.orologio(m) < u ? a = m : b = m; } return a; };
        const fuori = ev.filter(e => e.chi.some(id => { const r = TEMPO.riquadroDi(id, e.genitori ? fra(e.t, 3.15) : e.t + 1e-6); return r.x0 < S.x0 - 30 || r.x1 > S.x1 + 30 || r.y0 < S.y0 - 30 || r.y1 > S.y1 + 30; }));
        t('camera «' + cam + '»: gli avvenimenti restano nel riquadro libero', fuori.length <= ev.length * 0.03, fuori.length + '/' + ev.length);
      }
      // la camera deve muoversi davvero: con ogni movimento lo zoom cambia sullo stesso avvenimento
      for (const cam of TEMPO.camere) {
        TEMPO.scegli({ camera: cam });
        const x = d.istanti[Math.floor(d.istanti.length / 2)], chi = TEMPO.primoPiano(x + 1e-6)[0], u = TEMPO.orologio(x);
        const giri = cam === 'regia' ? 0.25 : 0, ist = [0.02, 0.35, 0.7, 1.4 + giri].map(dopo => { let a = x, b = x + 40; for (let k = 0; k < 40; k++) { const m = (a + b) / 2; TEMPO.orologio(m) < u + dopo ? a = m : b = m; } return TEMPO.riquadroDi(chi, a); });
        const s = ist.map(r => r.s), xs = ist.map(r => (r.x0 + r.x1) / 2);
        t('camera «' + cam + '»: si muove davvero', Math.max(...s) / Math.min(...s) > 1.05 || Math.max(...xs) - Math.min(...xs) > 40, s.map(v => v.toFixed(2)) + ' ' + xs.map(Math.round));
      }
      {
        const n = d.eventi.find(e => e.genitori && e.genitori.length === 2);
        const fra = sec => { const u = TEMPO.orologio(n.t) + sec; let a = n.t, b = n.t + 60; for (let k = 0; k < 40; k++) { const m = (a + b) / 2; TEMPO.orologio(m) < u ? a = m : b = m; } return a; };
        const dentro = (id, sec) => { const r = TEMPO.riquadroDi(id, fra(sec)); return r.x0 >= 0 && r.x1 <= 1600 && r.y0 >= 100 && r.y1 <= 800; };
        const y = sec => (TEMPO.riquadroDi(n.nasce, fra(sec)).y0 + TEMPO.riquadroDi(n.nasce, fra(sec)).y1) / 2;
        t('nascita: la camera parte dai genitori, scende e mostra tutti e tre', n.genitori.every(g => dentro(g, 0.1)) && y(0.1) - y(1.9) > 40 && [n.nasce, ...n.genitori].every(i => dentro(i, 3.15)), Math.round(y(0.1)) + ' ' + Math.round(y(1.9)));
        t('didascalie: la nascita dice di chi è figlio', /^Nasce \{0\}, (figlio di|figlia di|da) \{1\} e \{2\}$/.test(n.k) && n.v.length === 3 && n.v.every(Boolean), n.k + ' ' + n.v);
      }
      TEMPO.scegli({ camera: 'primi' });
      {
        const ist = d.istanti, distanze = ist.slice(1).map((x, i) => TEMPO.orologio(x) - TEMPO.orologio(ist[i]));
        t('un avvenimento per volta: ciascuno ha almeno un momento tutto suo', Math.min(...distanze) >= 1.49, Math.min(...distanze));
        const sbagliati = ist.filter(x => { const chi = TEMPO.primoPiano(x + 1e-6), suoi = d.eventi.filter(e => e.t === x).flatMap(e => e.chi); return !chi || chi.length !== new Set(suoi).size || !suoi.every(i => chi.includes(i)); });
        t('in primo piano c\'è solo quello che sta succedendo', !sbagliati.length, sbagliati.length);
      }
      const uno = ev.find(e => e.c === '✶' && e.t > d.da + 20 && e.t < d.a - 25);
      t('lo zoom si avvicina agli avvenimenti', (() => { const vicino = TEMPO.riquadroDi(uno.chi[0], uno.t).s; TEMPO.scegli({ segui: 'tutti' }); const lontano = TEMPO.riquadroDi(uno.chi[0], uno.t).s; TEMPO.scegli({ segui: 'vivi' }); return vicino > lontano * 1.3; })());
      const $v = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('change')); };
      $v('tpart', ME); $v('tverso', 'ia');
      const p = TEMPO.percorso(), nato = p[0].da;              // un momento dopo la nascita: la si vede comparire
      t('da una persona: prima indietro poi avanti', p.length === 2 && p[0].da === nato && p[0].a < nato && p[1].da === nato && p[1].a > nato && nato >= TEMPO.dati().nodi.get(ME).nato && Math.abs(TEMPO.stato().T - nato) < 0.01);
      document.getElementById('tplay').click(); await new Promise(r => setTimeout(r, 500)); document.getElementById('tplay').click();
      t('il primo tratto va indietro', TEMPO.stato().T < nato, TEMPO.stato().T - nato);
      TEMPO.vai(2000); document.getElementById('tinv').click(); await new Promise(r => setTimeout(r, 500)); const q = TEMPO.stato(); document.getElementById('tinv').click();
      t('tasto indietro: il tempo torna indietro', q.inverso && q.T < 2000, q.T);
      document.getElementById('tintero').click();
      const c = document.querySelector('.card.tempo'), r = c.getBoundingClientRect();
      t('filmato a schermo intero', c.classList.contains('intero') && r.width >= innerWidth - 2 && r.height >= innerHeight - 2);
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      t('Esc esce dallo schermo intero', !c.classList.contains('intero'));
      TEMPO.scegli({ partenza: '', verso: 'avanti' }); setView('nuclei');
      await G.apri(new TextEncoder().encode(tenuto).buffer, G.S.nomeFile); aggiorna();
    }
    {
      // ---- la separazione, oltre al divorzio
      const tenuto = G.xml();
      let fid, a, b;
      G.tx('x', () => { a = G.op.creaPersona({ n: 'SepUno', g: 'M' }); b = G.op.creaPersona({ n: 'SepDue', g: 'F' }); }); aggiorna();
      api('aggiungi_parente', { id: a, legame: 'partner', altro_id: b });
      fid = Object.values(DB.families).find(f => [f.f, f.m].includes(a) && [f.f, f.m].includes(b)).id;
      api('evento_famiglia', { famiglia_id: fid, tipo: 'Marriage', data: { anno: 1990 } });
      dlgSciogli(a, 'partner', b, fid);
      t('sciogli: tra le possibilità c\'è anche la separazione', [...document.querySelectorAll('#dlg option')].some(o => o.value === 'Separation')); chiudiDlg();
      api('evento_famiglia', { famiglia_id: fid, tipo: 'Separation', data: { anno: 2001 } });
      setView('tempo');
      t('filmato: la separazione chiude la coppia', TEMPO.dati().eventi.some(e => e.c === '✂' && e.k === 'Si separano {0}' && Math.floor(e.t) === 2001));
      setView('nuclei'); await G.apri(new TextEncoder().encode(tenuto).buffer, G.S.nomeFile); aggiorna();
    }
    // ---- lingue
    const segni = s => JSON.stringify([(s.match(/\{\d\}/g) || []).sort(), (s.match(/<\/?(?:b|i|em|strong|a|br)\b/g) || []).sort()]);
    const codici = ['en', 'zh', 'hi', 'es', 'ar', 'fr', 'bn', 'de', 'ja'];
    t('nove lingue oltre all\'italiano', codici.every(c => I18N.elenco()[c]), Object.keys(I18N.elenco()));
    for (const c of codici) {
      const l = LINGUE[c], rotte = Object.entries(l.testi).filter(([k, v]) => !v || segni(k) !== segni(v)).map(([k]) => k);
      t('lingua ' + c + ' coerente', !rotte.length && l._mesi.length === 12 && Object.keys(l.testi).length >= 750, rotte.slice(0, 3).join(' | '));
    }
    t('le lingue hanno le stesse frasi', codici.every(c => Object.keys(LINGUE[c].testi).sort().join() === Object.keys(LINGUE.en.testi).sort().join()),
      codici.map(c => c + ':' + Object.keys(LINGUE[c].testi).length).join(' '));
    t('con il browser in italiano parte in italiano', I18N.codice === 'it');
    I18N.imposta('en'); setView('stampe'); await new Promise(r => setTimeout(r, 150));
    t('inglese sullo schermo e nel disegno', document.documentElement.lang === 'en' && /Art prints/.test($('#main').textContent) && /Birthday calendar/.test(STAMPE.disegna().svg));
    t('la scelta resta salvata nel browser', localStorage.getItem('albero-lingua') === 'en' && I18N.rileva() === 'en');
    I18N.imposta('ar'); t('arabo da destra a sinistra', document.documentElement.dir === 'rtl');
    window.__rubato = 0;
    I18N.aggiungi({ _codice: 'pt', _nome: 'Português', testi: { "Stampe d'arte": '<img src=x onerror="window.__rubato=1">Arte' } });
    I18N.imposta('pt'); setView('stampe'); await new Promise(r => setTimeout(r, 150));
    t('lingua aggiunta: testo, mai codice', !window.__rubato && !$('#main img') && /onerror/.test($('#main').textContent));
    t('lingua aggiunta conservata nel browser', !!JSON.parse(localStorage.getItem('albero-lingue-extra')).pt && !!I18N.elenco().pt);
    let no = false; try { I18N.aggiungi({ testi: {} }); } catch (e) { no = true; } t('file di lingua sbagliato rifiutato', no);
    // avviso di recupero di emergenza e di chiusura: tradotti anche loro
    await Albero.carica(bytes(DATI).buffer, 'prova.gramps'); chiudiDlg(); api('nuova_persona', { dati: nuova('Bozza', 'F') }); await new Promise(r => setTimeout(r, 1500));
    I18N.imposta('en'); await schermataIniziale(); await new Promise(r => setTimeout(r, 200));
    const rip = $('#riprendi').textContent;
    t('recupero di emergenza tradotto', !$('#riprendi').hidden && /Emergency/.test(rip) && !/Emergenza|modifiche|SCONSIGLIATO|copia sta/.test(rip), rip.slice(0, 200));
    allarmeSalvataggio(); await new Promise(r => setTimeout(r, 200));
    t('avviso di chiusura tradotto', !/Non hai|perderai|Continua/.test($('#dlg').textContent), $('#dlg').textContent); chiudiDlg();
    I18N.imposta('it');
    const foglio = I18N.modello();
    t('il foglio modello ha tutte le frasi', foglio.split('\n').length > 750 && /^\ufeffitaliano\ten\txx\n/.test(foglio));
    const compilato = foglio.replace('italiano\ten\txx', 'italiano\ten\tru').replace('_nome\tEnglish\t', '_nome\tEnglish\tРусский').replace("Stampe d'arte\tArt prints\t", "Stampe d'arte\tArt prints\t'+ Печать");
    const lette = I18N.daTabella(compilato);
    t('dal foglio si legge solo la lingua nuova', lette.length === 1 && lette[0]._codice === 'ru' && lette[0].testi["Stampe d'arte"] === '+ Печать', JSON.stringify(lette).slice(0, 200));
    localStorage.removeItem('albero-lingue-extra'); I18N.imposta('it'); setView('nuclei');
    t('tornando all\'italiano i testi sono quelli di prima', /Nuclei familiari/.test(document.body.textContent) && document.documentElement.dir === 'ltr');
    localStorage.removeItem('albero-lingua');

    // ---- file esportato per la prova con Gramps (dati originali + un ramo di prova)
    await Albero.carica(bytes(DATI).buffer, 'prova.gramps');
    const z = api('nuova_persona', { dati: nuova('Zeta', 'M') }).id;
    for (const [l, s] of [['padre', 'M'], ['madre', 'F'], ['fratello', 'M'], ['partner', 'F'], ['figlio', 'M'], ['cugino', 'F']]) api('aggiungi_parente', { id: z, legame: l, nuova: nuova(l, s) });
    api('aggiungi_parente', { id: z, legame: 'padre', nuova: nuova('Bio', 'M'), tipo_precedente: 'Adopted' });
    api('salva_evento', { id: z, tipo: 'Residence', data: { anno: 1950, anno2: 1960, modo: 'dal' }, luogo: 'Luogoprova' });
    api('aggiungi_nota', { id: z, testo: 'nota di prova' });
    R.info.attese = { persone: Object.keys(DB.people).length, famiglie: Object.keys(DB.families).length };
    const e = await Albero.esporta(); R.nomeExport = e.nome; R.export = await b64(e.blob);
    VIEW = 'nuclei'; ME = DB.meta.root; centra(ME);
  } catch (e) { R.ko.push('ECCEZIONE ' + e.stack); }
  return JSON.stringify(R);
})()
