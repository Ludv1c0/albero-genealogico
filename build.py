#!/usr/bin/env python3
"""Unisce i sorgenti di src/ nell'unico file da usare: albero-genealogico.html.
Uso: python3 build.py"""
from pathlib import Path

radice = Path(__file__).resolve().parent
src = radice / 'src'
leggi = lambda n: (src / n).read_text(encoding='utf-8')

css = '\n'.join(leggi(n) for n in ['base.css', 'viste.css', 'extra.css'])
js = '\n'.join(leggi(n) for n in ['modello.js', 'viste.js', 'albero.js', 'principale.js', 'editor.js', 'relazioni.js', 'api.js', 'agente.js', 'menu.js', 'unione.js', 'unisci.js', 'telegram.js', 'stampe.js', 'archivio.js', 'interfaccia.js', 'genetica.js', 'markdown.js', 'tempo.js', 'aiuti.js', 'i18n.js', 'file.js'])
# caratteri liberi (licenza OFL) incorporati per le stampe d'arte: il nome del file da' la famiglia
import base64
NOMI = {'DancingScript': 'Dancing Script', 'UnifrakturMaguntia': 'UnifrakturMaguntia', 'UncialAntiqua': 'Uncial Antiqua', 'Orbitron': 'Orbitron'}
car = {}
for f in sorted((src / 'caratteri').glob('*.ttf')):
    car[NOMI[f.name.split('-')[0]]] = base64.b64encode(f.read_bytes()).decode()
import json
# tutte le scritte in un foglio, src/lingue.tsv: una riga per frase, una colonna per lingua.
# Aggiungere una colonna basta perche' la lingua compaia nel programma.
def cella(c):
    if len(c) > 1 and c[0] == c[-1] == '"': c = c[1:-1].replace('""', '"')   # virgolette messe da un foglio di calcolo
    return c[1:] if c.startswith("'") else c
tabella = [[cella(c) for c in r.split('\t')] for r in (src / 'lingue.tsv').read_text(encoding='utf-8-sig').splitlines() if r.strip()]
lingue = {}
for i, codice in enumerate(tabella[0][1:], 1):
    colonna = {r[0]: r[i] for r in tabella[1:] if i < len(r) and r[i]}
    lingue[codice] = {'_nome': colonna.pop('_nome', codice), '_dir': colonna.pop('_dir', 'ltr'), '_mesi': colonna.pop('_mesi', '').split('|'), 'testi': colonna}
js = 'const LINGUE = ' + json.dumps(lingue, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/') + ';\n' + js
js = 'const CARATTERI = ' + json.dumps(car) + ';\n' + js
assert '</script' not in js.lower()
html = leggi('pagina.html').replace('/*CSS*/', css).replace('/*JS*/', "'use strict';\n" + js)
(radice / 'albero-genealogico.html').write_text(html, encoding='utf-8')
print('Creato albero-genealogico.html (%d KB)' % (len(html.encode()) // 1024))

# copie per la pubblicazione online: solo il programma, nessun dato
for dest in ['online/public/index.html', 'online/google/index.html']:
    d = radice / dest
    d.parent.mkdir(parents=True, exist_ok=True)
    d.write_text(html, encoding='utf-8')
print('Aggiornate le copie in online/')
