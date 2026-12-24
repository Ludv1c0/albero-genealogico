/* ====================================================================================
   SPAZIO: righe delle opzioni, scheda laterale ed elenco delle viste si possono richiudere.
   Sono solo preferenze di visualizzazione, ricordate in questo browser.
   ==================================================================================== */
const INTERFACCIA = (function () {
  const K = 'albero-interfaccia';
  let p = { menu: false, viste: false, opz: false, lato: false };
  try { p = Object.assign(p, JSON.parse(localStorage.getItem(K)) || {}); } catch (e) { /* si usano quelle di partenza */ }
  const salva = () => { try { localStorage.setItem(K, JSON.stringify(p)); } catch (e) {} };

  function applica() {
    const c = document.body.classList;
    c.toggle('viste-menu', !!p.menu); c.toggle('viste-chiuse', !!p.viste); c.toggle('opz-chiuse', !!p.opz); c.toggle('lato-chiuso', !!p.lato);
    const b = $('#piegaviste');
    if (b) { b.textContent = p.viste ? '▾' : '▴'; b.setAttribute('aria-expanded', !p.viste); }
  }
  function cambia(k, v) { p[k] = v; salva(); applica(); render(); }

  function dopoRender() {
    applica();
    const sel = $('#vistesel'), viste = [...document.querySelectorAll('#tabs button[data-v]')];
    if (sel.options.length !== viste.length) sel.replaceChildren(...viste.map(b => new Option(b.textContent, b.dataset.v)));
    viste.forEach((b, i) => { sel.options[i].textContent = b.textContent; });
    sel.value = VIEW;
    // freccia accanto a «hai selezionato» (o al titolo) per richiudere le righe delle opzioni
    const testa = $('#main .panelhead');
    if (testa && testa.querySelector('.opz')) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'piega'; b.id = 'piegaopz'; b.textContent = p.opz ? '▸' : '▾';
      b.setAttribute('aria-expanded', !p.opz); b.setAttribute('aria-label', 'Opzioni della vista');
      b.onclick = () => cambia('opz', !p.opz);
      const dove = testa.querySelector('.scelto') || testa.querySelector('h2');
      dove.insertAdjacentElement('afterend', b);
    }
    // scheda laterale
    const lato = $('#side');
    if (lato.firstElementChild) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'piegalato'; b.id = 'piegalato'; b.setAttribute('aria-expanded', !p.lato); b.setAttribute('aria-label', 'Scheda della persona');
      if (p.lato) { const n = document.createElement('span'); n.setAttribute('data-nt', ''); n.textContent = DB.people[FOCUS] ? fullName(DB.people[FOCUS]) : ''; b.append('‹', n); }
      else b.textContent = '›';
      b.onclick = () => cambia('lato', !p.lato);
      lato.prepend(b);
    }
  }
  function impostazioni() {
    dlg('Impostazioni', `
      <label>Elenco delle viste<select id="imenu"><option value="">schede in alto</option><option value="1"${p.menu ? ' selected' : ''}>menu a tendina</option></select></label>
      <label class="chk"><input type="checkbox" id="iviste"${p.viste ? ' checked' : ''}> Richiudi l’elenco delle viste</label>
      <label class="chk"><input type="checkbox" id="iopz"${p.opz ? ' checked' : ''}> Richiudi le righe delle opzioni</label>
      <label class="chk"><input type="checkbox" id="ilato"${p.lato ? ' checked' : ''}> Richiudi la scheda laterale</label>
      <p class="note">Valgono solo per questo browser.</p>`,
    () => {
      $('#imenu').onchange = e => cambia('menu', !!e.target.value);
      for (const k of ['viste', 'opz', 'lato']) $('#i' + k).onchange = e => cambia(k, e.target.checked);
    });
  }
  function collega() {
    applica();
    $('#piegaviste').onclick = () => cambia('viste', !p.viste);
    $('#vistesel').onchange = e => { ricordaVista(e.target.value); setView(e.target.value); };
    $('#impostazioni').onclick = impostazioni;
  }
  return { dopoRender, collega, impostazioni, stato: () => Object.assign({}, p), ripristina: () => { p = { menu: false, viste: false, opz: false, lato: false }; salva(); applica(); } };
})();
