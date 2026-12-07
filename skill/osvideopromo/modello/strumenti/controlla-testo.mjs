#!/usr/bin/env node
// Controllo dei dati personali nel testo di una pagina, per il modo «browser dell'utente» (references/cattura.md, §6),
// dove le schermate non passano da cattura.mjs. Stesse ricerche di cattura.mjs (dati-personali.mjs): email, telefoni
// italiani, IBAN e codici fiscali.
// Uso:
//   node strumenti/controlla-testo.mjs <<'FINE_TESTO'
//   …testo della pagina (get_page_text di Claude in Chrome)…
//   FINE_TESTO
//   node strumenti/controlla-testo.mjs <file di testo>
// Uscita: «Nessun dato personale trovato.» e codice 0, oppure una riga «DA CONTROLLARE: <tipo> <dato mascherato>»
// per ogni dato trovato e codice 2. Il dato non si ripete per intero. In errore: «ERRORE: …» e codice 1.
import fs from 'node:fs';
import { esci } from './_comune.mjs';
import { mascherato, trovaDatiSensibili } from './dati-personali.mjs';

const [file, ...altri] = process.argv.slice(2);
if (altri.length || file?.startsWith('--')) esci('uso: node strumenti/controlla-testo.mjs [file di testo] (senza file legge il testo da stdin)');
let testo;
try {
  testo = fs.readFileSync(file ?? 0, 'utf8');
} catch (e) {
  esci(`testo non leggibile: ${e.message}`);
}
const trovati = trovaDatiSensibili(testo);
if (!trovati.length) {
  console.log('Nessun dato personale trovato.');
} else {
  for (const d of trovati) console.log(`DA CONTROLLARE: ${d.tipo} ${mascherato(d.valore)}`);
  process.exitCode = 2;
}
