// Funzioni condivise dagli strumenti della skill. Solo Node (niente bash né Python): girano uguali su Mac e Windows.
import { createHash } from 'node:crypto';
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

// ───────────── Voce HeyGen ─────────────
// Ritmo e pause della voce (come in videocorsi): stima della durata dal copione, e silenzio prima e dopo la voce di
// ogni scena. La durata di una scena con la voce = pausa prima + voce + pausa dopo, a fotogrammi interi.
export const PAROLE_AL_MINUTO = 140;
export const PAUSA_PRIMA = 0.7; // secondi
export const PAUSA_DOPO = 0.4; // secondi
export const MAX_CARATTERI_HEYGEN = 5000; // caratteri al massimo per una chiamata di sintesi vocale

// Fotogrammi interi che contengono `secondi` (per eccesso, senza far salire 99,000000001 a 100).
export const fotogrammiPerEccesso = (secondi) => Math.ceil(Math.round(secondi * FPS * 1000) / 1000);

// Parole del copione: tolte le pause <break …/>, normalizzate come in src/tempi-dati.ts.
export const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
export const paroleCopione = (testo = '') => testo.replace(/<break[^>]*\/>/g, ' ').split(/\s+/).map((w) => ({ grezza: w, n: norm(w) })).filter((w) => w.n);
// Secondi di pausa scritti nel copione con <break time="0.6s"/>.
export const pauseCopione = (testo = '') => [...testo.matchAll(/<break\s+time="([\d.]+)s"\s*\/>/g)].reduce((a, m) => a + parseFloat(m[1]), 0);
// Secondi di voce stimati: parole a 140 al minuto più le pause scritte nel copione.
export const secondiVoceStimati = (testo = '') => (paroleCopione(testo).length / PAROLE_AL_MINUTO) * 60 + pauseCopione(testo);

// Tempi delle parole stimati: la durata della voce si divide in proporzione ai caratteri di ogni parola (più una
// quota fissa per lo spazio). Errore tipico ±0,3–0,5 s su scene di 30–60 s.
export const stimaTempiParole = (testo, durataVoce) => {
  const parole = paroleCopione(testo);
  const pesi = parole.map((w) => w.n.length + 1.5);
  const tot = pesi.reduce((a, b) => a + b, 0) || 1;
  let t = 0;
  return parole.map((w, i) => {
    const start = t;
    t += (pesi[i] / tot) * durataVoce;
    return { parola: w.n, start };
  });
};

// Tempi reali di tutte le parole: allinea al copione l'elenco di HeyGen ([[parola, inizio], …], da word_timestamps).
// Le parole si abbinano in ordine (sottosequenza comune più lunga), così una parola che HeyGen scrive diversa non fa
// slittare le altre; i marcatori come <start> e <end> si scartano (normalizzati diventerebbero le parole «start» ed
// «end»). Le parole rimaste senza tempo si distribuiscono tra le due vicine
// abbinate, in proporzione ai caratteri come nella stima. → { parole: [{ parola, start }], abbinate }
export const allineaTempiParole = (testo, tempi, durataVoce) => {
  const cp = paroleCopione(testo).map((w) => w.n);
  const hg = tempi
    .filter(([p]) => !/^<[^>]*>$/.test(String(p)))
    .map(([p, t]) => [norm(String(p)), Number(t)])
    .filter(([p, t]) => p && Number.isFinite(t));
  const n = cp.length;
  const m = hg.length;
  const L = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--) L[i][j] = cp[i] === hg[j][0] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const reale = new Array(n).fill(null);
  for (let i = 0, j = 0; i < n && j < m; ) {
    if (cp[i] === hg[j][0]) { reale[i] = hg[j][1]; i++; j++; }
    else if (L[i + 1][j] >= L[i][j + 1]) i++;
    else j++;
  }
  // una parola non può iniziare prima della precedente né dopo la fine della voce: quei tempi si scartano
  let ultimo = -Infinity;
  for (let i = 0; i < n; i++) {
    if (reale[i] === null) continue;
    if (reale[i] < ultimo || reale[i] > durataVoce) reale[i] = null;
    else ultimo = reale[i];
  }
  const pesi = cp.map((w) => w.length + 1.5);
  const start = new Array(n);
  for (let i = 0; i < n; ) {
    if (reale[i] !== null) { start[i] = reale[i]; i++; continue; }
    let k = i;
    while (k < n && reale[k] === null) k++;
    // tra l'inizio della parola precedente (o 0) e l'inizio della successiva abbinata (o la fine della voce)
    // stanno la parola precedente e quelle del buco: ognuna occupa il suo peso
    const da = i > 0 ? start[i - 1] : 0;
    const a = k < n ? reale[k] : durataVoce;
    const pesoPrec = i > 0 ? pesi[i - 1] : 0;
    const tot = pesoPrec + pesi.slice(i, k).reduce((x, y) => x + y, 0);
    let acc = pesoPrec;
    for (let q = i; q < k; q++) { start[q] = da + ((a - da) * acc) / (tot || 1); acc += pesi[q]; }
    i = k;
  }
  return { parole: cp.map((parola, i) => ({ parola, start: start[i] })), abbinate: reale.filter((x) => x !== null).length };
};

// Taglio di scena sul battito della musica. fineScena e battiti in fotogrammi. Se un battito cade tra fineScena e
// fineScena + tolleranza (compresi), il taglio va sul primo di questi battiti; altrimenti resta fineScena. Il taglio
// non va mai prima di fineScena (che comprende già voce e pausa dopo): il tempo aggiunto è silenzio.
export function agganciaAlBattito(fineScena, battiti, tolleranza = 4) {
  const vicini = battiti.filter((b) => b >= fineScena && b <= fineScena + tolleranza);
  return vicini.length ? Math.min(...vicini) : fineScena;
}

// ───────────── Musica e ritmo ─────────────
// La musica del piano come { id } o { file } (assoluto: un file relativo si legge dalla cartella del video, come in
// suoni.mjs); null se il piano non ha musica. piano.musica può essere una stringa (id o file), come in suoni.mjs.
export function branoDellaMusica(musica, dir) {
  if (!musica) return null;
  const m = typeof musica === 'string' ? (fs.existsSync(path.resolve(dir, musica)) ? { file: musica } : { id: musica }) : musica;
  if (m.id) return { id: m.id };
  if (m.file) return { file: path.resolve(dir, m.file) };
  return null;
}

// percorso vero di un file (senza collegamenti, per esempio /var → /private/var sul Mac); com'è, se non esiste
const percorsoVero = (f) => {
  try {
    return fs.realpathSync(f);
  } catch {
    return path.resolve(f);
  }
};
export const stessoBrano = (a, b) => Boolean(a && b) && (a.id ? a.id === b.id : Boolean(a.file && b.file) && percorsoVero(a.file) === percorsoVero(b.file));
export const nomeBrano = (b) => b?.id ?? (b?.file ? path.basename(b.file) : 'nessuno');

// Confronta audio/ritmo.json (scritto da ritmo.mjs) con piano.musica: → null se vanno d'accordo (o se manca uno dei
// due), altrimenti il motivo, in una frase. I battiti di ritmo.json valgono solo per quel brano e quell'«inizio».
export function differenzaRitmo(dir, piano) {
  const file = path.join(dir, 'audio', 'ritmo.json');
  const musica = branoDellaMusica(piano.musica, dir);
  if (!musica || !fs.existsSync(file)) return null;
  let ritmo;
  try {
    ritmo = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return 'audio/ritmo.json non è leggibile';
  }
  if (!ritmo.brano) return 'audio/ritmo.json non dice di quale brano sono i battiti';
  if (!stessoBrano(ritmo.brano, musica)) return `i battiti sono del brano ${nomeBrano(ritmo.brano)}, ma piano.musica è ${nomeBrano(musica)}`;
  const inizioPiano = (typeof piano.musica === 'object' ? piano.musica.inizio : 0) ?? 0;
  if ((ritmo.inizio ?? 0) !== inizioPiano) return `musica.inizio è cambiato dopo l'analisi del ritmo (${ritmo.inizio ?? 0} s nell'analisi, ${inizioPiano} s nel piano)`;
  return null;
}

// Frase da mostrare quando i battiti non sono della musica del piano (vedi differenzaRitmo); null se vanno d'accordo.
export function avvisoRitmo(dir, piano, nome) {
  const motivo = differenzaRitmo(dir, piano);
  if (!motivo) return null;
  const brano = branoDellaMusica(piano.musica, dir);
  return `${motivo}: i tagli non cadono più sul battito; rilancia ritmo.mjs ${nome} ${brano.id ?? brano.file}`;
}

// ───────────── Rete ─────────────
// Impronta di un indirizzo (SHA-256, 16 caratteri): si annota al posto dell'indirizzo, che non si scrive nei registri.
export const improntaIndirizzo = (url) => createHash('sha256').update(String(url)).digest('hex').slice(0, 16);

// fetch con un tempo massimo: una rete bloccata non lascia lo strumento appeso. Oltre il tempo, un errore chiaro
// («nessuna risposta in N s»); l'indirizzo non compare mai nel messaggio.
export const SECONDI_RETE = 120;
export async function scaricaConTempo(url, { secondi = SECONDI_RETE, ...opzioni } = {}) {
  try {
    return await fetch(url, { ...opzioni, signal: AbortSignal.timeout(secondi * 1000) });
  } catch (e) {
    if (e.name === 'TimeoutError' || e.name === 'AbortError') throw new Error(`nessuna risposta in ${secondi} s`);
    throw new Error(e.cause?.code ?? e.message);
  }
}
