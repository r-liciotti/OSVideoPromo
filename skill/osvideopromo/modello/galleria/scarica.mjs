#!/usr/bin/env node
// Scarica le anteprime della galleria (un mp4 per ogni movimento) in galleria/media/ e scrive media/indice.json
// con nome, dimensione e SHA-256 di ogni file. Solo Node, gira uguale su Mac e Windows.
// Uso: node galleria/scarica.mjs [--sorgente autore|nostra]
//   nostra  (predefinita): la nostra release «gallery-media» su GitHub; se non c'è ancora dice «Galleria non ancora pubblicata».
//   autore  : la release «gallery-media» dell'autore del repertorio, con la regola dei doppioni qui sotto. Serve a chi
//             mantiene la skill per rifare la copia; richiede gh (GitHub CLI) già collegato.
// Doppioni: lo zip si scompatta per primo; poi vincono i singoli mp4 caricati dopo lo zip, e si prendono anche quelli
// che nello zip non ci sono. I singoli già nello zip e più vecchi dello zip non servono. I video che la pagina non usa
// non si tengono.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';

export const MESSAGGIO_NON_PUBBLICATA = 'Galleria non ancora pubblicata';
export const ZIP = 'gallery-media.zip';
export const REPO_NOSTRO = 'r-liciotti/OSVideoPromo';
// Solo per rifare la copia (--sorgente autore); la pagina e i test non lo usano.
export const REPO_AUTORE = 'Vincentwei1021/video-shotcraft';
const BASE_NOSTRA = `https://github.com/${REPO_NOSTRO}/releases/download/gallery-media/`;

const CARTELLA = path.dirname(fileURLToPath(import.meta.url));
export const CARTELLA_MEDIA = path.join(CARTELLA, 'media');

export function leggiLibreria(cartella = CARTELLA) {
  return JSON.parse(fs.readFileSync(path.join(cartella, 'api', 'library.json'), 'utf8'));
}

// Nomi dei video usati dalla pagina (dagli indirizzi di library.json, senza «?v=…»).
export function nomiAttesi(libreria) {
  const nomi = new Set();
  for (const scheda of libreria.cards) {
    for (const stile of scheda.styles) {
      const url = typeof stile.media === 'string' ? stile.media : stile.media?.url;
      if (url) nomi.add(url.split('?')[0].replace(/\/+$/, '').split('/').pop());
    }
  }
  return nomi;
}

const sha256 = (file) => createHash('sha256').update(fs.readFileSync(file)).digest('hex');

// Scrive indice.json con i file indicati (in ordine alfabetico).
export function scriviIndice(destinazione, nomi) {
  const file = [...nomi].sort().map((nome) => ({ nome, dimensione: fs.statSync(path.join(destinazione, nome)).size, sha256: sha256(path.join(destinazione, nome)) }));
  fs.writeFileSync(path.join(destinazione, 'indice.json'), JSON.stringify({ file }, null, 2) + '\n');
  return file;
}

// Video che mancano (o non corrispondono all'indice). Senza indice.json la galleria non è completa.
export function mancano(destinazione, libreria) {
  const attesi = [...nomiAttesi(libreria)].sort();
  let indice;
  try {
    indice = new Map(JSON.parse(fs.readFileSync(path.join(destinazione, 'indice.json'), 'utf8')).file.map((f) => [f.nome, f]));
  } catch {
    return attesi;
  }
  return attesi.filter((nome) => {
    try {
      return fs.statSync(path.join(destinazione, nome)).size !== indice.get(nome)?.dimensione;
    } catch {
      return true;
    }
  });
}

// ───────────── esecutori veri (nei test sono finti) ─────────────
function ghVero(argomenti) {
  return new Promise((resolve, reject) => {
    execFile('gh', argomenti, { maxBuffer: 64 * 1024 * 1024 }, (errore, stdout, stderr) => {
      if (errore) reject(new Error(`gh ${argomenti.slice(0, 2).join(' ')}: ${(stderr || errore.message).trim()}`));
      else resolve(stdout);
    });
  });
}

// Scompatta con tar (su Mac e su Windows 10 o più: tar.exe di System32).
function estraiVero({ archivio, destinazione }) {
  fs.mkdirSync(destinazione, { recursive: true });
  const tar = process.platform === 'win32' ? path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe') : 'tar';
  return new Promise((resolve, reject) => {
    execFile(tar, ['-xf', archivio, '-C', destinazione], (errore, _o, stderr) => (errore ? reject(new Error(`non riesco a scompattare ${path.basename(archivio)}: ${stderr.trim()}`)) : resolve()));
  });
}

function mp4Ricorsivi(cartella) {
  const trovati = [];
  for (const voce of fs.readdirSync(cartella, { withFileTypes: true })) {
    const percorso = path.join(cartella, voce.name);
    if (voce.isDirectory()) trovati.push(...mp4Ricorsivi(percorso));
    else if (voce.name.endsWith('.mp4')) trovati.push(percorso);
  }
  return trovati;
}

const dimensioneTotale = (destinazione, file) => file.reduce((somma, f) => somma + f.dimensione, 0);

// ───────────── sorgente: l'autore ─────────────
export async function scaricaDalAutore({ destinazione, libreria, gh = ghVero, estrai = estraiVero, log = console.log, repo = REPO_AUTORE }) {
  fs.mkdirSync(destinazione, { recursive: true });
  const attesi = nomiAttesi(libreria);
  const { assets } = JSON.parse(await gh(['release', 'view', 'gallery-media', '--repo', repo, '--json', 'assets']));
  const zip = assets.find((a) => a.name === ZIP);
  const nelloZip = new Set();
  let nonUsati = 0;
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'osvideopromo-galleria-'));
  try {
    if (zip) {
      log(`Scarico ${ZIP} (qualche minuto)…`);
      await gh(['release', 'download', 'gallery-media', '--repo', repo, '--dir', temp, '--pattern', ZIP]);
      const estratti = path.join(temp, 'zip');
      fs.mkdirSync(estratti);
      await estrai({ archivio: path.join(temp, ZIP), destinazione: estratti });
      for (const file of mp4Ricorsivi(estratti)) {
        const nome = path.basename(file);
        if (!attesi.has(nome)) { nonUsati += 1; continue; }
        fs.copyFileSync(file, path.join(destinazione, nome));
        nelloZip.add(nome);
      }
    }
    const candidati = assets.filter((a) => a.name.endsWith('.mp4') && attesi.has(a.name));
    // Le date ISO 8601 in UTC si confrontano come testo.
    const presi = candidati.filter((a) => !zip || a.updatedAt > zip.updatedAt || !nelloZip.has(a.name));
    const ignorati = candidati.length - presi.length;
    if (presi.length) {
      log(`Scarico ${presi.length} video singoli…`);
      const singoli = path.join(temp, 'singoli');
      fs.mkdirSync(singoli);
      const argomenti = ['release', 'download', 'gallery-media', '--repo', repo, '--dir', singoli, '--clobber'];
      for (const a of presi) argomenti.push('--pattern', a.name);
      await gh(argomenti);
      for (const a of presi) fs.copyFileSync(path.join(singoli, a.name), path.join(destinazione, a.name));
    }
    const mancanti = [...attesi].filter((n) => !fs.existsSync(path.join(destinazione, n)));
    if (mancanti.length) log(`Attenzione: ${mancanti.length} video mancanti nella release (${mancanti.slice(0, 5).join(', ')}…)`);
    const file = scriviIndice(destinazione, [...attesi].filter((n) => fs.existsSync(path.join(destinazione, n))));
    return {
      dalloZip: nelloZip.size,
      singoli: presi.length,
      sostituiti: presi.filter((a) => nelloZip.has(a.name)).length,
      ignorati,
      nonUsati,
      file: file.length,
      byte: dimensioneTotale(destinazione, file),
    };
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

// ───────────── sorgente: la nostra release ─────────────
// Tempi massimi dei download (una rete bloccata non lascia lo strumento appeso): l'indice è piccolo, lo zip ~300 MB.
const SECONDI_INDICE = 60;
const SECONDI_ZIP = 30 * 60;
const conTempo = (secondi) => ({ signal: AbortSignal.timeout(secondi * 1000) });

async function scaricaFile(fetchFn, url, destinazione) {
  const risposta = await fetchFn(url, conTempo(SECONDI_ZIP));
  if (!risposta.ok) throw new Error(`HTTP ${risposta.status}`);
  if (risposta.body) await pipeline(Readable.fromWeb(risposta.body), fs.createWriteStream(destinazione));
  else fs.writeFileSync(destinazione, Buffer.from(await risposta.arrayBuffer()));
}

export async function scaricaDaNostra({ destinazione, fetch: fetchFn = globalThis.fetch, estrai = estraiVero, log = console.log, base = BASE_NOSTRA }) {
  let indice;
  try {
    const risposta = await fetchFn(`${base}indice.json`, conTempo(SECONDI_INDICE));
    if (!risposta.ok) throw new Error(`HTTP ${risposta.status}`);
    indice = JSON.parse(await risposta.text()).file;
  } catch {
    throw new NonPubblicata();
  }
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'osvideopromo-galleria-'));
  try {
    log(`Scarico ${ZIP} (circa 300 MB, qualche minuto)…`);
    try {
      await scaricaFile(fetchFn, `${base}${ZIP}`, path.join(temp, ZIP));
    } catch (e) {
      if (e?.name === 'TimeoutError') throw new Error(`download della galleria non riuscito: nessuna risposta in ${SECONDI_ZIP / 60} minuti. Controlla la connessione e riprova`);
      throw new NonPubblicata();
    }
    const estratti = path.join(temp, 'zip');
    fs.mkdirSync(estratti);
    await estrai({ archivio: path.join(temp, ZIP), destinazione: estratti });
    const trovati = new Map(mp4Ricorsivi(estratti).map((f) => [path.basename(f), f]));
    for (const voce of indice) {
      const file = trovati.get(voce.nome);
      if (!file || fs.statSync(file).size !== voce.dimensione || sha256(file) !== voce.sha256) {
        throw new Error(`il file ${voce.nome} scaricato non corrisponde all'indice: riprova più tardi`);
      }
    }
    fs.mkdirSync(destinazione, { recursive: true });
    for (const voce of indice) fs.copyFileSync(trovati.get(voce.nome), path.join(destinazione, voce.nome));
    fs.writeFileSync(path.join(destinazione, 'indice.json'), JSON.stringify({ file: indice }, null, 2) + '\n');
    return { file: indice.length, byte: dimensioneTotale(destinazione, indice) };
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

export class NonPubblicata extends Error {
  constructor() {
    super(MESSAGGIO_NON_PUBBLICATA);
  }
}

// ───────────── riga di comando ─────────────
export async function principale(argomenti, { libreria, destinazione = CARTELLA_MEDIA, out = console.log, err = console.error, ...esecutori } = {}) {
  const i = argomenti.indexOf('--sorgente');
  const sorgente = i >= 0 ? argomenti[i + 1] : 'nostra';
  if (!['autore', 'nostra'].includes(sorgente)) {
    err('Uso: node galleria/scarica.mjs [--sorgente autore|nostra]');
    return 2;
  }
  try {
    const mb = (b) => (b / 1e6).toFixed(0);
    if (sorgente === 'nostra') {
      const r = await scaricaDaNostra({ destinazione, log: out, fetch: esecutori.fetch, estrai: esecutori.estrai });
      out(`Fatto: ${r.file} anteprime (${mb(r.byte)} MB) in ${destinazione}`);
    } else {
      const r = await scaricaDalAutore({ destinazione, libreria: libreria ?? leggiLibreria(), log: out, gh: esecutori.gh, estrai: esecutori.estrai });
      out(`Fatto: ${r.file} anteprime (${mb(r.byte)} MB) in ${destinazione}`);
      out(`Dallo zip ${r.dalloZip}, singoli ${r.singoli} (di cui ${r.sostituiti} al posto di quelli dello zip), singoli vecchi ignorati ${r.ignorati}, video dello zip non usati ${r.nonUsati}`);
    }
    return 0;
  } catch (e) {
    if (e instanceof NonPubblicata) err(MESSAGGIO_NON_PUBBLICATA);
    else err(`ERRORE: ${e.message}`);
    return 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await principale(process.argv.slice(2));
}
