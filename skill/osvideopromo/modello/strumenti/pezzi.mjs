// Pezzi del video e loro impronte, per la cache del render di os-engine (renderVideo con `pezzi` e `cache`).
// Un pezzo si rifà solo se la sua impronta è nuova, quindi l'impronta è prudente: nel dubbio cambia.
// In un video promozionale le scene sono codice libero (src/ del video): non si sa quale file disegna quali
// fotogrammi, quindi tutti i pezzi hanno la stessa impronta, fatta di tutto ciò che può cambiare i pixel:
//   codice comune (src/ della cartella di lavoro), package-lock.json, src/ e public/ del video, piano.json senza
//   i campi solo audio (musica, effetti), timeline.json, audio/ritmo.json (i battiti su cui SHOTS taglia) e il testo
//   dell'ingresso (durata, fps, traccia presente).
// Non contano: la traccia audio premixata (public/audio/traccia.wav: l'audio si mixa alla fine, i pezzi hanno
// solo i pixel), le uscite (out/), i file di sistema e le cartelle dei fotogrammi che os-engine crea in public/.
// Così un video rifatto senza cambiare nulla, o cambiando solo l'audio (versione senza musica), riusa tutti i pezzi.
// Giunti: all'inizio di ogni scena di timeline.json (sui tagli), altrimenti ogni PEZZO fotogrammi.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const VERSIONE = 1;
export const PEZZO = 150; // 5 secondi a 30 fps

// File che il sistema operativo lascia nelle cartelle (Finder, Esplora risorse): non cambiano i pixel.
const SPAZZATURA = (nome) => nome === '.DS_Store' || nome === 'Thumbs.db' || nome.startsWith('._');
// Cartelle che os-engine crea in public/ accanto ai video (fotogrammi estratti, anche temporanei, e il loro blocco):
// derivano dal video, che è già nell'impronta. Stessa espressione di os-engine/render/compila.mjs.
const FOTOGRAMMI_MOTORE = /\.frames(-alfa)?(\.parziale-\d+-\d+|\.blocco)?$/;
// Campi di piano.json che cambiano solo l'audio
const SOLO_AUDIO = ['musica', 'effetti'];

// Tutti i file sotto `cartella` (percorsi relativi con "/"), in ordine stabile. Cartella assente: nessun file.
function elencaFile(cartella, escludi = () => false) {
  const trovati = [];
  const visita = (assoluta, relativa) => {
    if (!fs.existsSync(assoluta)) return;
    for (const voce of fs.readdirSync(assoluta, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
      const rel = relativa ? `${relativa}/${voce.name}` : voce.name;
      if (escludi(rel, voce)) continue;
      if (voce.isDirectory()) visita(path.join(assoluta, voce.name), rel);
      else if (voce.isFile() && !SPAZZATURA(voce.name)) trovati.push(rel);
    }
  };
  visita(cartella, '');
  return trovati;
}

// Aggiunge all'hash il contenuto di un file letto a blocchi da 1 MB: un file grande non si carica mai intero in memoria.
const BLOCCO = 1024 * 1024;
export function aggiungiFile(h, file) {
  const fd = fs.openSync(file, 'r');
  try {
    const buf = Buffer.allocUnsafe(BLOCCO);
    let letti;
    while ((letti = fs.readSync(fd, buf, 0, BLOCCO, null)) > 0) h.update(buf.subarray(0, letti));
  } finally {
    fs.closeSync(fd);
  }
  return h;
}

// Impronta di una cartella: percorso relativo + contenuto di ogni file, in ordine.
function hashCartella(cartella, escludi) {
  const h = createHash('sha256');
  for (const rel of elencaFile(cartella, escludi)) {
    h.update(`${rel}\0`);
    aggiungiFile(h, path.join(cartella, rel));
    h.update('\0');
  }
  return h.digest('hex');
}

const leggi = (file) => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null);
const hashFile = (file) => (fs.existsSync(file) ? aggiungiFile(createHash('sha256'), file).digest('hex') : null);

// radice: cartella di lavoro; dir: cartella del video; durata: fotogrammi; ingresso: testo dell'ingresso del render.
// → [{ nome, da, a, impronta }] dal fotogramma 0 a `durata`, senza buchi.
export function pezziVideo({ radice, dir, durata, ingresso }) {
  const piano = leggi(path.join(dir, 'piano.json')) ?? {};
  for (const campo of SOLO_AUDIO) delete piano[campo];
  const timeline = leggi(path.join(dir, 'timeline.json'));
  const impronta = createHash('sha256').update(JSON.stringify({
    v: VERSIONE,
    comune: hashCartella(path.join(radice, 'src')),
    lock: hashFile(path.join(radice, 'package-lock.json')),
    src: hashCartella(path.join(dir, 'src')),
    public: hashCartella(path.join(dir, 'public'), (rel, voce) => rel === 'audio/traccia.wav' || (voce.isDirectory() && FOTOGRAMMI_MOTORE.test(voce.name))),
    piano,
    timeline,
    // battiti dell'analisi del ritmo: senza voce i tagli di SHOTS sono beatF(n) su questi (pipeline.md, fase 3)
    ritmo: hashFile(path.join(dir, 'audio', 'ritmo.json')),
    ingresso,
  })).digest('hex');

  // giunti: inizio delle scene della timeline (dentro il video), altrimenti a passo fisso
  const scene = (timeline?.scene ?? []).filter((s) => Number.isInteger(s.da) && s.da > 0 && s.da < durata);
  let giunti;
  let nomi;
  if (scene.length) {
    giunti = [0, ...scene.map((s) => s.da), durata];
    const prima = timeline.scene.find((s) => s.da === 0);
    nomi = [prima?.id ?? 'inizio', ...scene.map((s) => s.id)];
  } else {
    giunti = [];
    for (let da = 0; da < durata; da += PEZZO) giunti.push(da);
    giunti.push(durata);
    nomi = giunti.slice(0, -1).map((_, i) => `parte-${i + 1}`);
  }
  return nomi.map((nome, i) => ({ nome, da: giunti[i], a: giunti[i + 1], impronta }));
}
