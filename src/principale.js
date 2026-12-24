/* ====================================================================================
   REGIA: stato, pagine, pannello persona, elenchi e ricerca.
   ==================================================================================== */
const VISTE_ALBERO = ['nuclei', 'antenati', 'discendenti', 'tutto', 'misura'];
const ELENCO = { tab: 'persone', q: '', g: '', stato: '', manca: '', da: '', a: '', lettera: '', ord: 'cognome', verso: 1 };

function aggiorna() {
  DB = G.toDB();
  const ok = id => id && DB.people[id];
  ME = ok(ME) ? ME : DB.meta.root;
  FOCUS = ok(FOCUS) ? FOCUS : ME;
  CENTRO = ok(CENTRO) ? CENTRO : FOCUS;
  if (!ok(CALC.a)) CALC.a = null;
  if (!ok(CALC.b)) CALC.b = null;
  stats(); mostraRiassunto(); render();
}

// deselezione: ricorda CHI era selezionato; se la selezione cambia in qualunque modo, torna il pannello
let DESEL = null;
let SCHEDA_APERTA = false;      // solo su telefono: la scheda sale dal basso
function apriScheda(v) {
  SCHEDA_APERTA = v;
  $('#side').classList.toggle('aperta', v);
  const b = document.querySelector('.foglio'); if (b) { b.setAttribute('aria-expanded', v); b.querySelector('b').textContent = v ? '▼ Chiudi' : '▲ Scheda'; }
}
const deselezionato = () => DESEL !== null && DESEL === FOCUS;
function deseleziona() {
  if (!DB || !Object.keys(DB.people).length) return;
  DESEL = FOCUS; VB = null; ULTIMA_CHIAVE = ''; VIEW = 'tutto'; render(); window.scrollTo({ top: 0 });
}
function render() {
  const main = $('#main');
  if (!deselezionato()) DESEL = null;
  const vuoto = !DB || !Object.keys(DB.people).length;
  document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.v === VIEW)));
  if (vuoto && VIEW !== 'unisci') {
    main.innerHTML = '<div class="card sec"><h2>Albero vuoto</h2><p>Aggiungi la prima persona per cominciare.</p><button class="btn primary" data-act="nuovap">+ Nuova persona</button></div>';
    $('#side').innerHTML = ''; return;
  }
  const albero = VISTE_ALBERO.includes(VIEW);
  main.classList.toggle('albero', !vuoto && (albero || VIEW === 'fan'));
  if (!albero && VIEW !== 'fan' && PIENO) schermoIntero(false);
  main.classList.toggle('pieno', PIENO);
  $('.layout').classList.toggle('senza', deselezionato() || VIEW === 'unisci' || VIEW === 'stampe' || VIEW === 'tempo');
  if (deselezionato()) SCHEDA_APERTA = false;
  $('#side').classList.toggle('aperta', SCHEDA_APERTA);
  const v = albero ? () => viewAlbero(VIEW) : { fan: viewFan, rel: viewRelazioni, calc: viewCalc, life: viewLife, map: viewMap, story: viewStory, liste: viewElenchi, rami: viewRami, unisci: viewUnisci, stampe: STAMPE.vistaHtml, tempo: TEMPO.vistaHtml }[VIEW];
  const scroll = main.querySelector('.scroll'), sc = scroll ? scroll.scrollTop : 0;
  main.innerHTML = v();
  $('#side').innerHTML = sidePanel();
  GEN.collega();
  INTERFACCIA.dopoRender();
  if (albero) afterAlbero(VIEW);
  if (VIEW === 'fan') afterFan();
  if (VIEW === 'calc') afterCalc();
  if (VIEW === 'rel') afterRelazioni();
  if (VIEW === 'liste') afterElenchi();
  if (VIEW === 'unisci') afterUnisci();
  if (VIEW === 'stampe') STAMPE.collega();
  if (VIEW === 'tempo') TEMPO.collega(); else TEMPO.ferma();
  if (sc && main.querySelector('.scroll')) main.querySelector('.scroll').scrollTop = sc;
}
// la vista scelta a mano si ricorda (come la lingua); la prima volta: albero completo
function ricordaVista(v) { try { localStorage.setItem('albero-vista', v); } catch (e) { /* solo una preferenza */ } }
function vistaRicordata() {
  let v = null;
  try { v = localStorage.getItem('albero-vista'); } catch (e) { /* niente */ }
  return document.querySelector(`#tabs button[data-v="${/^[a-z]+$/.test(v || '') ? v : 'tutto'}"]`) ? v || 'tutto' : 'tutto';
}
function setView(v) { VIEW = v; if (VISTE_ALBERO.includes(v)) { VB = null; ULTIMA_CHIAVE = ''; } render(); window.scrollTo({ top: 0 }); }
function select(id) {
  if (!DB.people[id]) return;
  DESEL = null; FOCUS = id; CALC.b = id;
  if (VIEW === 'fan' || VIEW === 'rel') CENTRO = id;
  render();
}
/** dalla ricerca: seleziona e, negli alberi, porta la persona al centro */
function vai(id) { if (!DB.people[id]) return; if (VISTE_ALBERO.includes(VIEW)) centra(id); else { CENTRO = id; select(id); } }

let timerBanner = null;
function setBanner(t, errore) {
  const b = $('#banner');
  clearTimeout(timerBanner);
  if (!t) { b.hidden = true; return; }
  b.className = 'banner' + (errore ? ' err' : '');
  b.innerHTML = `<span>${esc(t)}</span><button aria-label="Chiudi" data-x>×</button>`; b.hidden = false;
  if (!errore) timerBanner = setTimeout(() => { b.hidden = true; }, 7000);
}
function stats() {
  const n = Object.keys(DB.people).length, f = Object.keys(DB.families).length;
  $('#principale').textContent = ME ? '★ ' + fullName(P(ME)) : '★ Persona principale';
  $('#stats').innerHTML = `<div><b>${n}</b>persone</div><div><b>${f}</b>famiglie</div><div><b>${n ? rami().length : 0}</b>rami</div><div><b>${Object.keys(DB.places).length}</b>luoghi</div>`;
}

// ---------------------------------------------------------------- pannello persona
const ALTRO_TESTO = a => Object.entries(a).map(([k, v]) => v + ' ' + k).join(', ');
function sidePanel() {
  const p = P(FOCUS); if (!p || deselezionato()) return '';
  const rel = FOCUS === ME ? null : relate(ME, FOCUS);
  const relTxt = rel && rel.kind !== 'none' ? rel.label : '';
  const riga = (e, extra) => `<li><b>${esc(e.tn)}</b> · ${esc(fmtDate(e))}${e.p ? ' · ' + esc(placeName(e.p)) : ''}${extra || ''}${e.desc ? `<small>${esc(e.desc)}</small>` : ''}</li>`;
  const evs = p.ev.map(e => riga(e, e.ruolo !== 'Primary' ? ' · ruolo: ' + esc(e.ruolo) : '')).join('');
  const unioni = p.fs.map(fid => { const f = F(fid), o = f.f === FOCUS ? f.m : f.f; return f.evd.map(e => riga(e, o ? ' · ' + I18N.t('con') + ' ' + esc(fullName(P(o))) : '')).join(''); }).join('');
  const gruppo = (t, ids) => ids.length ? `<div class="grp"><h3>${t}</h3><div class="chips">${ids.map(i => chip(i)).join('')}</div></div>` : '';
  return `<div class="card sec person" id="person">
    <button class="foglio" data-act="foglio" aria-expanded="${SCHEDA_APERTA}"><span><small>Selezionato</small> ${esc(p.vuota ? 'Sconosciuto/a' : fullName(p))}</span><b>${SCHEDA_APERTA ? '▼ Chiudi' : '▲ Scheda'}</b></button>
    <div class="fissa">
    <div class="hai">Hai selezionato</div>
    <div class="ph"><span class="dot ${dotCls(p)}" style="width:14px;height:14px"></span><span class="badge">${I18N.t(p.g === 'M' ? 'Uomo' : p.g === 'F' ? 'Donna' : 'Sesso non indicato')}${p.live ? ' · ' + I18N.t('vivente') : ''}</span><span class="note">${p.id}</span><button class="btn mini2 desel" data-act="desel" title="Deseleziona e mostra tutto l'albero (Esc)">✕ Deseleziona</button></div>
    ${ARCHIVIO.fotoProfilo(p) ? `<img class="profilo" src="${ARCHIVIO.fotoProfilo(p)}" alt="">` : ''}<h2 style="margin-top:8px">${esc(p.vuota ? 'Sconosciuto/a' : fullName(p))}</h2>
    ${p.nick || p.alt.length ? `<div class="sub">${p.nick ? 'detto «' + esc(p.nick) + '»' : ''}${p.alt.length ? ' anche ' + esc(p.alt.join(', ')) : ''}</div>` : ''}
    <div class="sub">${esc(lifeSpan(p)) || 'Date non indicate'}</div>
    ${relTxt ? `<p style="margin:0 0 12px"><span class="badge">Per ${esc(fullName(P(ME)))}: ${esc(relTxt)}</span></p>` : ''}
    <div class="row2"><button class="btn primary" data-act="modifica">✎ Modifica</button><button class="btn primary" data-act="aggiungi">+ Parente</button><button class="btn" data-act="collega">Collega…</button></div>
    <div class="row2"><button class="btn" data-act="centra">Centra albero</button><button class="btn" data-act="ramo">Solo questo ramo</button><button class="btn" data-act="calc">Parentela</button><button class="btn" data-act="relazioni">Tutte le relazioni</button></div>
    <div class="row2">${FOCUS === ME ? '<span class="badge">★ Persona principale</span>' : '<button class="btn" data-act="me">★ Rendi principale</button>'}</div>
    </div>
    ${GEN.pannello(FOCUS)}
    ${bloccoRicerca(p)}
    ${p.vuota ? '<div class="row2"><button class="btn" data-act="sostituisci">È una persona già presente…</button></div>' : ''}
    <div class="grp"><h3>Fatti <button class="btn mini2" data-act="evento">+ Aggiungi</button></h3><ul class="evl">${evs}${unioni}</ul></div>
    ${p.attr.length ? `<div class="grp"><h3>Attributi</h3><ul class="evl">${p.attr.map(a => `<li><b>${esc(a.tipo)}</b>: ${esc(a.val)}</li>`).join('')}</ul></div>` : ''}
    ${p.note.length ? `<div class="grp"><h3>Note</h3><ul class="evl">${p.note.map(n => `<li class="pre" data-nt>${esc(n.testo)}</li>`).join('')}</ul></div>` : ''}
    ${p.vuota ? '' : ARCHIVIO.sezione(p)}
    ${p.url.length ? `<div class="grp"><h3>Collegamenti web</h3><ul class="evl">${p.url.map(u => `<li>${/^https?:/i.test(u.href) ? `<a href="${esc(u.href)}" target="_blank" rel="noopener noreferrer">${esc(u.descr || u.href)}</a>` : esc(u.href)}</li>`).join('')}</ul></div>` : ''}
    ${Object.keys(p.altro).length ? `<p class="note">Nel file anche: ${esc(ALTRO_TESTO(p.altro))} (conservati, modificabili da Modifica → XML).</p>` : ''}
    <div class="row2"><button class="btn" data-act="legami">Modifica o togli legami</button></div>
    ${gruppo('Genitori', parentsOf(FOCUS))}${gruppo('Coniugi e partner', spousesOf(FOCUS))}${gruppo('Figli', childrenOf(FOCUS))}${gruppo('Fratelli e sorelle', siblingsOf(FOCUS))}
  </div>`;
}

// ---------------------------------------------------------------- elenchi e ricerca (stile Gramps)
function testoRicerca(p) {
  return norm([p.n, p.s, p.nick, p.chiamato, p.id, ...p.alt, ...p.attr.map(a => a.tipo + ' ' + a.val), ...p.note.map(n => n.testo),
    ...p.ev.map(e => [e.tn, e.desc, placeName(e.p), e.y].join(' '))].join(' '));
}
function filtraPersone() {
  const parole = norm(ELENCO.q).split(/\s+/).filter(Boolean);
  const isolate = new Set(rami().slice(1).flat());
  const out = Object.values(DB.people).filter(p => {
    const t = testoRicerca(p), y = p.b && p.b.y;
    if (!parole.every(w => t.includes(w))) return false;
    if (ELENCO.lettera && !norm(p.s).startsWith(ELENCO.lettera)) return false;
    if (ELENCO.g && p.g !== ELENCO.g) return false;
    if (ELENCO.stato === 'vivi' && !p.live) return false;
    if (ELENCO.stato === 'morti' && p.live) return false;
    if (ELENCO.da && !(y >= +ELENCO.da)) return false;
    if (ELENCO.a && !(y && y <= +ELENCO.a)) return false;
    const par = p.fc.map(F);
    switch (ELENCO.manca) {
      case 'padre': return !par.some(f => f.f);
      case 'madre': return !par.some(f => f.m);
      case 'nascita': return !y;
      case 'luogo': return !(p.b && p.b.p);
      case 'nome': return !p.n || !p.s;
      case 'orfani': return isolate.has(p.id);
      default: return true;
    }
  });
  const chiave = { cognome: p => p.s + ' ' + p.n, nome: p => p.n, nascita: p => (p.b && p.b.y) || 9999, morte: p => (p.d && p.d.y) || 9999, luogo: p => placeName(p.b && p.b.p) || '~', id: p => p.id }[ELENCO.ord];
  return out.sort((a, b) => { const x = chiave(a), y = chiave(b); return ELENCO.verso * (typeof x === 'number' ? x - y : String(x).localeCompare(String(y))); });
}
const nomi = ids => ids.filter(Boolean).map(i => `<button class="chip" data-go="${i}">${esc(P(i).vuota ? 'Sconosciuto/a' : fullName(P(i)))}</button>`).join(' ');
function tabella(intest, righe) {
  return `<div class="scroll"><table class="rl"><thead><tr>${intest.join('')}</tr></thead><tbody>${righe.join('') || '<tr><td>Nessun risultato.</td></tr>'}</tbody></table></div>`;
}
function righeElenco() {
  const th = t => `<th>${t}</th>`;
  const q = norm(ELENCO.q), passa = (...v) => !q || norm(v.join(' ')).includes(q);
  if (ELENCO.tab === 'persone') {
    const l = filtraPersone();
    const col = [['cognome', 'Cognome'], ['nome', 'Nome'], ['nascita', 'Nascita'], ['morte', 'Morte'], ['luogo', 'Luogo di nascita'], ['id', 'ID']];
    const conMe = p => { if (p.id === ME) return 'principale'; const r = relate(ME, p.id); return r.kind === 'none' ? '' : r.label; };
    return { n: l.length, html: tabella(col.map(([k, t]) => `<th class="ord" data-ord="${k}">${t}${ELENCO.ord === k ? (ELENCO.verso > 0 ? ' ▲' : ' ▼') : ''}</th>`).concat('<th>Rispetto alla persona principale</th>'),
      l.map(p => `<tr class="riga" data-go="${p.id}"><td><span class="dot ${dotCls(p)}"></span> ${esc(p.s)}</td><td>${esc(p.n)}</td><td>${esc(p.b ? fmtDate(p.b) : '')}</td><td>${esc(p.d ? fmtDate(p.d) : '')}</td><td>${esc(placeName(p.b && p.b.p))}</td><td>${p.id}</td><td>${esc(conMe(p))}</td></tr>`)) };
  }
  if (ELENCO.tab === 'famiglie') {
    const l = Object.values(DB.families).filter(f => passa(f.id, ...[f.f, f.m, ...f.ch].filter(Boolean).map(i => fullName(P(i)))));
    return { n: l.length, html: tabella(['Padre / partner', 'Madre / partner', 'Figli', 'Relazione', ''].map(th),
      l.map(f => `<tr><td>${nomi([f.f])}</td><td>${nomi([f.m])}</td><td>${nomi(f.ch)}</td><td>${esc(f.rel)}</td><td><button class="btn" data-fam="${f.id}">Modifica</button></td></tr>`)) };
  }
  if (ELENCO.tab === 'eventi') {
    const l = [];
    for (const p of Object.values(DB.people)) for (const e of p.ev) l.push({ e, chi: [p.id] });
    for (const f of Object.values(DB.families)) for (const e of f.evd) l.push({ e, chi: [f.f, f.m] });
    const x = l.filter(r => passa(r.e.tn, r.e.desc, fmtDate(r.e), placeName(r.e.p), ...r.chi.filter(Boolean).map(i => fullName(P(i))))).sort((a, b) => (a.e.y || 9999) - (b.e.y || 9999));
    return { n: x.length, html: tabella(['Tipo', 'Data', 'Luogo', 'Persone', 'Descrizione'].map(th),
      x.map(r => `<tr><td>${esc(r.e.tn)}</td><td>${esc(fmtDate(r.e))}</td><td>${esc(placeName(r.e.p))}</td><td>${nomi(r.chi)}</td><td>${esc(r.e.desc)}</td></tr>`)) };
  }
  if (ELENCO.tab === 'luoghi') {
    const l = Object.values(DB.places).filter(x => passa(x.name));
    return { n: l.length, html: tabella(['Luogo', 'Latitudine', 'Longitudine', ''].map(th),
      l.sort((a, b) => a.name.localeCompare(b.name)).map(x => `<tr><td>${esc(x.name)}</td><td>${x.lat ?? ''}</td><td>${x.lon ?? ''}</td><td><button class="btn" data-luogo="${x.id}">Modifica</button></td></tr>`)) };
  }
  const sez = { note: 'notes', fonti: 'sources', citazioni: 'citations', media: 'objects', archivi: 'repositories', etichette: 'tags' }[ELENCO.tab];
  const l = G.sezioneExtra(sez).filter(x => passa(x.id, x.testo));
  return { n: l.length, html: tabella(['ID', 'Contenuto'].map(th), l.map(x => `<tr><td>${esc(x.id)}</td><td class="pre" data-nt>${esc(x.testo)}</td></tr>`)) };
}
function viewElenchi() {
  const tabs = ['persone', 'famiglie', 'eventi', 'luoghi', 'note', 'fonti', 'citazioni', 'media', 'archivi', 'etichette'];
  const sel = (id, v, opz) => `<select id="${id}">${opz.map(([k, t]) => `<option value="${k}"${k === v ? ' selected' : ''}>${t}</option>`).join('')}</select>`;
  const r = righeElenco();
  return `<div class="card"><div class="sec" style="padding-bottom:8px">
    <div class="subtabs">${tabs.map(t => `<button class="${t === ELENCO.tab ? 'on' : ''}" data-tab="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div>
    <div class="filtri"><input id="eq" type="search" placeholder="Cerca: nome, luogo, anno, nota, attributo…" value="${esc(ELENCO.q)}">
    ${ELENCO.tab === 'persone' ? sel('eg', ELENCO.g, [['', 'Tutti i sessi'], ['M', 'Uomini'], ['F', 'Donne'], ['U', 'Non indicato']])
      + sel('es', ELENCO.stato, [['', 'Vivi e defunti'], ['vivi', 'Viventi'], ['morti', 'Defunti']])
      + sel('em', ELENCO.manca, [['', 'Nessun filtro sui buchi'], ['padre', 'Senza padre'], ['madre', 'Senza madre'], ['nascita', 'Senza anno di nascita'], ['luogo', 'Senza luogo di nascita'], ['nome', 'Nome o cognome mancante'], ['orfani', 'In rami scollegati']])
      + `<input id="eda" type="number" placeholder="Nati dal" value="${esc(ELENCO.da)}"><input id="ea" type="number" placeholder="al" value="${esc(ELENCO.a)}">` : ''}
    <button class="btn" data-act="nuovap">+ Nuova persona</button><button class="btn" data-act="csv">Esporta CSV</button></div>
    ${ELENCO.tab === 'persone' ? `<div class="lettere">Cognome: ${['', ...'abcdefghijklmnopqrstuvwxyz'].map(l => `<button class="${l === ELENCO.lettera ? 'on' : ''}" data-let="${l}">${l ? l.toUpperCase() : 'tutti'}</button>`).join('')}</div>` : ''}
    <p class="note" id="en">${r.n} risultati</p></div><div id="etab">${r.html}</div></div>`;
}
function afterElenchi() {
  const rifai = () => { const r = righeElenco(); $('#etab').innerHTML = r.html; $('#en').textContent = r.n + ' risultati'; };
  const lega = (id, k) => { const e = $(id); if (e) e.addEventListener('input', () => { ELENCO[k] = e.value; rifai(); }); };
  lega('#eq', 'q'); lega('#eg', 'g'); lega('#es', 'stato'); lega('#em', 'manca'); lega('#eda', 'da'); lega('#ea', 'a');
}
function esportaCsv() {
  const t = document.querySelector('#etab table'); if (!t) return;
  const csv = [...t.rows].map(r => [...r.cells].map(c => '"' + c.textContent.trim().replace(/"/g, '""').replace(/^([=+\-@])/, "'$1") + '"').join(';')).join('\r\n');
  scaricaBlob(new Blob(['\ufeff' + csv], { type: 'text/csv' }), ELENCO.tab + '.csv');
}

// ---------------------------------------------------------------- rami scollegati
function viewRami() {
  const r = rami();
  return `<div class="card sec"><h2>Rami dell'albero</h2><p class="lead">Un ramo è un gruppo di persone legate tra loro. Quelli senza legami col principale si possono agganciare.</p>
    ${r.map((ramo, i) => `<div class="grp"><h3>${i === 0 ? 'Ramo principale' : 'Ramo scollegato ' + i} · ${ramo.length} ${ramo.length === 1 ? 'persona' : 'persone'}</h3>
      <div class="row2"><button class="btn" data-ramo="${ramo[0]}">Vedi albero</button>${i ? `<button class="btn primary" data-aggancia="${ramo[0]}">Aggancia…</button>` : ''}</div>
      <div class="chips">${ramo.slice(0, i ? 40 : 12).map(id => chip(id)).join('')}${ramo.length > (i ? 40 : 12) ? '<span class="note">…</span>' : ''}</div></div>`).join('')}</div>`;
}
