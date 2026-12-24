#!/usr/bin/env python3
"""Ponte locale per scaricare da Telegram i backup dell'albero.

Telegram non permette alle pagine web di scaricare i file dei bot (manca il permesso CORS).
Questo programmino gira sul TUO computer, ascolta solo su 127.0.0.1 e inoltra a Telegram
soltanto le richieste di scaricamento. Non salva e non registra nulla.

Uso:  python3 ponte-telegram.py        poi nel programma, pulsante Telegram:  http://127.0.0.1:8793
Local bridge: Telegram does not let web pages download bot files; this forwards only that call.
"""
import re
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORTA = 8793
# la pagina online e il file aperto dal computer (che il browser dichiara come "null")
ORIGINI = {'https://ludv1c0.github.io', 'null'}
VIA = re.compile(r'^/file/bot\d+:[A-Za-z0-9_-]+/(?!.*\.\.)[A-Za-z0-9_./-]+$')


class Ponte(BaseHTTPRequestHandler):
    def rispondi(self, stato, corpo=b''):
        self.send_response(stato)
        origine = self.headers.get('Origin')
        if origine in ORIGINI:
            self.send_header('Access-Control-Allow-Origin', origine)
            self.send_header('Access-Control-Allow-Private-Network', 'true')
        self.send_header('Content-Type', 'application/octet-stream')
        self.send_header('Content-Length', str(len(corpo)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(corpo)

    def ammessa(self):
        # il controllo su Host impedisce a un sito di raggiungere il ponte con un nome suo
        return (self.headers.get('Origin') in ORIGINI
                and self.headers.get('Host') in (f'127.0.0.1:{PORTA}', f'localhost:{PORTA}'))

    def do_OPTIONS(self):
        self.rispondi(204 if self.ammessa() else 403)

    def do_GET(self):
        if not self.ammessa():
            return self.rispondi(403)
        if self.path == '/ping':   # serve al programma per sapere se il ponte e' raggiungibile
            return self.rispondi(200, b'ponte')
        if not VIA.match(self.path):
            return self.rispondi(404)
        try:
            with urllib.request.urlopen('https://api.telegram.org' + self.path, timeout=60) as r:
                self.rispondi(200, r.read(21 * 1024 * 1024))
        except urllib.error.HTTPError as e:
            self.rispondi(e.code)
        except OSError:
            self.rispondi(502)

    def log_message(self, *a):   # l'indirizzo contiene il token: non va scritto da nessuna parte
        pass


if __name__ == '__main__':
    print(f'Ponte attivo su http://127.0.0.1:{PORTA} (Ctrl+C per chiudere)')
    try:
        ThreadingHTTPServer(('127.0.0.1', PORTA), Ponte).serve_forever()
    except KeyboardInterrupt:
        pass
