// Cloud Run function (l'equivalente Google di AWS Lambda): restituisce solo la pagina.
// Non riceve, non registra e non conserva alcun dato: tutto avviene nel browser di chi la usa.
const functions = require('@google-cloud/functions-framework');
const fs = require('fs');
const path = require('path');
const pagina = fs.readFileSync(path.join(__dirname, 'index.html'));

functions.http('albero', (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.status(405).send('Solo GET');
  res.set({
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer'
  });
  res.status(200).send(pagina);
});
