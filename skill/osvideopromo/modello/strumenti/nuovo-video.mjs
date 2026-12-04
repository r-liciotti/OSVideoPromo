// Crea un video nuovo: video/<nome>/ con piano.json, src/ (le scene), public/ (schermate, audio) e out/ (uscite).
// Uso: node nuovo-video.mjs <nome> [--modello inkpress|vuoto] [--voce]
//   --modello vuoto (predefinito): progetto da zero, per la creazione autonoma o insieme.
//   --modello inkpress: copia il modello Ink Press (tempi fissi sul battito, senza voce).
//   --voce: il video ha una voce narrante HeyGen (solo con il modello vuoto).
import fs from 'node:fs';
import path from 'node:path';
import { NOME_PROVA, RADICE, cartellaVideo, esci, scriviJson } from './_comune.mjs';

const MODELLI = ['vuoto', 'inkpress'];
const RIFIUTO_VOCE_INKPRESS = 'Il modello Ink Press ha tempi fissi sul battito e non prevede la voce: usa la creazione autonoma o insieme';

const args = process.argv.slice(2);
const nome = args[0]?.startsWith('--') ? undefined : args[0];
const iModello = args.indexOf('--modello');
const modello = iModello >= 0 ? args[iModello + 1] : 'vuoto';
const voce = args.includes('--voce');

if (nome === NOME_PROVA) esci(`«${NOME_PROVA}» è un nome riservato al video di prova: scegline un altro`);
const dir = cartellaVideo(nome);
if (!MODELLI.includes(modello)) esci(`modello "${modello ?? ''}" non valido (${MODELLI.join(' o ')})`);
if (modello === 'inkpress' && voce) esci(RIFIUTO_VOCE_INKPRESS);
if (fs.existsSync(dir)) esci(`il video ${nome} esiste già (${path.relative(RADICE, dir).split(path.sep).join('/')})`);

if (modello === 'inkpress') {
  const sorgente = path.join(RADICE, 'inkpress');
  if (!fs.existsSync(sorgente)) esci('il modello Ink Press non è installato nella cartella di lavoro: rilancia prepara.mjs');
  fs.cpSync(sorgente, dir, { recursive: true });
}
for (const d of ['src', 'public', 'out']) fs.mkdirSync(path.join(dir, d), { recursive: true });
// il piano del modello (se c'è) tiene i suoi campi; nome, modello e voce li decide questo comando
const filePiano = path.join(dir, 'piano.json');
const base = fs.existsSync(filePiano) ? JSON.parse(fs.readFileSync(filePiano, 'utf8')) : {};
scriviJson(filePiano, { nome, modello, voce, scene: [], ...base, ...{ nome, modello, voce } });
console.log(`Video creato: ${path.relative(RADICE, dir).split(path.sep).join('/')} (modello ${modello}${voce ? ', con voce' : ''})`);
