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
function comando(nome, descrizione, parametri, fn, opz) { C[nome] = Object.assign({ nome, descrizione, parametri, fn, scrive: false, distruttivo: false, conferma: false }, opz); }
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
  return Object.assign(breve(a.id), { soprannome: p.nick || null, altri_nomi: p.alt, titolo: p.titolo || null, suffisso: p.suffisso || null, eventi: p.ev.map(e => ({ evento_id: e.id, tipo: e.tipo, data: fmtDate(e), luogo: placeName(e.p), descrizione: e.desc })),
    note: p.note.map(n => ({ nota_id: n.id, testo: n.testo })), attributi: p.attr, indirizzi_web: p.url, genitori: parentsOf(a.id).map(breve), partner: spousesOf(a.id).map(breve), figli: childrenOf(a.id).map(breve), fratelli: siblingsOf(a.id).map(breve),
    famiglie_di_origine: p.fc, famiglie_proprie: p.fs });
});
comando('parentela', 'Grado di parentela tra due persone (che cosa è b per a).', obj({ a: S('id'), b: S('id') }, ['a', 'b']), x => { serve(x.a); serve(x.b); const r = relate(x.a, x.b); return { risposta: r.text, grado_civile: r.grado || null }; });
comando('relazioni', 'Tutte le relazioni di una persona con le altre (sangue, affinità, legami indiretti).', obj({ id: S(''), tipo: S('', { enum: ['','sangue','affinità','indiretto','nessuno'] }) }, ['id']), a => {
  serve(a.id);
  return tutteLeRelazioni(a.id).filter(r => a.tipo ? r.tipo === a.tipo : r.tipo !== 'nessuno').slice(0, 150).map(r => ({ id: r.id, nome: fullName(P(r.id)), tipo: r.tipo, relazione: r.relazione, grado: r.grado || null }));
});
comando('persona_principale', 'Imposta la persona principale dell\'albero.', obj({ id: S('') }, ['id']), a => { serve(a.id); G.op.predefinita(a.id); ME = a.id; FOCUS = CENTRO = a.id; VB = null; ULTIMA_CHIAVE = ''; return { id: a.id }; }, W);
comando('cerca_online', 'Elenca le ricerche online disponibili per una persona (FamilySearch, Antenati, Ellis Island, CISEI, ecc.). Per aprirne una usa apri_ricerca.', obj({ id: S('') }, ['id']), a => { serve(a.id); return linkRicerca(a.id); });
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
comando('aggiungi_genitore', 'Aggiunge un genitore IN PIÙ (adottivo, nuovo compagno di un genitore, affidatario), anche oltre due e di qualsiasi sesso. Indicare `nuova` oppure `altro_id`.',
  obj({ id: S('il figlio'), altro_id: S('persona esistente'), nuova: NUOVA, tipo_genitore: S('', { enum: ['Birth','Adopted','Stepchild','Foster','Unknown'] }), con: S('id del genitore già presente con cui fa coppia (facoltativo)'), dal_anno: { type: 'integer', description: 'anno da cui esiste il legame (facoltativo)' } }, ['id']), a => {
  serve(a.id); if (a.altro_id) serve(a.altro_id); else if (!a.nuova) throw new Error('Serve `nuova` oppure `altro_id`.');
  const id = a.altro_id || creaPersona(a.nuova);
  G.op.genitoreAggiuntivo(a.id, id, a.tipo_genitore || 'Stepchild', a.con || null);
  if (a.dal_anno) G.op.evento('person', a.id, { tipo: 'Parental Link', data: { mod: 'da', qual: '', y: +a.dal_anno }, desc: fullName(DB.people[id] || G.toDB().people[id]) });
  return { id };
}, W);
comando('inserisci_genitore', 'Riempie il posto vuoto di padre o madre in una famiglia (casella tratteggiata).', obj({ figlio_id: S(''), ruolo: S('', { enum: ['father','mother'] }), famiglia_id: S('facoltativa'), altro_id: S(''), nuova: NUOVA }, ['figlio_id', 'ruolo']), a => {
  serve(a.figlio_id);
  const id = a.altro_id ? serve(a.altro_id).id : creaPersona(a.nuova);
  if (a.famiglia_id) G.op.genitoreInFamiglia(a.famiglia_id, id, a.ruolo); else G.op.genitore(a.figlio_id, id, a.ruolo);
  return { id };
}, W);
comando('modifica_persona', 'Cambia nome, cognome, sesso, soprannome, titolo, suffisso o nome usato (solo i campi indicati).', obj({ id: S(''), nome: S(''), cognome: S(''), sesso: S('', { enum: ['M','F','U','X'] }), soprannome: S(''), titolo: S(''), suffisso: S(''), nome_usato: S('') }, ['id']), a => {
  const p = serve(a.id), v = (k, d) => a[k] == null ? d : a[k];
  G.op.anagrafica(a.id, { g: v('sesso', p.g), n: v('nome', p.n), s: v('cognome', p.s), nick: v('soprannome', p.nick), titolo: v('titolo', p.titolo), suffisso: v('suffisso', p.suffisso), chiamato: v('nome_usato', p.chiamato) });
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

// ---- tutto cio' che si puo' fare dall'interfaccia
const EV = e => ({ evento_id: e.id, tipo: e.tipo, data: fmtDate(e), luogo: placeName(e.p), descrizione: e.desc });
const fam = id => { if (!DB.families[id]) throw new Error('Famiglia inesistente: ' + id); return DB.families[id]; };
const RELF = ['Birth', 'Adopted', 'Stepchild', 'Foster', 'Sponsored', 'Unknown'];
const C_ = { conferma: true };

comando('apri_ricerca', 'Apre nel browser una ricerca online per una persona (il sito riceve nome e dati della persona). portale = parte del nome, es. "FamilySearch", "Antenati: cerca il nome", "Ellis", "CISEI". I risultati li legge l\'utente: tu non li vedi.', obj({ id: S(''), portale: S('') }, ['id', 'portale']), a => {
  serve(a.id);
  const tutti = linkRicerca(a.id), l = tutti.find(x => x.nome.toLowerCase() === a.portale.toLowerCase()) || tutti.find(x => x.nome.toLowerCase().includes(a.portale.toLowerCase()));
  if (!l) throw new Error('Portale non trovato. Disponibili: ' + tutti.map(x => x.nome).join('; '));
  return apriRicerca(l) ? { aperta: l.nome } : { aperta: false, motivo: 'il browser ha bloccato la nuova scheda', nome: l.nome, url: l.url };
}, C_);
comando('famiglia', 'Dettagli di una famiglia: padre, madre, figli, tipo di unione, eventi.', obj({ famiglia_id: S('') }, ['famiglia_id']), a => {
  const f = fam(a.famiglia_id);
  return { padre: f.f ? breve(f.f) : null, madre: f.m ? breve(f.m) : null, figli: f.ch.map(c => Object.assign(breve(c), f.figli[c])), unione: f.rel, eventi: f.evd.map(EV), note: f.note.map(n => ({ nota_id: n.id, testo: n.testo })) };
});
comando('evento_famiglia', 'Crea o aggiorna un evento di coppia (Marriage, Divorce, Separation, Engagement...).', obj({ famiglia_id: S(''), tipo: S('tipo Gramps in inglese'), data: DATA, luogo: S(''), descrizione: S(''), evento_id: S('per modificarne uno') }, ['famiglia_id', 'tipo']), a => {
  const f = fam(a.famiglia_id), gia = a.evento_id ? f.evd.find(e => e.id === a.evento_id) : f.evd.find(e => e.tipo === a.tipo);
  return { evento: G.op.evento('family', a.famiglia_id, { id: gia && gia.id, tipo: a.tipo, data: a.data ? data(a.data) : gia ? gia.data : data(), luogo: a.luogo == null ? (gia ? placeName(gia.p) : '') : a.luogo, desc: a.descrizione == null ? (gia ? gia.desc : '') : a.descrizione }) };
}, W);
comando('elimina_evento', 'Toglie un evento da una persona (id) o da una famiglia (famiglia_id).', obj({ id: S('persona'), famiglia_id: S(''), evento_id: S('') }, ['evento_id']), a => {
  if (a.famiglia_id) { fam(a.famiglia_id); G.op.eliminaEvento('family', a.famiglia_id, a.evento_id); } else { serve(a.id); G.op.eliminaEvento('person', a.id, a.evento_id); }
  return { ok: true };
}, { scrive: true, distruttivo: true });
comando('imposta_unione', 'Cambia il tipo di unione di una famiglia.', obj({ famiglia_id: S(''), unione: S('', { enum: ['Married','Unmarried','Civil Union','Unknown'] }) }, ['famiglia_id', 'unione']), a => { fam(a.famiglia_id); G.op.famiglia(a.famiglia_id, a.unione); return { ok: true }; }, W);
comando('relazione_figlio', 'Indica se un figlio è biologico, adottivo, ecc. verso il padre e la madre.', obj({ famiglia_id: S(''), figlio_id: S(''), verso_padre: S('', { enum: RELF }), verso_madre: S('', { enum: RELF }) }, ['famiglia_id', 'figlio_id']), a => {
  const f = fam(a.famiglia_id), r = f.figli[a.figlio_id]; if (!r) throw new Error('Non è un figlio di quella famiglia.');
  G.op.relazioneFiglio(a.famiglia_id, a.figlio_id, a.verso_padre || r.frel, a.verso_madre || r.mrel); return { ok: true };
}, W);
comando('modifica_nota', 'Modifica il testo di una nota di una persona; testo vuoto = toglie la nota.', obj({ id: S(''), nota_id: S(''), testo: S('') }, ['id', 'nota_id']), a => {
  if (!serve(a.id).note.some(n => n.id === a.nota_id)) throw new Error('Quella nota non è di questa persona.');
  G.op.nota('person', a.id, a.nota_id, a.testo || ''); return { ok: true };
}, { scrive: true, distruttivo: true });
comando('imposta_attributi', 'Sostituisce l\'elenco completo degli attributi di una persona (leggili prima con persona).', obj({ id: S(''), attributi: { type: 'array', items: obj({ tipo: S(''), val: S('') }, ['tipo', 'val']) } }, ['id', 'attributi']), a => { serve(a.id); G.op.attributi(a.id, a.attributi); return { ok: true }; }, { scrive: true, distruttivo: true });
comando('imposta_indirizzi_web', 'Sostituisce l\'elenco completo dei collegamenti web di una persona.', obj({ id: S(''), indirizzi: { type: 'array', items: obj({ href: S(''), descr: S(''), tipo: S('') }, ['href']) } }, ['id', 'indirizzi']), a => { serve(a.id); G.op.indirizziWeb(a.id, a.indirizzi); return { ok: true }; }, { scrive: true, distruttivo: true });
comando('luoghi', 'Elenco dei luoghi con coordinate.', obj({ testo: S('filtro') }), a => Object.values(DB.places).filter(p => !a.testo || norm(p.name).includes(norm(a.testo))).slice(0, 100));
comando('modifica_luogo', 'Cambia nome o coordinate di un luogo.', obj({ id: S(''), nome: S(''), lat: S(''), lon: S('') }, ['id']), a => {
  const p = DB.places[a.id]; if (!p) throw new Error('Luogo inesistente.');
  G.op.luogo(a.id, a.nome == null ? p.name : a.nome, a.lat == null ? (p.lat ?? '') : a.lat, a.lon == null ? (p.lon ?? '') : a.lon); return { ok: true };
}, W);
comando('sostituisci_persona', 'Una casella vuota o un doppione (segnaposto_id) viene sostituito da una persona già presente, che ne prende i legami.', obj({ segnaposto_id: S(''), persona_id: S('') }, ['segnaposto_id', 'persona_id']), a => { serve(a.segnaposto_id); serve(a.persona_id); G.op.sostituisci(a.segnaposto_id, a.persona_id); FOCUS = a.persona_id; return { ok: true }; }, { scrive: true, distruttivo: true });
comando('leggi_xml', 'XML Gramps di una persona (per i campi senza comando: citazioni, media, indirizzi, etichette).', obj({ id: S('') }, ['id']), a => { serve(a.id); return { xml: G.xmlDi('person', a.id) }; });
comando('modifica_xml', 'Sostituisce l\'XML di una persona. Solo se non c\'è un comando dedicato; leggilo prima con leggi_xml.', obj({ id: S(''), xml: S('') }, ['id', 'xml']), a => { serve(a.id); G.op.sostituisciXml('person', a.id, a.xml); return { ok: true }; }, { scrive: true, distruttivo: true });
comando('ripeti', 'Ripete la modifica appena annullata.', obj({}), () => { const l = G.ripeti(); aggiorna(); return { ripetuta: l }; }, { scrive: true });

// ---- schermo
comando('cambia_vista', 'Apre una scheda del programma.', obj({ vista: S('', { enum: ['nuclei','antenati','fan','discendenti','tutto','liste','rami','rel','calc','life','map','story','unisci','stampe'] }) }, ['vista']), a => { setView(a.vista); return { ok: true }; });
comando('opzioni_albero', 'Opzioni delle viste ad albero.', obj({ generazioni: N('2,3,4,5,6,8,12 oppure 40 = tutte'), colora_rami: { type: 'boolean' }, caselle_vuote: S('', { enum: ['diretti','tutti','no'] }) }), a => {
  if (a.generazioni) OPZ.generazioni = [2, 3, 4, 5, 6, 8, 12, 40].find(x => x >= a.generazioni) || 40;
  if (typeof a.colora_rami === 'boolean') OPZ.colori = a.colora_rami;
  if (a.caselle_vuote) OPZ.buchi = a.caselle_vuote;
  salvaOpzioni(); VB = null; ULTIMA_CHIAVE = ''; render(); return Object.assign({}, OPZ);
});
comando('deseleziona', 'Deseleziona la persona e mostra l\'albero completo.', obj({}), () => { deseleziona(); return { ok: true }; });
comando('tema', 'Tema chiaro o scuro.', obj({ tema: S('', { enum: ['light','dark'] }) }, ['tema']), a => { applicaTema(a.tema); try { localStorage.setItem('albero-tema', a.tema); } catch (e) {} return { ok: true }; });

// ---- file
comando('scarica_file', 'Scarica il database aperto come file Gramps.', obj({}), async () => { await scarica(); return { ok: true }; }, C_);
comando('salva_immagine', 'Scarica l\'immagine (PNG) dell\'albero mostrato.', obj({}), () => { if (!document.querySelector('.stage svg')) throw new Error('Apri prima una vista ad albero.'); salvaImmagine(); return { ok: true }; }, C_);
comando('esporta_csv', 'Scarica l\'elenco delle persone in CSV.', obj({}), () => { esportaCsv(); return { ok: true }; }, C_);
comando('telegram_invia', 'Invia ora il backup su Telegram (l\'utente deve aver già collegato il bot).', obj({}), () => TG.inviaOra(), C_);
comando('telegram_recupera', 'Carica l\'ultimo database presente nella chat Telegram collegata: sostituisce l\'albero aperto.', obj({}), () => TG.recuperaCollegato(), C_);
comando('unione_stato', 'Anteprima dell\'unione di database. I file da unire li aggiunge l\'utente nella scheda «Unisci database».', obj({}), () => {
  if (!UN.fonti.length) return { file: [], nota: 'Nessun file aggiunto: chiedi all\'utente di aggiungerlo nella scheda Unisci database.' };
  const r = anteprimaUnione();
  return { file: UN.fonti.map(f => f.nome), riepilogo: r.riepilogo, nuovi: r.nuovi, agganci: r.agganci.slice(0, 60).map(g => ({ chiave: g.k, stato: g.stato, percento: g.p, nel_file: g.b, nell_albero: g.a, handle_albero: g.ha, motivi: g.motivi })),
    conflitti: r.conflitti.slice(0, 60).map(c => ({ chiave: c.k, chi: c.chi, campo: c.campo, attuale: c.attuale, nuovo: c.nuovo, piu_recente: c.recente, scelta: c.scelta || null })) };
});
comando('unione_aggancio', 'Risponde a «è la stessa persona?». handle_albero = persona dell\'albero; stessa=false = persone diverse.', obj({ chiave: S(''), stessa: { type: 'boolean' }, handle_albero: S('') }, ['chiave', 'stessa']), a => {
  if (a.stessa && !a.handle_albero) throw new Error('Serve handle_albero.');
  UN.stessa[a.chiave] = a.stessa ? a.handle_albero : false; if (VIEW === 'unisci') render(); return { ok: true };
}, C_);
comando('unione_dato', 'Sceglie quale valore tenere in un conflitto: A = albero aperto, N = file aggiunto.', obj({ chiave: S(''), tieni: S('', { enum: ['A','N'] }) }, ['chiave', 'tieni']), a => { UN.scelte[a.chiave] = a.tieni; if (VIEW === 'unisci') render(); return { ok: true }; });
comando('unione_esegui', 'Crea il database unito (file nuovo) con le scelte fatte.', obj({}), async () => {
  if (!UN.fonti.length) throw new Error('Nessun file da unire.');
  const r = anteprimaUnione(), aperte = r.conflitti.filter(c => !c.scelta).length + daDecidere(r).length;
  if (aperte) throw new Error('Mancano ' + aperte + ' risposte: usa unione_stato.');
  await eseguiUnione(true); return { ok: true };
}, C_);

const STIPI = ['albero','costellazione','ventaglio','attestato','nozze','vita','legame','fiume','casa','calendario','carte','nomi','oca'], STEMI = ['pergamena','botanico','notte','miniatura','araldico','neon','progetto','china'];
comando('crea_stampa', 'Compone e mostra una stampa artistica (decorativa) nella scheda Stampe d\'arte. Temi: pergamena, botanico, notte (classici), miniatura, araldico (medievali), neon, progetto (futuristici), china (bianco e nero). Tipi: albero, costellazione, ventaglio, attestato, nozze, vita (pergamena di una vita), legame (relazione tra due persone, con id e id2), fiume (vite nel tempo), casa (un piano per generazione), calendario, carte (figurine), nomi (nomi ricorrenti), oca (gioco dell\'oca).', obj({ tipo: S('', { enum: STIPI }), tema: S('', { enum: STEMI }), id: S('persona'), id2: S('solo per legame: la seconda persona'), titolo: S(''), dedica: S(''), generazioni: N('profondità 1-5 (1 = genitori)'), carta: S('foglio', { enum: ['A4','A3','A2'] }), chi: S('solo calendario', { enum: ['tutti','vivi','morti'] }), date_defunti: S('solo calendario: quali date dei defunti', { enum: ['nascita','morte','entrambe'] }), anniversari: { type: 'boolean', description: 'solo calendario: anniversari di nozze' } }, ['tipo']), a => {
  if (a.id) serve(a.id);
  if (a.id2) serve(a.id2);
  STAMPE.imposta(a); setView('stampe'); return { mostrata: a.tipo, tema: STAMPE.OP.tema, testo_minimo_mm: +STAMPE.leggibilita().mm.toFixed(1) };
});
comando('scarica_stampa', 'Scarica (png o svg) o manda in stampa la stampa mostrata.', obj({ formato: S('', { enum: ['png','svg','stampa'] }) }, ['formato']), async a => {
  if (a.formato === 'svg') STAMPE.scaricaStampaSvg(); else if (a.formato === 'png') await STAMPE.scaricaStampaPng(); else STAMPE.stampa();
  return { ok: true };
}, C_);

function chiama(nome, args) {
  const c = C[nome];
  if (!c) throw new Error('Comando sconosciuto: ' + nome);
  if (!G.aperto()) throw new Error('Nessun database caricato.');
  args = args || {};
  for (const k of c.parametri.required) if (args[k] == null || args[k] === '') throw new Error('Manca il parametro «' + k + '».');
  if (!c.scrive || nome === 'annulla' || nome === 'ripeti') return c.fn(args);
  const r = G.tx(c.nome.replace(/_/g, ' '), () => c.fn(args));
  aggiorna();
  return r;
}
return {
  chiama,
  elenco: () => Object.values(C).map(({ nome, descrizione, parametri, scrive, distruttivo, conferma }) => ({ nome, descrizione, parametri, scrive, distruttivo, conferma })),
  comando: n => C[n],
  /** formato "tools" delle API compatibili OpenAI */
  strumenti: () => Object.values(C).map(c => ({ type: 'function', function: { name: c.nome, description: c.descrizione, parameters: c.parametri } })),
  esporta: () => G.esporta(),
  carica: async (buf, nome) => { await G.apri(buf, nome); mostraApp(); }
};
})();
window.Albero = API;
