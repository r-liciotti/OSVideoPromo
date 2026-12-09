#!/usr/bin/env node
// Controllo dei dati personali nel testo di una pagina, per il modo «browser dell'utente» (references/cattura.md, §6),
// dove le schermate non passano da cattura.mjs. Stesse ricerche di cattura.mjs (dati-personali.mjs): email, telefoni
// italiani, IBAN e codici fiscali.
// Uso:
//   node strumenti/controlla-testo.mjs <<'FINE_TESTO'
//   …testo della pagina (get_page_text di Claude in Chrome)…
//   FINE_TESTO
//   node strumenti/controlla-testo.mjs <file di testo>
//   node strumenti/controlla-testo.mjs --immagine <schermata.png>
// Con --immagine (solo Mac) il testo si legge dalla schermata con il riconoscimento del testo di macOS (Vision, sul
// computer, niente rete). Serve quando get_page_text non vede la pagina: le app incorporate nell'admin di Shopify
// stanno in un riquadro di un altro dominio e get_page_text risponde «No text content found». Si usa sulla schermata
// grezza appena scattata (out/grezze/…), prima della pulizia.
// Uscita: «Nessun dato personale trovato.» e codice 0, oppure una riga «DA CONTROLLARE: <tipo> <dato mascherato>»
// per ogni dato trovato e codice 2. Il dato non si ripete per intero. In errore: «ERRORE: …» e codice 1.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { esci } from './_comune.mjs';
import { mascherato, trovaDatiSensibili } from './dati-personali.mjs';

const OCR = `import Foundation
import Vision
import AppKit
let url = URL(fileURLWithPath: CommandLine.arguments[1])
guard let img = NSImage(contentsOf: url), let cg = img.cgImage(forProposedRect: nil, context: nil, hints: nil) else {
  FileHandle.standardError.write("immagine non leggibile\\n".data(using: .utf8)!)
  exit(1)
}
let richiesta = VNRecognizeTextRequest()
richiesta.recognitionLevel = .accurate
richiesta.recognitionLanguages = ["it-IT", "en-US"]
richiesta.usesLanguageCorrection = false
try VNImageRequestHandler(cgImage: cg, options: [:]).perform([richiesta])
for o in richiesta.results ?? [] { if let t = o.topCandidates(1).first { print(t.string) } }
`;

function testoDallImmagine(file) {
  if (process.platform !== 'darwin') esci('--immagine funziona solo sul Mac (riconoscimento del testo di macOS)');
  if (!fs.existsSync(file)) esci(`immagine non trovata: ${file}`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'osvideopromo-ocr-'));
  try {
    const script = path.join(dir, 'ocr.swift');
    fs.writeFileSync(script, OCR);
    const r = spawnSync('swift', [script, path.resolve(file)], { encoding: 'utf8', timeout: 180_000 });
    if (r.error || r.status !== 0) {
      esci(`lettura del testo dall'immagine non riuscita: ${(r.error?.message ?? r.stderr ?? '').trim().split('\n')[0] || 'nessun dettaglio'}. Servono gli strumenti da riga di comando di Xcode (xcode-select --install).`);
    }
    return r.stdout;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const argomenti = process.argv.slice(2);
let testo;
if (argomenti[0] === '--immagine') {
  if (argomenti.length !== 2) esci('uso: node strumenti/controlla-testo.mjs --immagine <schermata.png>');
  testo = testoDallImmagine(argomenti[1]);
} else {
  const [file, ...altri] = argomenti;
  if (altri.length || file?.startsWith('--')) esci('uso: node strumenti/controlla-testo.mjs [file di testo] (senza file legge il testo da stdin) oppure --immagine <schermata.png>');
  try {
    testo = fs.readFileSync(file ?? 0, 'utf8');
  } catch (e) {
    esci(`testo non leggibile: ${e.message}`);
  }
}
const trovati = trovaDatiSensibili(testo);
if (!trovati.length) {
  console.log('Nessun dato personale trovato.');
} else {
  for (const d of trovati) console.log(`DA CONTROLLARE: ${d.tipo} ${mascherato(d.valore)}`);
  process.exitCode = 2;
}
