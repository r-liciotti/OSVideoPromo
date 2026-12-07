#!/usr/bin/env node
// Cattura di una finestra del Mac per il modo «browser dell'utente» (references/cattura.md, §6): app dietro un login di
// terzi (Shopify, Google…) che rifiuta i browser automatici. La finestra è il Chrome vero dell'utente, già collegato.
// Uso:
//   node strumenti/finestra.mjs <nome> --titolo "<parte del titolo della scheda>" --file <nome-file.png> [--app "Google Chrome"]
//   node strumenti/finestra.mjs --elenco [--app "Google Chrome"]     finestre aperte di quell'app (id, titolo, misure)
// Trova la finestra con uno script Swift (CGWindowListCopyWindowInfo: app = proprietario, titolo = nome della
// finestra, cioè il titolo della scheda), la scatta con `screencapture -x -o -l <id>` (senza suono, senza ombra,
// anche se Chrome non è davanti) in video/<nome>/out/grezze/<file>, stampa le misure in pixel e la scala.
// Le schermate grezze hanno i dati veri, non mascherati: stanno fuori da public/ (che entra nel video) e si cancellano
// dopo la pulizia (references/cattura.md, §6).
// Se la scala non è 2 (finestra su uno schermo non Retina) avvisa: si sposta la finestra sullo schermo Retina e si rifà.
// Solo Mac. Su Windows: schermate fatte dall'utente (references/cattura.md, §6).
// Il terminale da cui gira Claude deve avere il permesso «Registrazione schermo» (Impostazioni di Sistema → Privacy):
// senza, i titoli delle finestre risultano vuoti e la finestra non si trova.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NOME, RADICE, esci } from './_comune.mjs';

const APP_PREDEFINITA = 'Google Chrome';
const FILE_VALIDO = /^[A-Za-z0-9][A-Za-z0-9._-]*\.png$/;

// Swift: una riga JSON per finestra visibile sullo schermo. Le misure sono in punti (kCGWindowBounds).
const SWIFT = `import CoreGraphics
import Foundation
let opzioni = CGWindowListOption(arrayLiteral: .optionOnScreenOnly, .excludeDesktopElements)
let elenco = CGWindowListCopyWindowInfo(opzioni, kCGNullWindowID) as? [[String: Any]] ?? []
for w in elenco {
  let b = w[kCGWindowBounds as String] as? [String: Any] ?? [:]
  let voce: [String: Any] = [
    "id": w[kCGWindowNumber as String] as? Int ?? 0,
    "app": w[kCGWindowOwnerName as String] as? String ?? "",
    "titolo": w[kCGWindowName as String] as? String ?? "",
    "larghezza": (b["Width"] as? NSNumber)?.doubleValue ?? 0,
    "altezza": (b["Height"] as? NSNumber)?.doubleValue ?? 0,
  ]
  if let dati = try? JSONSerialization.data(withJSONObject: voce), let riga = String(data: dati, encoding: .utf8) { print(riga) }
}
`;

export class ErroreFinestra extends Error {}

// ───────────── parti pure (provate nei test) ─────────────

export function leggiArgomenti(argv) {
  const r = { nome: undefined, titolo: undefined, file: undefined, app: APP_PREDEFINITA, elenco: false };
  const valore = (i, opzione) => {
    const v = argv[i + 1];
    if (v === undefined || v.startsWith('--')) throw new ErroreFinestra(`manca il valore di ${opzione}`);
    return v;
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--elenco') r.elenco = true;
    else if (a === '--titolo') r.titolo = valore(i++, a);
    else if (a === '--file') r.file = valore(i++, a);
    else if (a === '--app') r.app = valore(i++, a);
    else if (a.startsWith('--')) throw new ErroreFinestra(`opzione sconosciuta: ${a}`);
    else if (r.nome === undefined) r.nome = a;
    else throw new ErroreFinestra(`argomento in più: ${a}`);
  }
  if (r.elenco) return r;
  if (!r.nome || !NOME.test(r.nome)) throw new ErroreFinestra(`nome del video non valido: "${r.nome ?? ''}" (solo minuscole, numeri e trattini)`);
  if (!r.titolo) throw new ErroreFinestra('manca --titolo "<parte del titolo della scheda>"');
  if (!r.file) throw new ErroreFinestra('manca --file <nome-file.png>');
  if (!FILE_VALIDO.test(r.file)) throw new ErroreFinestra(`nome di file non valido: ${r.file} (lettere, numeri, . _ -, estensione .png, nessuna cartella)`);
  return r;
}

// Uscita dello script Swift → [{ id, app, titolo, larghezza, altezza }]; le righe che non sono JSON si saltano.
export function leggiFinestre(uscita) {
  const finestre = [];
  for (const riga of uscita.split('\n')) {
    const t = riga.trim();
    if (!t.startsWith('{')) continue;
    try {
      const w = JSON.parse(t);
      if (Number.isInteger(w.id)) finestre.push({ id: w.id, app: String(w.app ?? ''), titolo: String(w.titolo ?? ''), larghezza: Number(w.larghezza) || 0, altezza: Number(w.altezza) || 0 });
    } catch {
      // riga rotta: si salta
    }
  }
  return finestre;
}

// Una sola finestra dell'app con il titolo che contiene `titolo` (senza badare alle maiuscole).
export function scegliFinestra(finestre, { app, titolo }) {
  const cercato = titolo.toLowerCase();
  const trovate = finestre.filter((w) => w.app === app && w.titolo.toLowerCase().includes(cercato));
  if (trovate.length === 0) {
    throw new ErroreFinestra(`nessuna finestra di ${app} con «${titolo}» nel titolo: controlla il titolo della scheda (node strumenti/finestra.mjs --elenco) e che la finestra sia visibile sullo schermo`);
  }
  if (trovate.length > 1) {
    throw new ErroreFinestra(`${trovate.length} finestre di ${app} con «${titolo}» nel titolo (${trovate.map((w) => `«${w.titolo}»`).join(', ')}): usa una parte del titolo più precisa`);
  }
  return trovate[0];
}

// Schermata grezza: video/<nome>/out/grezze/<file>, fuori da public/ (public/ entra nel video e nell'impronta dei pezzi).
export const percorsoGrezza = (cartella, nome, file) => path.join(cartella, 'video', nome, 'out', 'grezze', file);

export const scala = ({ larghezzaPx, larghezzaPunti }) => (larghezzaPunti > 0 ? Math.round((larghezzaPx / larghezzaPunti) * 100) / 100 : 0);

export const avvisoRetina = (s) =>
  s === 2 ? null : `schermo non Retina: la schermata è a ${s}x invece di 2x. Sposta la finestra di Chrome sullo schermo Retina del Mac (in JavaScript devicePixelRatio deve valere 2) e rifai la cattura.`;

export function misurePng(file) {
  const b = fs.readFileSync(file);
  if (b.length < 24 || b.toString('latin1', 12, 16) !== 'IHDR') throw new ErroreFinestra(`non è una PNG: ${file}`);
  return { larghezza: b.readUInt32BE(16), altezza: b.readUInt32BE(20) };
}

// ───────────── Mac ─────────────

function finestreDelMac() {
  const script = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'osvideopromo-finestra-')), 'finestre.swift');
  try {
    fs.writeFileSync(script, SWIFT);
    const r = spawnSync('swift', [script], { encoding: 'utf8', timeout: 90_000 });
    if (r.error || r.status !== 0) {
      throw new ErroreFinestra(`elenco delle finestre non riuscito (swift): ${(r.error?.message ?? r.stderr ?? '').trim().split('\n')[0] || 'nessun dettaglio'}. Servono gli strumenti da riga di comando di Xcode (xcode-select --install).`);
    }
    return leggiFinestre(r.stdout);
  } finally {
    fs.rmSync(path.dirname(script), { recursive: true, force: true });
  }
}

export function scattaFinestra({ cartella = RADICE, nome, titolo, file, app = APP_PREDEFINITA, log = console.log }) {
  const dirVideo = path.join(cartella, 'video', nome);
  if (!fs.existsSync(dirVideo)) throw new ErroreFinestra(`il video ${nome} non esiste: crealo con nuovo-video.mjs ${nome}`);
  const finestra = scegliFinestra(finestreDelMac(), { app, titolo });
  const uscita = percorsoGrezza(cartella, nome, file);
  fs.mkdirSync(path.dirname(uscita), { recursive: true });
  const provvisorio = `${uscita}.parziale.png`;
  const r = spawnSync('screencapture', ['-x', '-o', '-l', String(finestra.id), provvisorio], { encoding: 'utf8' });
  if (r.status !== 0 || !fs.existsSync(provvisorio)) {
    fs.rmSync(provvisorio, { force: true });
    throw new ErroreFinestra(`screencapture non riuscito${r.stderr ? `: ${r.stderr.trim()}` : ''}. Il terminale ha il permesso «Registrazione schermo»?`);
  }
  fs.renameSync(provvisorio, uscita);
  const { larghezza, altezza } = misurePng(uscita);
  const s = scala({ larghezzaPx: larghezza, larghezzaPunti: finestra.larghezza });
  log(`Scattata «${finestra.titolo}»: ${path.relative(cartella, uscita).split(path.sep).join('/')} (${larghezza}×${altezza} px, scala ${s}x)`);
  log('Schermata grezza con i dati veri: pulita e mascherata va in public/textures/live/; questa si cancella dopo la pulizia.');
  const avviso = avvisoRetina(s);
  if (avviso) log(`AVVISO: ${avviso}`);
  return { file: uscita, larghezza, altezza, scala: s };
}

// ───────────── Riga di comando ─────────────

const lanciato = () => {
  try {
    return Boolean(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
};

if (lanciato()) {
  try {
    if (process.platform !== 'darwin') {
      throw new ErroreFinestra('la cattura di una finestra funziona solo sul Mac: su Windows si usano le schermate fatte dall\'utente (references/cattura.md, §6)');
    }
    const a = leggiArgomenti(process.argv.slice(2));
    if (a.elenco) {
      const finestre = finestreDelMac().filter((w) => w.app === a.app);
      if (!finestre.length) console.log(`Nessuna finestra visibile di ${a.app}.`);
      for (const w of finestre) console.log(`${w.id}\t${w.larghezza}×${w.altezza} punti\t${w.titolo || '(titolo non leggibile: manca il permesso «Registrazione schermo»?)'}`);
    } else {
      scattaFinestra(a);
    }
  } catch (e) {
    esci(e?.message ?? String(e));
  }
}
