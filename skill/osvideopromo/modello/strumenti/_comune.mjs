// Funzioni condivise dagli strumenti della skill. Solo Node (niente bash né Python): girano uguali su Mac e Windows.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { durataAudio as durataAudioMotore, ffmpeg as ffmpegMotore } from 'os-engine/ffmpeg';

export const FPS = 30;

// cartella di lavoro = la cartella che contiene strumenti/ (il modello della skill vi è copiato da prepara.mjs)
export const RADICE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Un video è la cartella video/<nome>/ (piano.json, src/, public/, out/). Nome: minuscole, numeri e trattini.
export const NOME = /^[a-z0-9][a-z0-9-]*$/;

// «prova» è il video di prova della preparazione (<cartella di lavoro>/prova, `render.mjs prova`): non è un nome di video.
export const NOME_PROVA = 'prova';

export const cartellaVideo = (nome) => {
  if (!nome || !NOME.test(nome)) esci(`nome del video non valido: "${nome ?? ''}" (solo minuscole, numeri e trattini)`);
  return path.join(RADICE, 'video', nome);
};

// Cartella del video indicato a riga di comando: «prova» è il video di prova, gli altri stanno in video/.
export const cartellaDaNome = (nome) => (nome === NOME_PROVA ? path.join(RADICE, NOME_PROVA) : cartellaVideo(nome));

export const leggiJson = (file) => {
  if (!fs.existsSync(file)) esci(`manca il file ${path.relative(RADICE, file)}`);
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    esci(`JSON non valido in ${path.relative(RADICE, file)}: ${e.message}`);
  }
};

export const scriviJson = (file, dati) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(dati, null, 2) + '\n');
};

// Errore per chi usa lo strumento: una riga «ERRORE: …» (prepara.mjs la mostra così com'è) e codice 1.
export function esci(msg) {
  console.error(`ERRORE: ${msg}`);
  process.exit(1);
}

// FFmpeg/FFprobe LGPL di os-engine (cartella degli strumenti, `npx os-engine-strumenti`), mai quello del sistema.
// ffmpeg(args): `-hide_banner -v error -y` più gli argomenti; restituisce lo stdout, lancia l'errore se FFmpeg fallisce.
export const ffmpeg = (args) => ffmpegMotore(args);
// durata in secondi di un file audio; lancia un errore leggibile se non si legge
export const durataAudio = (file) => {
  try {
    return durataAudioMotore(file);
  } catch (e) {
    throw new Error(`durata non leggibile per ${path.basename(file)}: ${e.stderr?.toString().trim() || e.message}`);
  }
};

// ───────────── Ingresso del render ─────────────
// La traccia audio del video (suoni.mjs la scrive, la composizione la suona): percorso dentro public/.
export const TRACCIA = 'audio/traccia.wav';

// Durata del video in fotogrammi: timeline.json (video con voce: totale), altrimenti piano.json «durataFrame»
// (fotogrammi esatti), altrimenti piano.json «durata» (secondi).
export function durataVideo(dir) {
  const fileTimeline = path.join(dir, 'timeline.json');
  if (fs.existsSync(fileTimeline)) {
    const { totale } = leggiJson(fileTimeline);
    if (!Number.isInteger(totale) || totale <= 0) esci('timeline.json: «totale» deve essere un numero intero di fotogrammi maggiore di zero');
    return totale;
  }
  const { durata, durataFrame } = leggiJson(path.join(dir, 'piano.json'));
  // «durataFrame» (fotogrammi esatti, per esempio i 1085 del modello Ink Press) vale più di «durata» (secondi)
  if (durataFrame !== undefined) {
    if (!Number.isInteger(durataFrame) || durataFrame < 1) {
      esci(`piano.json: «durataFrame» deve essere un numero intero di fotogrammi da 1 in su (trovato ${JSON.stringify(durataFrame)})`);
    }
    return durataFrame;
  }
  if (typeof durata !== 'number' || !(durata > 0)) {
    esci('manca la durata del video: scrivi «durata» (in secondi) in piano.json, oppure monta la voce (timeline.json)');
  }
  return Math.round(durata * FPS);
}

// Scrive l'ingresso del render del video, <dir>/out/ingresso.ts: importa src/index.ts della cartella di lavoro e il
// componente del video (<dir>/src/Video.tsx). Lo stesso contenuto per render e fotogrammi: due strumenti sullo stesso
// video non si riscrivono il file a vicenda. → { ingresso (percorso), testo, durata, publicDir }
export function preparaIngresso(dir) {
  if (!fs.existsSync(path.join(dir, 'src', 'Video.tsx'))) {
    esci(`manca ${path.relative(RADICE, path.join(dir, 'src', 'Video.tsx')).split(path.sep).join('/')}: è il componente del video (export const Video)`);
  }
  const durata = durataVideo(dir);
  const publicDir = path.join(dir, 'public');
  fs.mkdirSync(publicDir, { recursive: true });
  const audio = fs.existsSync(path.join(publicDir, ...TRACCIA.split('/'))) ? TRACCIA : null;
  const ingresso = path.join(dir, 'out', 'ingresso.ts');
  const rel = (p) => {
    const r = path.relative(path.dirname(ingresso), p).split(path.sep).join('/');
    return r.startsWith('.') ? r : `./${r}`;
  };
  const testo = `// GENERATO da strumenti/render.mjs e fotogrammi.mjs: non modificare a mano.
import { registraVideo } from '${rel(path.join(RADICE, 'src', 'index'))}';
import { Video } from '${rel(path.join(dir, 'src', 'Video'))}';

registraVideo(Video, ${JSON.stringify({ durata, fps: FPS, audio })});
`;
  fs.mkdirSync(path.dirname(ingresso), { recursive: true });
  const attuale = fs.existsSync(ingresso) ? fs.readFileSync(ingresso, 'utf8') : null;
  if (attuale !== testo) {
    // scrittura atomica: un altro strumento che compila nello stesso momento non legge un file a metà
    const provvisorio = `${ingresso}.${process.pid}.tmp`;
    fs.writeFileSync(provvisorio, testo);
    fs.renameSync(provvisorio, ingresso);
  }
  return { ingresso, testo, durata, publicDir };
}
