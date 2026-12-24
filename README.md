# Albero genealogico (per database Gramps)

Un solo file: **`albero-genealogico.html`**. Si apre con un doppio clic, su Mac e su Windows,
con Chrome, Edge, Firefox o Safari (aggiornati). Funziona senza internet. Non contiene dati:
il database lo carichi tu ogni volta.

**Online:** <https://ludv1c0.github.io/albero-genealogico/> — stesso programma, stesse regole.

![Schermata iniziale](docs/img/01-avvio.png)

> Software per solo scopo personale, senza garanzie. Nessuna responsabilità sul software, sui
> dati, sul loro utilizzo o su eventuali danni arrecati. Vietato l'uso a scopo di lucro. Licenza CC BY-NC-SA 4.0 ([dettagli in fondo](#avvertenze-e-licenza)).

## Aprire il file: due modi **diversi**
| | ① **Apri e salva da solo** | ② **Apri senza toccare il file** |
|---|---|---|
| Come | pulsante «Scegli il file **e salva automaticamente**» | **trascina** il file, o «Apri senza salvare nel file» |
| Il tuo file | **viene sovrascritto** a ogni modifica | **non viene mai modificato** |
| Copia dell'originale | **scaricata subito**, conservala | non serve |
| Per conservare le modifiche | già nel file | premi **⬇ Scarica** |
| Dove funziona | **solo Chrome ed Edge** (computer) | ovunque |

> ⚠️ **Se il programma non riesce a scrivere** (permesso negato, cartella di sola lettura, disco
> scollegato) compaiono una finestra di avviso e una **barra rossa**: **il file NON si sta
> aggiornando**. Premi **⬇ Scarica** e scegli un'altra posizione.

## In 5 passi
1. In Gramps: **Albero genealogico → Esporta → Gramps XML** (`.gramps`), oppure il pacchetto
   con le foto (`.gpkg`).
2. Apri `albero-genealogico.html` e scegli **uno dei due modi** qui sopra.
3. Guarda e modifica l'albero.
4. **Prima di chiudere** premi **⬇ Scarica** (Ctrl/Cmd+S) o controlla che ci sia «**✓ Salvato**».
5. In Gramps: crea un albero **nuovo e vuoto** → **Importa** il file.
   (Importando sopra l'albero vecchio si rischiano **doppioni**.)

## Salvare: cosa protegge cosa
| Meccanismo | Quando | Affidabilità |
|---|---|---|
| **⬇ Scarica** | quando premi il pulsante | è un file vero: **la più sicura** |
| **Salvataggio nel file** (Chrome/Edge) | a ogni modifica | **non farci affidamento**; il file va scelto a ogni apertura |
| Copia scaricata automatica | ogni **10 modifiche**, se non salvi nel file (o se la scrittura fallisce) | finisce in Download |
| Avviso di chiusura | chiudendo con modifiche non salvate | su computer; **sul telefono può non comparire** |
| Recupero di emergenza | alla riapertura | **SCONSIGLIATO**: sta solo nel browser e può sparire |

Nessuna pagina web può *obbligare* a scaricare quando si chiude. **Il salvataggio automatico è un
aiuto, non una garanzia.**

## Schermate (albero dimostrativo)
| | |
|---|---|
| ![Nuclei familiari](docs/img/02-nuclei.png) Nuclei familiari | ![Antenati](docs/img/03-antenati.png) Antenati |
| ![Ventaglio](docs/img/04-ventaglio.png) Ventaglio | ![Aggiungi un parente](docs/img/05-aggiungi-parente.png) Aggiungi un parente |
| ![Modifica](docs/img/06-modifica.png) Modifica | ![Elenchi e ricerca](docs/img/07-elenco-ricerca.png) Elenchi e ricerca |
| ![Relazioni](docs/img/08-relazioni.png) Relazioni | ![Gradi di parentela](docs/img/09-gradi-parentela.png) Gradi di parentela |
| ![Assistente](docs/img/10-assistente.png) Assistente AI | ![Modalità scura](docs/img/11-scura.png) Modalità scura |
| ![Menu col tasto destro](docs/img/12-menu.png) Menu col tasto destro | <img src="docs/img/13-telefono.png" width="300" alt="Su telefono"> Su telefono |

| ![Telegram](docs/img/15-telegram.png) Telegram | ![Ricerche online](docs/img/16-ricerche.png) Ricerche online |
|---|---|

## Stampe d'arte

Nella scheda **Stampe d'arte**: albero illustrato, costellazione di famiglia, ventaglio d'autore,
attestato di famiglia, ricordo di nozze, pergamena della vita. Tre stili (**classico**, **medievale**,
**futuristico**) e il bianco e nero; titolo e dedica liberi. Si stampano (o si salvano in PDF) e si
scaricano in **PNG** o **SVG**. Vengono creati sul tuo computer. Attestati e ricordi sono
**decorativi, senza alcun valore legale**. Con uno stile medievale o futuristico i caratteri dei
titoli possono cambiare un poco da un computer all'altro. Corsivo: *Dancing Script* (licenza OFL).

| ![Albero medievale](docs/img/17-stampa-medievale.png) | ![Costellazione futuristica](docs/img/18-stampa-futuro.png) |
|---|---|

## Le viste
- **Nuclei familiari**: antenati, fratelli, cugini e discendenti, con le coppie affiancate.
- **Antenati**: tavola orizzontale da sinistra a destra. **Ventaglio**: a raggiera.
- **Discendenti**, **Albero completo** (anche i rami scollegati).
- **Elenchi e ricerca**: persone, famiglie, eventi, luoghi, note, fonti, citazioni, media,
  archivi, etichette. Filtri per sesso, anni, vivi/defunti, dati mancanti; esporta in CSV.
- **Rami**: i gruppi non collegati, con il tasto **Aggancia**.
- **Relazioni**: tutti i legami di una persona. **Gradi di parentela**, **Linee di vita**,
  **Luoghi**, **Storie**.

### Muoversi nell'albero
| Gesto | Cosa fa |
|---|---|
| Clic | **seleziona** la persona (casella **color oro** con «✔ SELEZIONATO») e apre la scheda |
| **Tasto destro** (o **tocco prolungato**) | menu per **cambiare la parentela** di chiunque, senza selezionarlo prima |
| **Doppio clic** | **apre i rami di quella persona** (l'albero si ricentra su di lei) |
| ⋯ nella casella | mostra i parenti non ancora visibili |
| **✕ Deseleziona** o **Esc** | toglie la selezione e torna all'albero completo |
| Trascina / rotellina | sposta / ingrandisce; «Vedi tutto» inquadra tutto |

**Unire più database** (scheda «Unisci database») – vedi sotto.

**Colora i rami** (nelle viste ad albero, **attivo di partenza**): le linee **spesse e colorate**
seguono ascendenti e discendenti della persona selezionata, e il resto si attenua. Collegamenti
che si incrociano o si sfiorano hanno **colori diversi**. Si disattiva con la casella sopra
l'albero; la scelta è ricordata.

**Su telefono:** un tocco seleziona, **doppio tocco** apre i rami, **due dita** ingrandiscono, la
barra in basso apre la scheda della persona. Sul telefono l'avviso di chiusura può non comparire:
scarica spesso. Provato solo simulando il telefono in Chrome, non su un apparecchio vero.

Il pulsante **? Guida** riassume tutto dentro il programma. «Salva immagine» crea un file SVG.

## Unire più database

La scheda **«Unisci database»** fonde uno o più file Gramps nell'albero aperto, anche se sono stati
fatti **da persone diverse** e non hanno nulla in comune oltre alle persone citate.

![Unione di due database, con dati di fantasia](docs/img/14-unisci.png)

1. Apri il tuo database, vai nella scheda e premi **«+ Aggiungi file da unire»**.
2. **Chi corrisponde a chi.** Le copie dello stesso database si riconoscono dall'identificativo interno
   di Gramps. Negli altri casi il programma confronta **nome, cognome, date, luogo e parenti** (anche con
   piccoli refusi o un secondo nome in più) e propone gli agganci con una **percentuale**, dicendo cosa
   coincide, cosa no e quali parenti non trova. Confermane uno e **i parenti corrispondenti si agganciano
   di conseguenza**. Puoi sganciare, rifiutare o **agganciare a mano** due persone a tua scelta.
3. **Dati diversi.** Scegli tu quale tenere, oppure attivi la **scelta automatica** (dopo un avvertimento):
   aggancia le corrispondenze forti e tiene il dato della scheda **modificata più di recente**. Il valore
   scartato **non si perde**: finisce in una nota «prima era… (modificato in data…)».
4. **«Crea il database unito»** genera un **file nuovo** e lo scarica. I file di partenza non vengono toccati.

Da sapere:
- La percentuale è un **aiuto, non una prova**: controlla gli agganci, in particolare con la scelta automatica.
- La data di modifica vale per la **scheda intera**: il dato più recente non è per forza quello giusto.
- L'unione **aggiunge e aggiorna, non cancella**: una persona eliminata in un file ma presente nell'altro ricompare.
- Dei pacchetti `.gpkg` aggiunti si uniscono i dati, **non i file di foto e documenti**.
- Si leggono file Gramps. Un albero fatto con un'altra piattaforma va prima importato in Gramps
  (per esempio da GEDCOM) ed esportato come `.gramps`.

## Dove finiscono i dati
Il programma **non ha server** e non invia nulla. I dati stanno in: memoria della pagina, copia di
emergenza nel browser, file che scarichi o scegli. Escono dal computer solo se lo decidi tu:

| Azione tua | Cosa esce | Verso chi |
|---|---|---|
| Configuri e usi l'**assistente AI** (non locale) | ciò che chiedi e i dati che l'assistente legge | il servizio che hai scritto |
| Colleghi **Telegram** e attivi il backup | **il database intero** | i server di Telegram |
| Clicchi un collegamento di **ricerca online** | nome, cognome e, secondo il sito, anno e luogo (anche se li apre l'assistente, dopo conferma) | quel sito |
| Clicchi un collegamento web salvato in una scheda | la visita alla pagina | quel sito |
| Salvi il file in una cartella sincronizzata (iCloud, Drive, OneDrive…) | il file intero | quel servizio |

Con un assistente su `localhost` anche l'AI resta sul computer. Senza assistente, senza Telegram e senza clic sui
collegamenti, verificato con `node tests/rete.mjs <file.gramps>`: nessuna richiesta di rete.

## Modalità scura e preferenze
Il pulsante **☾ Scuro / ☀ Chiaro** passa all'altro tema. Il browser ricorda la scelta, insieme
alle opzioni dell'albero (caselle vuote e numero di generazioni). Finché non scegli, segue il
computer.

## Persona principale
Il pulsante **★** in alto (o «Rendi principale» nella scheda) sceglie da chi partono alberi e
parentele. È la «persona predefinita» di Gramps e viene salvata nel file.

## Aggiungere e collegare
- **Caselle tratteggiate**: sono **vuote**, manca qualcuno (per esempio si sa la madre ma non il
  padre). Cliccandole si apre la piccola finestra per inserire **solo quel genitore**.
- **+ Parente** (o il «+» sotto la casella): si apre lo schema **con tutti i parenti**: padre, madre, fratelli, partner, figli;
  secondo partner, relazione fuori dal matrimonio, genitore biologico o illegittimo, adottivo,
  patrigno; nonni, zii, cugini, nipoti, antenati lontani.
- **Collega…**: aggancia una persona (e tutto il suo ramo) a un'altra.
- **È una persona già presente…**: unisce una scheda «Sconosciuto» a quella giusta.
- Togliere legami: **Modifica → Famiglie → Scollega**. Errori: **↶** annulla.

Linee tratteggiate: unione fuori dal matrimonio, o figlio non biologico.

## Modificare i dati
**✎ Modifica**: nome, cognome, date (esatte, circa, prima, dopo, tra, dal… al, testo), luoghi,
eventi di qualsiasi tipo, note, attributi, collegamenti web, unioni e matrimoni.
Tutto ciò che non ha una maschera (citazioni, indirizzi, nomi alternativi, media…) è
**conservato identico** e si può modificare dalla linguetta **XML (tutto)**.

## Cercare online
Nella scheda: **Cerca online questa persona** (FamilySearch, Portale Antenati, Geneanet,
Find a Grave, Ancestry, MyHeritage, Cognomix, Google). Sono collegamenti: non parte nulla
finché non clicchi, e al sito arrivano nome, cognome e anno.

## Backup su Telegram (facoltativo)

Con un **tuo bot** e un **chat id**, a **ogni modifica** il database viene inviato come file nella
chat (un solo invio, pochi secondi dopo l'ultima modifica) e **fissato in alto**.

**Mini guida** (è anche dentro il programma, nel pulsante **Telegram**):

1. **Crea il bot.** Scrivi `/newbot` a [@BotFather](https://t.me/BotFather): ti dà il **token**.
2. **Scegli la chat.** Solo per te: apri il tuo bot e scrivigli «ciao». Con altre persone: crea un
   gruppo e aggiungi il bot.
3. **Nei gruppi disattiva la privacy del bot:** in @BotFather `/setprivacy` → il tuo bot → **Disable**,
   poi **togli e rimetti** il bot nel gruppo e rendilo **amministratore** (serve per fissare i messaggi).
4. Nel programma premi **Telegram**, incolla il token e premi **«Trova il chat id»**.
5. Attiva il backup e salva. Con **«Invia ora»** provi subito.

**Vince il più nuovo.** Se nella chat (con il bot, in un gruppo o in un canale) compare un database con
modifiche **successive** alla versione da cui stai lavorando, **viene caricato quello**, anche se
l'ha mandato un'altra persona, e il tuo invio non lo scavalca. Il controllo avviene all'apertura, prima
di ogni invio e ogni minuto a pagina visibile. Se avevi modifiche non inviate vengono **scaricate come
copia** e puoi **riunirle** (scheda «Unisci database»). «Più nuovo» si giudica dalle date di modifica
**dentro il file**, non da quando è stato spedito. Un database che non ha nessuna persona in comune col
tuo **non** lo sostituisce: vieni solo avvisato. I file nella chat non vengono cancellati.

> Telegram **non consegna a un bot i messaggi di altri bot**: i loro file si vedono solo se sono il
> messaggio **fissato in alto** (questo programma fissa sempre i suoi).

**Come archivio, dalla pagina di apertura.** Nel riquadro **③** puoi collegare Telegram prima di aprire
qualsiasi file: **«Collega e apri l'ultimo backup»** carica l'albero e da lì salva a ogni modifica.
Una volta collegato basta **«⤓ Apri l'ultimo backup da Telegram»**. Su un altro computer o browser
si reinseriscono token e chat id.

**Recuperare.** **«⤓ Recupera l'ultimo file»** (o il riquadro ③) prende il database Gramps più recente, ti mostra nome e data e lo carica solo se confermi e
se è un file Gramps valido. Cerca **il messaggio fissato** e i file che hai mandato al bot nelle
**ultime 24 ore**: un bot non può rileggere il resto della cronologia. Non togliere quindi il fissaggio
all'ultimo backup.

> ⚠️ Il database, **compresi i dati di persone viventi**, va sui **server di Telegram** senza cifratura
> aggiunta da questo programma: valgono le condizioni e la privacy policy di Telegram, e non ci si
> assume alcuna responsabilità. Chi ha il **token** può usare il tuo bot e leggere i file fissati:
> non condividerlo. Token e chat id restano nel browser e si cancellano con «Cancella».
> Il recupero funziona fino a **20 MB**. Chiudendo subito la pagina l'ultimo invio può non partire.
> **Provato solo con un server finto**, non ancora con un bot vero.

## Portale Antenati

In **«Cerca online questa persona»** i collegamenti al
[Portale Antenati](https://antenati.cultura.gov.it) arrivano **già compilati**: ricerca per **nome e
cognome**, per nome **nella località di nascita** e nei **registri** di quel comune per l'anno di
nascita, matrimonio o morte (1800–1950, quando il luogo è indicato). Provati il 24/12/2026. Il portale
ignora gli intervalli di anni e non ha tutti i registri online: se non trova nulla, prova senza località.

## Altri archivi

**Ellis Island** (nome già scritto, poi premi *Search*) e **CISEI**, emigranti italiani (risultati
diretti), oltre a FamilySearch, Geneanet, Find a Grave, Ancestry, MyHeritage, Cognomix e Google.

## Scheda della persona

La parte in alto (chi è selezionato, sesso, nome, date, pulsanti) **resta ferma** mentre il resto scorre.

## Assistente AI (facoltativo, bolla ✨)

> ⚠️ **L'assistente non è ancora stato provato con un modello AI vero.** È stato verificato solo
> con un server finto che imita il servizio (proposta, conferma, modifica dell'albero). Che un
> modello reale capisca le richieste e scelga i comandi giusti **non è stato testato**: controlla
> ogni proposta prima di approvarla e tieni una copia del file.

**Cosa può fare:** quasi tutto quello che fai tu. Cercare persone e parentele, aggiungere, collegare e
modificare persone, eventi, matrimoni, note, attributi, luoghi; annullare e ripetere; cambiare vista
e opzioni; **aprire le ricerche online**; scaricare file, immagini e CSV; inviare o recuperare da
Telegram; guidare l'**unione** dei database. **Chiede sempre conferma** prima di cancellare, di
aprire un sito, di scaricare o di usare Telegram. Non può scegliere file dal tuo computer, non vede
i risultati dei siti che apre, non tocca chiavi e impostazioni. Agisce sull'**albero che hai aperto**, con
gli stessi comandi del programma; non legge altri file del computer. Le modifiche finiscono nel
file Gramps quando lo scarichi (o subito, se hai scelto il file per il salvataggio automatico).

**Rete.** Il programma non contatta nessuno finché non usi l'assistente: l'elenco dei modelli viene
chiesto al servizio quando lo scegli, tocchi il campo del modello o lo hai già impostato.

**Come si usa**
1. Apri la bolla ✨ e scegli il **servizio**: OpenRouter, OpenAI, Google Gemini, Anthropic
   Claude, Mistral, Ollama, oppure un **indirizzo scritto da te** (compatibile OpenAI).
2. Segui «**Richiedi qui la chiave API**»: accedi, crea la chiave e copiala. Con
   [OpenRouter](https://openrouter.ai/settings/keys) una sola chiave dà accesso a molti modelli.
3. **Scegli il modello dall'elenco** (chiesto al servizio: OpenRouter lo mostra subito, gli altri
   dopo che hai inserito la chiave) oppure scrivine il nome. Serve un modello che sappia usare gli
   strumenti («tools»): OpenRouter permette di filtrarli, negli altri elenchi non è garantito.
4. Accetta l'avviso e chiedi, per esempio: «chi manca tra i bisnonni?».

**Conversazioni.** **＋** apre una nuova chat, **🕘** riprende le precedenti: si conservano le
**ultime 10**, solo nel tuo browser (contengono dati dell'albero: su un computer condiviso
cancellale). **⚙** apre le impostazioni e «**← Torna alla chat**» ti riporta indietro. Chiave e modello
sono ricordati **per ogni servizio**, così puoi passare dall'uno all'altro senza riscriverli.

Ogni modifica proposta va approvata (salvo tu scelga il contrario); le cancellazioni sempre.

> 🔒 **La chiave si salva solo nel tuo browser** e viene inviata soltanto all'indirizzo scelto. Si
> cancella con «Cancella chiave», pulendo cookie e dati dei siti, o chiudendo la scheda se spunti
> la relativa casella.
>
> **I dati che l'assistente legge vengono inviati al servizio scelto** e valgono le **sue
> condizioni e la sua privacy policy**. **Non ci si assume alcuna responsabilità** sull'uso che
> servizi, modelli o agenti fanno dei dati.

**Modello sul tuo computer (Ollama).** Con le impostazioni normali Ollama rifiuta le richieste
di questa pagina (verificato: risposta 403), va autorizzata con `OLLAMA_ORIGINS`:
- pagina online: `OLLAMA_ORIGINS=https://ludv1c0.github.io`
- file aperto dal computer: il browser non dichiara un indirizzo, quindi serve `OLLAMA_ORIGINS=*`.
  Attenzione: così **qualsiasi sito** che visiti può interrogare il tuo Ollama finché è acceso.

Indirizzo da scrivere nell'assistente: `http://localhost:11434/v1`.

## API
Dalla console del browser: `Albero.elenco()` mostra i comandi,
`Albero.chiama('cerca_persone', {testo: 'rossi'})`. Sono gli stessi usati dall'assistente.

## Se qualcosa non va
| Problema | Rimedio |
|---|---|
| Il file non si apre | Deve essere `.gramps`, `.gpkg` o XML di Gramps (non GEDCOM) |
| «Browser troppo vecchio» | Aggiorna il browser |
| Manca il salvataggio automatico | Solo Chrome ed Edge: altrove usa **Scarica** |
| Il browser chiede di consentire più download | Consenti: sono le copie automatiche |
| AI: «indirizzo irraggiungibile… CORS» | Il servizio non accetta richieste dal browser |
| «Cognome mancante» in Gramps | Spesso il cognome è finito nel campo *prefisso*: correggilo in Modifica → XML |
| Fratelli in due famiglie diverse | Modifica → Famiglie → Scollega, poi Collega di nuovo |

## Limiti noti
- Le foto di un `.gpkg` sono conservate ma non vengono mostrate né aggiunte.
- Fonti, citazioni e depositi si leggono negli elenchi ma non hanno una maschera propria.
- Con migliaia di persone l'«Albero completo» è fitto: meglio le viste centrate su qualcuno.

## Per chi vuole modificarlo
Sorgenti in `src/`; dopo una modifica: `python3 build.py`. Le prove automatiche sono in `tests/`
(servono Node e Chrome). La cartella `online/` contiene il necessario per pubblicarlo su Google
Cloud o Firebase oltre che su GitHub Pages.

## Avvertenze e licenza
Questo software è stato **realizzato per solo scopo personale** ed è fornito «così com'è»,
**senza alcuna garanzia**. **Non si assume alcuna responsabilità** sul suo funzionamento né sul
suo uso, **sui dati** inseriti o trattati (esattezza, conservazione, perdita, alterazione o
diffusione), **sul loro utilizzo** e su **eventuali danni arrecati** a chi lo usa o a terzi.
Chi lo usa risponde dei dati che inserisce e condivide, anche di altre persone. Conserva sempre
una copia del tuo database.

È distribuito con licenza
[Creative Commons Attribuzione - Non commerciale - Condividi allo stesso modo 4.0 (CC BY-NC-SA 4.0)](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.it):
puoi usarlo, modificarlo e ridistribuirlo citando l'autore, **mai a scopo di lucro**, e con la
stessa licenza.

Gramps è un progetto indipendente: questo programma non è affiliato a Gramps.
