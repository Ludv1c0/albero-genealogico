# Family tree editor for Gramps databases

One file, **`albero-genealogico.html`**: a visual family tree editor for
[Gramps](https://gramps-project.org) databases that runs entirely in your browser.
Double-click it, or use it online: <https://ludv1c0.github.io/albero-genealogico/>.

It contains no family data. You load your own database each time, and it stays with you.

![Start screen](docs/img/01-avvio.png)

> Personal project, **no warranty**, **non-commercial**, share-alike. No responsibility for the
> software, for your data, for how they are used or for any damage.
> [Full terms at the bottom](#disclaimer-and-licence).

All screenshots show a **fictional family with randomly generated names**.

> **This is an independent project. It is not Gramps and has no connection with it**: it is not
> made, endorsed, supported or reviewed by the Gramps project.

## What the Gramps format is

[Gramps](https://gramps-project.org) is a free and open-source genealogy program (GPL licence),
developed by its own community. **Gramps XML** is the open format it uses to export and exchange a
family tree:

- a `.gramps` file is plain **XML text**, usually compressed with gzip: with the right tool anyone can
  open and read it;
- a `.gpkg` file is a compressed package holding the same XML plus photos and documents;
- its structure (people, families, events, places, sources, notes, media) is **publicly documented**
  by the Gramps project, so any program can read and write it without permission or fees.

This editor only **reads and writes files in that format**. It was written independently, contains no
Gramps code, and does not replace Gramps. The name “Gramps” appears here only to say which files the
program works with, and belongs to its project. Please do not ask the Gramps community for help with
this program.

## Families as they are

**Right-click** a person (long press on a phone): the first, highlighted entry opens **all relatives and
branches**. You can add more than one partner, and **more than two parents** (adoptive, a parent’s new
partner, foster). Sex only suggests a colour: two fathers, two mothers and same-sex partners are
entered in the same way. The **full screen** button next to + and − gives the tree the whole window.

## The family through time

A film of the family, **one event at a time**: births, couples, step or adoptive links, separations and
deaths, each with its own moment on screen. Events of the same year are shown in a plausible order.

- The camera flies to where the event happens and keeps it clear of the captions. Choose the movement:
  push-in, pull-back, side tracking, tilted turn, drone flight, close-ups, wide panorama, cinema cuts, or
  **director** mode, which changes at every event. A **zoom** slider adjusts the distance; you can also
  keep the whole family in view.
- Start from the beginning or from **one person**; go forward, backwards, back then forward, or forward
  then back. **Play**, **Reverse**, pause, drag the slider or type a year.
- **Full screen** (Esc to leave), starry or parchment style, four speeds.
- **Export video** records it in your browser and downloads the file.

- A birth starts on the **parents**: the camera follows the lines down to the newborn.
- A caption says what is happening: who was born and to whom, who gets married, divorces or separates,
  who dies, gets engaged, emigrates or arrives somewhere, graduates, retires.

Couples are joined by an arc under the two cards. Ended relationships break apart; those who die fade
inside a black frame. Missing dates are estimated and drawn dashed.

## Make room

The option rows (arrow next to the selected person), the side panel (arrow at its top, the person stays
selected) and the list of views can be collapsed; in **⚙ Settings** the views can become a drop-down
menu. **Genetic line**, in the side panel, highlights everyone who gave DNA to the selected person or
shares it, with expected percentages on request (off by default). **Save image** downloads a PNG.

![The family through time](docs/img/30-tempo.png)

![Genetic line with expected percentages](docs/img/31-linea-genetica.png)

## Ending and dating relationships

In **all relatives and branches**, every existing link has **Dates / unlink…**: record when it started
and ended (divorce, separation, annulment), or delete it if it was wrong. Anniversaries of ended unions
are left out of the calendar.

## Small things that help

- The tree opens on the **whole tree**; the view you pick is remembered, like the language.
- Hover over any view or button for a short explanation.
- **Back / forward arrows** next to the main person: every field you change is its own step (60 kept).
- The AI assistant **asks before changing anything** (you can switch that off) and shows formatted answers.
- Very long names wrap and the boxes grow to fit.

## Show only part of a large tree

The **Custom view** tab (or **“Only this branch”** in a person’s panel) starts from the selected person
and lets you choose how many generations to show above and below, both lines or only the paternal or
maternal one, and whether to include siblings and partners.

## Photos and documents

> **Warning: with photos or documents, do not count on recovering your database from Telegram.** A bot
> cannot download files over 20 MB. Always keep the `.gpkg` file on your own computer.

**Uploading is optional and switched off by default**: turn it on in a person’s Archive section, after
confirming the warning. Files already in an opened database are shown in any case.

Every person has an **Archive**: add photos, certificates, a passenger list, letters, and attach them
to the person or to one event (for example an emigration). The first picture is the profile photo,
shown in the panel and in the tree. Files are stored as Gramps media objects inside a **`.gpkg`**
package, the format Gramps imports together with its files; once you add one, the tree is downloaded
as `.gpkg` (up to 25 MB per file). Files that a `.gramps` file only references on another computer
cannot be shown. A Telegram bot cannot download backups over 20 MB.

## Why a different path

Most family tree services are closed: your research lives on their servers, in their format, under
their terms, and it is theirs to change, limit or charge for. This project takes the opposite road.

- **Open standard, no lock-in.** Your tree is a Gramps XML file (`.gramps` or `.gpkg`). Open it in
  Gramps, in this editor, or in anything that reads that format. If this project disappears
  tomorrow, your data is still a file you own.
- **No dependency.** No account, no subscription, no server, no installation. The program is one
  HTML file that you can keep on a USB stick and open offline.
- **No collection of personal data.** The program has no server of its own, no analytics, no
  cookies and no tracking. Its author never receives your tree.
- **Readable source.** All the code is here, so you can check what it does, change it and share it.
  The licence forbids commercial use, so it is not “open source” in the strict OSI sense.
- **You are responsible for your data.** Nobody backs it up for you and nobody else decides what
  happens to it. Keep copies, and be careful with information about living people.

## What you can do

| Area | Features |
|---|---|
| See | nuclear families, ancestors, fan chart, descendants, whole tree with unlinked branches, coloured lineage lines, degrees of kinship, life timelines, places, family stories |
| Edit | every person, family, event, date, place, note and attribute; raw XML for everything else |
| Connect | dashed empty boxes for missing parents, any kind of relative (second partner, birth or adoptive parent, children born outside marriage…), attach whole branches |
| Search | people, families, events, places, notes, sources and media, with filters and CSV export |
| Merge | combine databases made by different people, with match percentages and reasons |
| Print | 13 kinds of art prints and keepsakes |
| Research | prefilled links to public archives and genealogy sites |
| Optional | your own AI assistant, backup on your own Telegram bot |
| Languages | 10 built in, and you can add yours |

## Start in five steps

1. In Gramps: **Family Trees → Export → Gramps XML** (`.gramps`), or the package with media (`.gpkg`).
2. Open the page and pick one of the two ways below.
3. Browse and edit.
4. **Before closing**, press **⬇ Download** (Ctrl/Cmd+S) or check that “**✓ Saved**” is shown.
5. In Gramps, create a **new empty** tree and **import** the file (importing on top of the old one
   can create duplicates).

| | Open and save automatically | Open without touching the file |
|---|---|---|
| How | “Choose the file **and save automatically**” | **drag** the file in |
| Your file | **overwritten** at every change | **never modified** |
| Copy of the original | downloaded at once: keep it | not needed |
| Works in | Chrome and Edge on a computer | any recent browser |

**Do not rely on automatic saving.** If the program cannot write to the file you get a warning and
a red bar: download the file and choose another place. A copy is also downloaded every 10 changes
when you are not saving into a file. No web page can force a download when you close it, and on
phones the closing warning may not appear. The emergency copy kept in the browser is **not
recommended** as a safeguard.

## Screenshots

| | |
|---|---|
| ![Nuclear families](docs/img/02-nuclei.png) Nuclear families | ![Ancestors](docs/img/03-antenati.png) Ancestors |
| ![Fan chart](docs/img/04-ventaglio.png) Fan chart | ![Add a relative](docs/img/05-aggiungi-parente.png) Add a relative |
| ![Edit](docs/img/06-modifica.png) Edit | ![Lists and search](docs/img/07-elenco-ricerca.png) Lists and search |
| ![Relationships](docs/img/08-relazioni.png) Relationships | ![Degrees of kinship](docs/img/09-gradi-parentela.png) Degrees of kinship |
| ![Assistant](docs/img/10-assistente.png) AI assistant | ![Dark mode](docs/img/11-scura.png) Dark mode |
| ![Context menu](docs/img/12-menu.png) Right-click menu | <img src="docs/img/13-telefono.png" width="300" alt="On a phone"> On a phone |
| ![Telegram](docs/img/15-telegram.png) Telegram backup | ![Online searches](docs/img/16-ricerche.png) Online searches |
| ![Arabic](docs/img/26-arabo.png) Arabic, right to left | ![Japanese](docs/img/27-giapponese.png) Japanese |
| ![Custom view](docs/img/28-su-misura.png) Custom view: only the part you choose | ![Archive](docs/img/29-archivio.png) Photos and documents |

### Moving around the tree

| Gesture | What it does |
|---|---|
| Click | selects a person (**gold** box) and opens their panel |
| Right-click, or long press | change that person's relationships without selecting them first |
| Double click, or double tap | opens that person's branches |
| ⋯ on a box | shows relatives not yet visible |
| Esc, or “Deselect” | back to the whole tree |
| Drag, wheel, two fingers | move and zoom |

The **★** button chooses the main person (the Gramps default person): trees and kinship start from
there. **Colour the branches**, on by default, highlights the lines of the selected person, with
different colours where links cross. The theme follows your system until you choose light or dark.
The **? Guide** button sums everything up inside the program.

## Art prints

Keepsakes made from your tree, on your own computer: illustrated tree, family constellation, fan
chart, family certificate, wedding keepsake, life scroll, “the thread that binds us” (how two people
are related), river of time, house of generations, birthday calendar, collector cards, names that
return, and a family game of the goose.

Choose **how far back to go** and the **paper** (A4, A3, A2): the program tells you how tall the
smallest text will be and warns you when it gets hard to read. Styles: classic, medieval,
futuristic, black and white. Print them, save as PDF, or download **PNG** or **SVG**.

The **birthday calendar** can show everyone, only the living, or only the deceased; for the deceased
you choose whether to print the birth date, the death date or both — for example only the birthdays
of the living plus the death dates of the deceased. Wedding anniversaries can be left out.

Certificates and keepsakes are **decorative and have no legal value**. Medieval and futuristic
titles use fonts found on your computer, so they may look different elsewhere. Script font:
*Dancing Script* (OFL licence).

| | |
|---|---|
| ![Medieval tree](docs/img/17-stampa-medievale.png) | ![Futuristic constellation](docs/img/18-stampa-futuro.png) |
| ![The thread that binds us](docs/img/19-filo.png) | ![River of time](docs/img/20-fiume.png) |
| ![House of generations](docs/img/21-casa.png) | ![Birthday calendar](docs/img/22-calendario.png) |
| ![Collector cards](docs/img/23-carte.png) | ![Names that return](docs/img/24-nomi.png) |
| ![Family game of the goose](docs/img/25-oca.png) | |

## Languages

Italian, English, Chinese, Hindi, Spanish, Arabic, French, Bengali, German and Japanese. The
language follows your browser; you can change it on the start screen or at the top, and your choice
is remembered in the browser only. Translations are **machine-made and not reviewed by native
speakers**: corrections are welcome. Text that has no translation stays in Italian.

**All the texts are in one sheet, [`src/lingue.tsv`](src/lingue.tsv)**: one row per phrase, one
column per language. Nothing is translated on the fly and no translation service is contacted.

- **Fix a text:** change its cell, then run `python3 build.py`.
- **Add a language to the project:** add a column headed with its code (`pt`, `ru`, `ko`…), fill the
  rows `_nome` (its name), `_dir` (`ltr` or `rtl`), `_mesi` (12 months separated by `|`) and the
  phrases, then build.
- **Add a language just for yourself, without code:** in the language menu choose “Add a language”,
  download the sheet, fill the `xx` column, rename it with your code and load it back. It stays in
  your browser.

The first column is the Italian text the program is written in: it is the key, so do not edit it.
In a spreadsheet, import every column as text and save as tab-separated text.

## Merge databases

The **Merge databases** tab joins one or more Gramps files into the open tree, even when they were
made by different people.

![Merging two fictional databases](docs/img/14-unisci.png)

It compares names, dates, places and relatives, and proposes matches with a **percentage** and the
reasons. Confirm one and the matching relatives follow. For different data you choose which value to
keep, or let it pick the most recently modified record after a warning; the other value is kept in a
note. The result is a **new file**: the originals are not touched.

A percentage is a help, not a proof. Merging adds and updates but does not delete, and media files
inside an added `.gpkg` are not merged.

## Research links

From a person's panel: FamilySearch, [Portale Antenati](https://antenati.cultura.gov.it) (Italian
civil records, with the search already filled in), Ellis Island, CISEI (Italian emigrants),
Geneanet, Find a Grave, Ancestry, MyHeritage, Cognomix, Google. Nothing is sent until you click; the
site then receives the name and, depending on the site, year and place.

## AI assistant (optional)

> **Not yet tested with a real AI model**, only with a fake server that imitates the service.
> Check every proposal and keep a copy of your file.

Bring your own key for OpenRouter, OpenAI, Google Gemini, Anthropic Claude, Mistral, Ollama or any
OpenAI-compatible address. It can search, explain kinship, add, link and edit people, open searches,
make prints and guide a merge. It asks before deleting, opening sites, downloading or using Telegram,
and by default before every change. The last 10 conversations are kept in your browser.

The key is stored **only in your browser** and sent only to the address you chose. **The data the
assistant reads are sent to that service**, under its terms and privacy policy.

A model on your own computer keeps everything local. Ollama refuses browser pages by default: start
it with `OLLAMA_ORIGINS=https://ludv1c0.github.io` for the online page, or `OLLAMA_ORIGINS=*` for
the downloaded file (then **any site** you visit can query it while it runs).

## Telegram backup (optional)

> Sending, finding files and downloading through the local bridge were checked with a real bot on
> Chrome for Mac; the rest with a fake server.

1. Create a bot with [@BotFather](https://t.me/BotFather) (`/newbot`) and copy the **token**.
2. Write to the bot, or add it to a group.
3. In groups: `/setprivacy` → **Disable**, remove and re-add the bot and, if you can, make it
   **administrator**.
4. In the program press **Telegram**, paste the token and “Find the chat id”.

The database is then sent after every change and pinned.

**When backups are sent.** Automatically every *N* changes (you choose *N*; 1 by default), and at any
moment with the **Save** button next to **Telegram**, which also shows how many changes are waiting.
If that exact version is already in the chat (often because the automatic backup sent it), it says when
and asks first (**OK** becomes clickable after 3 seconds); a short pop-up confirms each delivery, automatic
ones included.

**Recognising a backup.** Each message lists when the tree was last modified and how many people,
families, events, dates, notes, photos, sources and places it holds. The same summary appears under the
title and file name (hidden on small screens).

**Cleaning service notices.** If the bot also has the “delete messages” right, it removes the “pinned a
message” notices produced by its own backups. Nothing else is deleted.

**Permissions in one click.** In the Telegram settings, **“Check and grant permissions”** makes the
browser ask for access, then lists what works and how to fix the rest (bridge, group privacy,
pinning).

**Downloading needs one extra step.** Telegram does not allow web pages to download bot files (no
CORS on that address). The program shows which file is in the chat and its date: download it in
Telegram and choose it. If you prefer it automatic, run
[`tools/ponte-telegram.py`](tools/ponte-telegram.py) on your computer and enter
`http://127.0.0.1:8793` in the Telegram settings: it listens only on your machine, forwards only that
download to Telegram and writes nothing down. From the online page Chrome asks to let the site access apps on
your device: allow it, or the bridge cannot be reached.

A bot also never sees what **it** sent itself, nor what other bots sent, unless the message is pinned.
If a script posts your files with the same bot, pin them or forward them in the chat.

**Only the latest tree stays pinned.** When the bot may pin, before pinning a new backup it unpins the
older database files (`.gramps` / `.gpkg`) that it sent itself. Other pinned messages, including other
people’s, are left alone.

**Recommended:** make the bot an administrator with the “pin messages” right (the group-wide
permission is not enough for bots). Without pinning, the backups it sends **cannot be found from another device**.

**The bot does not need to be an administrator.** Without that right it may be unable to pin: it still
sends the backups and reads the database files other people post (not those of other bots, and only
for 24 hours). Each time you open a file it tells you the date and time of the latest database it can
see, so that you can **forward** any later one into the chat. In a channel, Telegram lets a bot post
only if it is an administrator.

 You can also connect from the start screen
and open the latest backup. **The newest version wins**, even if someone else sent it, and your unsent
changes are downloaded first. A bot cannot read the whole chat history: keep the last backup pinned.
Recovery works up to 20 MB.

The database, **including data about living people**, goes to Telegram's servers with no extra
encryption. Anyone holding the token can use the bot: do not share it.

## Where your data go

Your tree stays in the page, in a safety copy inside your browser, and in the files you download or
choose. Preferences, API key, Telegram token and chat history also stay in the browser. Data leave
your computer only if you do one of these:

| Your action | What leaves | To whom |
|---|---|---|
| Use an AI assistant that is not local | your questions and the data it reads | the service you chose |
| Connect Telegram | **the whole database** | Telegram |
| Click a research or web link | name and possibly year and place | that site |
| Save into a synced folder (iCloud, Drive…) | the file | that service |

The online page is hosted by GitHub Pages, which, like any web host, sees the ordinary request for
the page (for example your IP address). It does not receive your tree. To avoid even that, download
the file and open it from your computer.

You can check for yourself: `node tests/rete.mjs <file.gramps>` loads a database and lists the
network requests and cookies. To erase what the browser keeps, clear the site's data.

## API

In the browser console `Albero.elenco()` lists the commands, for example
`Albero.chiama('cerca_persone', {testo: 'smith'})`. The assistant uses the same ones.

## Known limits

- Tested in Chrome on a Mac, with a simulated phone. **Not tested** on a real phone, Safari, Firefox
  or Windows.
- Photos in a `.gpkg` are preserved but not shown.
- Sources, citations and repositories are listed but have no dedicated form.
- With thousands of people the whole-tree view gets crowded.
- GEDCOM is not read: import it in Gramps and export as `.gramps`.

## For developers

Sources are in `src/`; build with `python3 build.py`. Automated tests are in `tests/` (Node and
Chrome). `online/` holds what is needed to publish on Google Cloud or Firebase as well.

## Disclaimer and licence

This software was **made for personal purposes only** and is provided “as is”, **without any
warranty**. **No responsibility is accepted** for how it works or how it is used, **for the data**
entered or processed (accuracy, storage, loss, alteration or disclosure), **for their use**, or for
**any damage** to the user or to others. Whoever uses it answers for the data they enter and share,
including data about other people. Always keep a copy of your database.

Licensed under
[Creative Commons Attribution-NonCommercial-ShareAlike 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/):
you may use, modify and redistribute it with attribution, **never for profit**, under the same
licence. This program is in **no way related** to the Gramps project (see
[above](#what-the-gramps-format-is)).
