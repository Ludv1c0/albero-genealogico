/* ====================================================================================
   MENU SULLA PERSONA: tasto destro (o tocco prolungato) su una casella, un settore del
   ventaglio o un nome. Permette di cambiare la parentela senza selezionare prima.
   ==================================================================================== */
let MENU_PID = null, IGNORA_CLIC = 0;
function chiudiMenu() {
  const m = document.getElementById('ctx'); if (m) m.remove();
  document.querySelectorAll('.bersaglio').forEach(e => e.classList.remove('bersaglio'));
  MENU_PID = null;
}
function menuPersona(pid, x, y, elemento) {
  chiudiMenu();
  const p = DB && DB.people[pid]; if (!p) return;
  MENU_PID = pid;
  if (elemento) elemento.classList.add('bersaglio');
  const nome = p.vuota ? 'Sconosciuto/a' : fullName(p);
  const apri = () => { if (!VISTE_ALBERO.includes(VIEW)) VIEW = 'nuclei'; centra(pid); };
  const voci = [
    ['👪 Tutti i parenti e le diramazioni', () => dlgAggiungi(pid), 'principale'],
    'Cambia la parentela',
    ['🔗 Collega a una persona già presente…', () => dlgCollega(pid)],
    ['✂ Modifica o togli legami…', () => dlgPersona(pid, 'fam')],
    ...(p.vuota ? [['↔ È una persona già presente…', () => dlgSostituisci(pid)]] : []),
    'Altro',
    ['✎ Modifica i dati', () => dlgPersona(pid)],
    ['🌳 Apri i suoi rami', apri],
    ['👤 Seleziona e apri la scheda', () => { select(pid); apriScheda(true); }],
    ['⇄ Tutte le relazioni', () => { select(pid); CENTRO = pid; setView('rel'); }],
    ...(pid === ME ? [] : [['★ Rendi persona principale', () => rendiPrincipale(pid)]])
  ];
  const m = document.createElement('div');
  m.id = 'ctx'; m.setAttribute('role', 'menu');
  const testa = document.createElement('div'); testa.className = 'ctx-nome'; testa.textContent = nome; m.appendChild(testa);
  for (const v of voci) {
    const e = document.createElement(typeof v === 'string' ? 'h4' : 'button');
    if (typeof v === 'string') e.textContent = v;
    else { e.type = 'button'; e.setAttribute('role', 'menuitem'); e.textContent = v[0]; if (v[2]) e.className = v[2]; e.onclick = () => { chiudiMenu(); v[1](); }; }
    m.appendChild(e);
  }
  document.body.appendChild(m);
  m.style.left = Math.max(8, Math.min(x, innerWidth - m.offsetWidth - 8)) + 'px';
  m.style.top = Math.max(8, Math.min(y, innerHeight - m.offsetHeight - 8)) + 'px';
}
/** la persona sotto il puntatore, se c'è */
function personaDa(bersaglio) {
  const e = bersaglio.closest && bersaglio.closest('[data-p],[data-go]');
  return e && !e.closest('#dlg') ? { pid: e.dataset.p || e.dataset.go, el: e } : null;
}
document.addEventListener('contextmenu', e => {
  if (e.target.closest('#ctx')) { e.preventDefault(); return; }
  const k = personaDa(e.target);
  if (!k) { chiudiMenu(); return; }
  e.preventDefault();
  const r = k.el.getBoundingClientRect();
  menuPersona(k.pid, e.clientX || r.x + r.width / 2, e.clientY || r.y + r.height / 2, k.el);   // tastiera: senza coordinate
});
// telefono: tocco prolungato (Safari su iPhone non genera «contextmenu»)
(function () {
  let t = null, da = null;
  const basta = () => { clearTimeout(t); t = null; };
  document.addEventListener('pointerdown', e => {
    basta();
    if (!e.target.closest('#ctx')) chiudiMenu();
    const k = e.pointerType === 'touch' && e.isPrimary && personaDa(e.target);
    if (!k) return;
    da = [e.clientX, e.clientY];
    t = setTimeout(() => { IGNORA_CLIC = Date.now() + 1500; menuPersona(k.pid, da[0], da[1], k.el); }, 550);
  }, true);
  document.addEventListener('pointermove', e => { if (t && Math.hypot(e.clientX - da[0], e.clientY - da[1]) > 10) basta(); }, true);
  ['pointerup', 'pointercancel'].forEach(n => document.addEventListener(n, () => { basta(); if (IGNORA_CLIC) IGNORA_CLIC = Math.min(IGNORA_CLIC, Date.now() + 400); }, true));
})();
// il rilascio dopo un tocco prolungato non deve valere come clic
window.addEventListener('click', e => { if (Date.now() < IGNORA_CLIC && !e.target.closest('#ctx')) { e.stopPropagation(); e.preventDefault(); } IGNORA_CLIC = 0; }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.getElementById('ctx')) { e.preventDefault(); e.stopImmediatePropagation(); chiudiMenu(); } }, true);
window.addEventListener('resize', chiudiMenu);
document.addEventListener('wheel', e => { if (!e.target.closest('#ctx')) chiudiMenu(); }, true);
