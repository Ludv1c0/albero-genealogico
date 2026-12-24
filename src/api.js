/* ====================================================================================
   API PUBBLICA (window.Albero)
   Un solo elenco di comandi, usato dalle maschere di aggiunta, dall'assistente AI e da
   chiunque scriva uno script. Ogni comando ha descrizione e schema dei parametri.
     Albero.elenco()                       comandi disponibili
     Albero.chiama('cerca_persone', {testo:'rossi'})
     await Albero.esporta()                { blob, nome }  file Gramps aggiornato
   I comandi che scrivono sono atomici e annullabili.
   ==================================================================================== */
const API = (function () {
'use strict';
const S = (d, extra) => Object.assign({ type: 'string', description: d }, extra);
const N = d => ({ type: 'integer', description: d });
const obj = (props, req) => ({ type: 'object', properties: props, required: req || [] });

const LEGAMI = ['padre','madre','fratello','sorella','fratellastro','partner','figlio','figlia','nonno','nonna','zio','zia','cugino','cugina','nipotef','nipotez','antenato','discendente'];
const DATA = obj({ anno: N('anno'), mese: N('1-12'), giorno: N('1-31'), modo: S('precisione', { enum: ['esatta','circa','prima','dopo','tra','dal','da','a','testo'] }), qualita: S('', { enum: ['','estimated','calculated'] }), anno2: N('seconda data'), mese2: N(''), giorno2: N(''), testo: S('solo con modo=testo') });
const NUOVA = obj({ nome: S('nome e secondi nomi'), cognome: S('cognome di nascita'), cognome_sposato: S('cognome acquisito'), sesso: S('', { enum: ['M','F','U'] }), nascita: DATA, luogo_nascita: S(''), deceduto: { type: 'boolean' }, morte: DATA, luogo_morte: S('') });

const data = d => d ? { mod: d.modo || 'esatta', qual: d.qualita || '', y: d.anno || null, m: d.mese || null, d: d.giorno || null, y2: d.anno2 || null, m2: d.mese2 || null, d2: d.giorno2 || null, testo: d.testo || '' } : { mod: 'esatta', qual: '', y: null, m: null, d: null };
const piena = d => d && (d.anno || d.mese || d.giorno || d.testo);
function serve(id) { if (!DB || !DB.people[id]) throw new Error('Persona inesistente: ' + id); return DB.people[id]; }

function breve(id) {
  const p = DB.people[id];
  return { id, nome: p.n, cognome: p.s, sesso: p.g, nascita: p.b ? fmtDate(p.b) : null, morte: p.d ? fmtDate(p.d) : null, luogo_nascita: (p.b && placeName(p.b.p)) || null };
}
function creaPersona(n) {
  n = n || {};
  const id = G.op.creaPersona({ g: n.sesso || 'U', n: n.nome, s: n.cognome });
  if (n.cognome_sposato) G.op.cognomeSposato(id, n.nome, n.cognome_sposato);
  if (piena(n.nascita) || n.luogo_nascita) G.op.evento('person', id, { tipo: 'Birth', data: data(n.nascita), luogo: n.luogo_nascita });
  if (n.deceduto || piena(n.morte) || n.luogo_morte) G.op.evento('person', id, { tipo: 'Death', data: data(n.morte), luogo: n.luogo_morte });
  return id;
}

/** applica il legame tra `pid` e `altro` (dentro una transazione) */
function lega(pid, k, altro, x) {
  const o = G.op;
  const lato = x.lato === 'mother' ? 'mother' : 'father';
  switch (k) {
    case 'padre': case 'madre': return o.genitoreTipo(pid, altro, k === 'padre' ? 'father' : 'mother', x.tipo_genitore || 'Birth', x.tipo_precedente);
    case 'fratello': case 'sorella': return o.fratello(pid, altro);
    case 'fratellastro': return o.fratellastro(pid, altro, lato);
    case 'partner': return o.coppia(pid, altro, x.unione, x.figli_comuni);
    case 'figlio': case 'figlia': {
      const fid = o.figlio(pid, altro, x.con || null);
      if (x.unione) o.famiglia(fid, x.unione);
      return fid;
    }
    case 'nonno': return o.genitore(o.assicuraGenitore(pid, lato), altro, 'father');
    case 'nonna': return o.genitore(o.assicuraGenitore(pid, lato), altro, 'mother');
    case 'zio': case 'zia': return o.zio(pid, altro, lato);
    case 'cugino': case 'cugina': return o.cugino(pid, altro, lato, x.zio || null);
    case 'nipotef': { let v = x.tramite; if (!v) { v = o.creaPersona({ g: 'U' }); o.figlio(pid, v); } return o.figlio(v, altro); }
    case 'nipotez': { let v = x.tramite; if (!v) { v = o.creaPersona({ g: 'U' }); o.fratello(pid, v); } return o.figlio(v, altro); }
    case 'antenato': return o.antenato(pid, altro, Math.max(1, Math.min(20, x.generazioni || 1)), lato);
    case 'discendente': return o.antenato(altro, pid, Math.max(1, Math.min(20, x.generazioni || 1)), serve(pid).g === 'F' ? 'mother' : 'father');
    default: throw new Error('Legame sconosciuto: ' + k);
  }
}

const C = {};
function comando(nome, descrizione, parametri, fn, opz) { C[nome] = Object.assign({ nome, descrizione, parametri, fn, scrive: false, distruttivo: false }, opz); }
const W = { scrive: true };

comando('info', 'Riepilogo del database: numero di persone, famiglie, rami e persona di riferimento (principale).', obj({}), () => ({
  persone: Object.keys(DB.people).length, famiglie: Object.keys(DB.families).length, rami: rami().length, persona_principale: ME ? breve(ME) : null, selezionata: FOCUS ? breve(FOCUS) : null }));
comando('cerca_persone', 'Cerca persone per nome, cognome, soprannome, luogo, anno, nota o attributo. Restituisce gli id.', obj({ testo: S('parole da cercare; vuoto = tutte'), limite: N('max risultati, default 30') }), a => {
  const parole = norm(a.testo || '').split(/\s+/).filter(Boolean);
  const l = Object.values(DB.people).filter(p => { const t = testoRicerca(p); return parole.every(w => t.includes(w)); });
  return { totale: l.length, persone: l.slice(0, a.limite || 30).map(p => breve(p.id)) };
});
comando('persona', 'Scheda completa di una persona: eventi, note, attributi, genitori, partner, figli, fratelli, famiglie.', obj({ id: S('id persona, es. I0001') }, ['id']), a => {
  const p = serve(a.id);
  return Object.assign(breve(a.id), { soprannome: p.nick || null, altri_nomi: p.alt, eventi: p.ev.map(e => ({ tipo: e.tipo, data: fmtDate(e), luogo: placeName(e.p), descrizione: e.desc })),
    note: p.note.map(n => n.testo), attributi: p.attr, genitori: parentsOf(a.id).map(breve), partner: spousesOf(a.id).map(breve), figli: childrenOf(a.id).map(breve), fratelli: siblingsOf(a.id).map(breve),
    famiglie_di_origine: p.fc, famiglie_proprie: p.fs });
});
comando('parentela', 'Grado di parentela tra due persone (che cosa è b per a).', obj({ a: S('id'), b: S('id') }, ['a', 'b']), x => { serve(x.a); serve(x.b); const r = relate(x.a, x.b); return { risposta: r.text, grado_civile: r.grado || null }; });
comando('relazioni', 'Tutte le relazioni di una persona con le altre (sangue, affinità, legami indiretti).', obj({ id: S(''), tipo: S('', { enum: ['','sangue','affinità','indiretto','nessuno'] }) }, ['id']), a => {
  serve(a.id);
  return tutteLeRelazioni(a.id).filter(r => a.tipo ? r.tipo === a.tipo : r.tipo !== 'nessuno').slice(0, 150).map(r => ({ id: r.id, nome: fullName(P(r.id)), tipo: r.tipo, relazione: r.relazione, grado: r.grado || null }));
});
comando('persona_principale', 'Imposta la persona principale dell\'albero.', obj({ id: S('') }, ['id']), a => { serve(a.id); G.op.predefinita(a.id); ME = a.id; FOCUS = CENTRO = a.id; VB = null; ULTIMA_CHIAVE = ''; return { id: a.id }; }, W);
comando('cerca_online', 'Collegamenti di ricerca pubblica (FamilySearch, Antenati, ecc.) da proporre all\'utente. Non esegue la ricerca.', obj({ id: S('') }, ['id']), a => { serve(a.id); return linkRicerca(a.id); });
comando('buchi', 'Persone a cui manca padre o madre (le caselle tratteggiate).', obj({ id: S('limita agli antenati di questa persona') }), a => {
  const ids = a.id ? [...antenatiSet(serve(a.id).id, 40)] : Object.keys(DB.people);
  return ids.map(i => { const f = DB.people[i].fc.map(F); const m = [!f.some(x => x.f) && 'padre', !f.some(x => x.m) && 'madre'].filter(Boolean); return m.length ? { id: i, nome: fullName(DB.people[i]), manca: m } : null; }).filter(Boolean).slice(0, 100);
});
comando('rami', 'Gruppi di persone scollegati tra loro.', obj({}), () => rami().map((r, i) => ({ ramo: i, persone: r.length, esempi: r.slice(0, 8).map(id => ({ id, nome: fullName(P(id)) })) })));

comando('nuova_persona', 'Crea una persona senza legami (nuovo ramo).', obj({ dati: NUOVA }, ['dati']), a => ({ id: creaPersona(a.dati) }), W);
comando('aggiungi_parente', 'Aggiunge o collega un parente. Indicare `nuova` (persona da creare) oppure `altro_id` (persona esistente). "legame" dice cosa è l\'altra persona per `id`.',
  obj({ id: S('persona di partenza'), legame: S('', { enum: LEGAMI }), altro_id: S('persona esistente da collegare'), nuova: NUOVA,
    lato: S('per nonni, zii, cugini, fratellastri, antenati', { enum: ['father','mother'] }), generazioni: N('per antenato/discendente'), con: S('per figlio: id dell\'altro genitore'),
    zio: S('per cugino: id dello zio'), tramite: S('per nipote: id del figlio o fratello intermedio'),
    unione: S('per partner/figlio: tipo di unione. Unmarried = relazione fuori dal matrimonio', { enum: ['Married','Unmarried','Civil Union','Unknown'] }),
    figli_comuni: { type: 'boolean', description: 'per partner: diventa genitore dei figli che ne hanno uno solo' },
    tipo_genitore: S('per padre/madre: Birth = biologico (anche illegittimo)', { enum: ['Birth','Adopted','Stepchild','Foster','Unknown'] }),
    tipo_precedente: S('per padre/madre: come riclassificare il genitore già registrato in quel posto', { enum: ['','Adopted','Stepchild','Foster','Unknown'] }) }, ['id', 'legame']),
  a => {
    serve(a.id);
    if (a.altro_id) serve(a.altro_id); else if (!a.nuova) throw new Error('Serve `nuova` oppure `altro_id`.');
    const altro = a.altro_id || creaPersona(a.nuova);
    lega(a.id, a.legame, altro, a);
    return { id: altro };
  }, W);
comando('inserisci_genitore', 'Riempie il posto vuoto di padre o madre in una famiglia (casella tratteggiata).', obj({ figlio_id: S(''), ruolo: S('', { enum: ['father','mother'] }), famiglia_id: S('facoltativa'), altro_id: S(''), nuova: NUOVA }, ['figlio_id', 'ruolo']), a => {
  serve(a.figlio_id);
  const id = a.altro_id ? serve(a.altro_id).id : creaPersona(a.nuova);
  if (a.famiglia_id) G.op.genitoreInFamiglia(a.famiglia_id, id, a.ruolo); else G.op.genitore(a.figlio_id, id, a.ruolo);
  return { id };
}, W);
comando('modifica_persona', 'Cambia nome, cognome, sesso o soprannome (solo i campi indicati).', obj({ id: S(''), nome: S(''), cognome: S(''), sesso: S('', { enum: ['M','F','U','X'] }), soprannome: S('') }, ['id']), a => {
  const p = serve(a.id), v = (k, d) => a[k] == null ? d : a[k];
  G.op.anagrafica(a.id, { g: v('sesso', p.g), n: v('nome', p.n), s: v('cognome', p.s), nick: v('soprannome', p.nick), titolo: p.titolo, suffisso: p.suffisso, chiamato: p.chiamato });
  return { id: a.id };
}, W);
comando('salva_evento', 'Crea o aggiorna un evento di una persona (Birth, Death, Residence, Occupation, Emigration, ...). Nascita e Morte vengono aggiornate se esistono.', obj({ id: S('persona'), tipo: S('tipo Gramps in inglese'), data: DATA, luogo: S(''), descrizione: S('') }, ['id', 'tipo']), a => {
  const p = serve(a.id), gia = ['Birth', 'Death'].includes(a.tipo) ? p.ev.find(e => e.tipo === a.tipo && e.ruolo === 'Primary') : null;
  return { evento: G.op.evento('person', a.id, { id: gia && gia.id, tipo: a.tipo, data: a.data ? data(a.data) : gia ? gia.data : data(), luogo: a.luogo == null ? (gia ? placeName(gia.p) : '') : a.luogo, desc: a.descrizione == null ? (gia ? gia.desc : '') : a.descrizione }) };
}, W);
comando('aggiungi_nota', 'Aggiunge una nota a una persona.', obj({ id: S(''), testo: S('') }, ['id', 'testo']), a => { serve(a.id); G.op.nota('person', a.id, '', a.testo); return { ok: true }; }, W);
comando('scollega', 'Toglie un legame da una famiglia (le persone restano).', obj({ famiglia_id: S(''), persona_id: S(''), ruolo: S('', { enum: ['figlio','genitore'] }) }, ['famiglia_id', 'persona_id', 'ruolo']), a => {
  serve(a.persona_id);
  if (a.ruolo === 'figlio') G.op.scollegaFiglio(a.famiglia_id, a.persona_id); else G.op.scollegaGenitore(a.famiglia_id, a.persona_id);
  return { ok: true };
}, { scrive: true, distruttivo: true });
comando('elimina_persona', 'Elimina una persona e i suoi eventi.', obj({ id: S('') }, ['id']), a => { serve(a.id); G.op.elimina(a.id); return { ok: true }; }, { scrive: true, distruttivo: true });
comando('mostra', 'Mostra una persona a schermo in una vista.', obj({ id: S(''), vista: S('', { enum: ['nuclei','antenati','discendenti','tutto','fan'] }) }, ['id']), a => { serve(a.id); VIEW = a.vista || 'nuclei'; centra(a.id); return { ok: true }; });
comando('annulla', 'Annulla l\'ultima modifica.', obj({}), () => { const l = G.annulla(); aggiorna(); return { annullata: l }; }, { scrive: true });

function chiama(nome, args) {
  const c = C[nome];
  if (!c) throw new Error('Comando sconosciuto: ' + nome);
  if (!G.aperto()) throw new Error('Nessun database caricato.');
  args = args || {};
  for (const k of c.parametri.required) if (args[k] == null || args[k] === '') throw new Error('Manca il parametro «' + k + '».');
  if (!c.scrive || nome === 'annulla') return c.fn(args);
  const r = G.tx(c.nome.replace(/_/g, ' '), () => c.fn(args));
  aggiorna();
  return r;
}
return {
  chiama,
  elenco: () => Object.values(C).map(({ nome, descrizione, parametri, scrive, distruttivo }) => ({ nome, descrizione, parametri, scrive, distruttivo })),
  comando: n => C[n],
  /** formato "tools" delle API compatibili OpenAI */
  strumenti: () => Object.values(C).map(c => ({ type: 'function', function: { name: c.nome, description: c.descrizione, parameters: c.parametri } })),
  esporta: () => G.esporta(),
  carica: async (buf, nome) => { await G.apri(buf, nome); mostraApp(); }
};
})();
window.Albero = API;
