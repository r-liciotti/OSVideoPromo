#!/usr/bin/env node
// Galleria delle anteprime: apre nel browser la pagina con i movimenti (un video per ogni scheda del catalogo).
// Se i video non ci sono li scarica dalla nostra release. Il server è locale e serve solo la cartella galleria/.
// Uso: node strumenti/galleria.mjs [--porta 4178] [--no-apri]
// Solo Node (niente dipendenze, niente bash): gira uguale su Mac e Windows.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const PORTA = 4178;
const TIPI = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};
const RADICE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function rispondi(res, stato, corpo = '') {
  res.writeHead(stato, { 'content-type': 'text/plain; charset=utf-8' });
  res.end(corpo);
}

// Serve il file, anche a pezzi (Range): i browser lo chiedono per far partire e ripetere i video.
function inviaFile(req, res, file) {
  const { size } = fs.statSync(file);
  const intestazioni = { 'content-type': TIPI[path.extname(file).toLowerCase()] ?? 'application/octet-stream', 'accept-ranges': 'bytes', 'cache-control': 'no-cache' };
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
  if (range && (range[1] || range[2])) {
    const inizio = range[1] === '' ? Math.max(size - Number(range[2]), 0) : Number(range[1]);
    const fine = range[1] === '' || range[2] === '' ? size - 1 : Math.min(Number(range[2]), size - 1);
    if (inizio > fine || inizio >= size) {
      res.writeHead(416, { 'content-range': `bytes */${size}` });
      return res.end();
    }
    res.writeHead(206, { ...intestazioni, 'content-range': `bytes ${inizio}-${fine}/${size}`, 'content-length': fine - inizio + 1 });
    return fs.createReadStream(file, { start: inizio, end: fine }).pipe(res);
  }
  res.writeHead(200, { ...intestazioni, 'content-length': size });
  fs.createReadStream(file).pipe(res);
}

// Avvia il server su 127.0.0.1 (solo questo computer). porta 0: una libera (test).
export function avvia({ radice = RADICE, porta = PORTA } = {}) {
  const base = path.resolve(radice, 'galleria');
  const server = http.createServer((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return rispondi(res, 405, 'Metodo non consentito');
    let percorso;
    try {
      percorso = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    } catch {
      return rispondi(res, 400, 'Indirizzo non valido');
    }
    if (percorso === '/') percorso = '/library.html';
    const file = path.resolve(base, `.${percorso}`);
    if (file !== base && !file.startsWith(base + path.sep)) return rispondi(res, 404, 'Non trovato');
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return rispondi(res, 404, 'Non trovato');
    inviaFile(req, res, file);
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(porta, '127.0.0.1', () => resolve({ server, porta: server.address().port }));
  });
}

// Apre l'indirizzo nel browser predefinito.
function apriNelBrowser(url) {
  const [comando, argomenti] = process.platform === 'darwin' ? ['open', [url]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : ['xdg-open', [url]];
  spawn(comando, argomenti, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
}

export async function principale(argomenti, { radice = RADICE, out = console.log, err = console.error, apri = apriNelBrowser, fetch: fetchFn, estrai } = {}) {
  const j = argomenti.indexOf('--porta');
  const porta = j >= 0 ? Number(argomenti[j + 1]) : PORTA;
  if (!Number.isInteger(porta) || porta < 0 || porta > 65535) {
    err('ERRORE: la porta deve essere un numero tra 0 e 65535');
    return 1;
  }
  const scarica = await import(pathToFileURL(path.join(radice, 'galleria', 'scarica.mjs')));
  const destinazione = path.join(radice, 'galleria', 'media');
  const libreria = scarica.leggiLibreria(path.join(radice, 'galleria'));
  if (scarica.mancano(destinazione, libreria).length) {
    out('Mancano le anteprime: le scarico dalla nostra release.');
    const codice = await scarica.principale(['--sorgente', 'nostra'], { libreria, destinazione, out, err, fetch: fetchFn, estrai });
    if (codice !== 0) return codice;
  }
  let avviato;
  try {
    avviato = await avvia({ radice, porta });
  } catch (e) {
    err(e.code === 'EADDRINUSE' ? `ERRORE: la porta ${porta} è già in uso (forse la galleria è già aperta: http://localhost:${porta}). Prova con --porta <numero>.` : `ERRORE: ${e.message}`);
    return 1;
  }
  const indirizzo = `http://localhost:${avviato.porta}`;
  out(`Galleria aperta su ${indirizzo} (Ctrl+C per chiudere)`);
  if (!argomenti.includes('--no-apri')) apri(indirizzo);
  return new Promise(() => {});
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const codice = await principale(process.argv.slice(2));
  process.exitCode = codice;
}
