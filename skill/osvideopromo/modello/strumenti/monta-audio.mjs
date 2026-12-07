// Monta la voce del video e calcola i tempi delle scene (timeline.json): comanda la voce.
// Uso: node monta-audio.mjs <nome> [--prova]
//   normale: usa gli audio HeyGen scaricati (audio/Sxx.* e audio/heygen.json, vedi scarica-audio.mjs)
//   --prova: niente HeyGen, silenzio della durata stimata (140 parole al minuto) per provare scene e tempi in attesa
//            della voce; vale anche per un video senza voce
// Ogni scena = [pausa prima 0,7 s][voce][pausa dopo 0,4 s], a fotogrammi interi, almeno «durataMinima» secondi se il
// piano la chiede. Se audio/ritmo.json non è della musica del piano (altro brano o altro «inizio»), si ferma con un
// errore che chiede di rilanciare ritmo.mjs. Se piano.musica.battiti (secondi) ha un battito entro 4 fotogrammi dopo la fine della scena, il
// taglio va sul battito. Il tempo in più è sempre silenzio: la voce non si stira mai.
// Produce:
//   audio/voce.wav           la voce del video (48 kHz mono), dal fotogramma 0: è la voce che usano suoni.mjs e render.mjs
//   timeline.json            { fps, prova, totale, scene: [{ id, da, durata, voceDa, voceFine, parole: [[parola, frame]],
//                            stimato, abbinate }] }; da e totale in fotogrammi del video, voceDa, voceFine e i frame delle
//                            parole in fotogrammi della scena (locali). render.mjs prende la durata del video da «totale».
//   public/audio/traccia.wav voce con musica ed effetti di piano.json (montaTraccia), come prima di un render
// In errore: una riga «ERRORE: …» e codice 1.
// Adattato da strumenti/monta-audio.mjs di videocorsi: niente sigla, chiusura né avatar; tagli sul battito.
import fs from 'node:fs';
import path from 'node:path';
import {
  FPS, PAUSA_DOPO, PAUSA_PRIMA, agganciaAlBattito, allineaTempiParole, avvisoRitmo, cartellaVideo, esci, ffmpeg, fotogrammiPerEccesso,
  leggiJson, scriviJson, secondiVoceStimati, stimaTempiParole,
} from './_comune.mjs';
import { montaTraccia } from './suoni.mjs';

const args = process.argv.slice(2);
const nome = args[0];
const prova = args.includes('--prova');
const dir = cartellaVideo(nome);
if (!fs.existsSync(dir)) esci(`il video ${nome} non esiste: crealo con nuovo-video.mjs ${nome} --voce`);
const piano = leggiJson(path.join(dir, 'piano.json'));
if (!piano.voce && !prova) {
  esci(`il video ${nome} non ha la voce (piano.json: "voce": false). Per provare i tempi delle scene in silenzio: node strumenti/monta-audio.mjs ${nome} --prova`);
}
if (!Array.isArray(piano.scene) || !piano.scene.length) esci('nessuna scena in piano.json');
for (const [i, s] of piano.scene.entries()) {
  if (!s?.id) esci(`scena ${i + 1}: manca l'id`);
  if (typeof s.testo !== 'string' || !s.testo.trim()) esci(`${s.id}: manca il testo`);
  if (s.durataMinima !== undefined && !(typeof s.durataMinima === 'number' && s.durataMinima > 0)) esci(`${s.id}: durataMinima deve essere un numero di secondi maggiore di zero`);
}
const heygen = prova ? {} : leggiJson(path.join(dir, 'audio', 'heygen.json'));

// i battiti devono essere della musica del piano, con lo stesso «inizio»: altrimenti la voce si taglierebbe sulla
// griglia di un altro brano (o spostata)
const ritmoDiverso = avvisoRitmo(dir, piano, nome);
if (ritmoDiverso) esci(ritmoDiverso);

// battiti della musica (secondi in piano.json) → fotogrammi del video
const battitiSec = piano.musica?.battiti ?? [];
if (!Array.isArray(battitiSec) || battitiSec.some((b) => typeof b !== 'number' || !(b >= 0))) esci('piano.json: musica.battiti deve essere un elenco di secondi');
const battiti = battitiSec.map((b) => Math.round(b * FPS)).sort((a, b) => a - b);

const audio = path.join(dir, 'audio');
const tmp = path.join(audio, 'tmp');
fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(tmp, { recursive: true });
// i pezzi provvisori si tolgono sempre, anche quando lo strumento si ferma con un errore
process.on('exit', () => fs.rmSync(tmp, { recursive: true, force: true }));
const CAMPIONI_PER_FOTOGRAMMA = 48000 / FPS;
const silenzio = (file, frame) => ffmpeg(['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=mono', '-t', (frame / FPS).toFixed(6), '-c:a', 'pcm_s16le', file]);

const pezzi = [];
const scene = [];
let da = 0;
for (const s of piano.scene) {
  const prima = s.pausaPrima ?? PAUSA_PRIMA;
  const dopo = s.pausaDopo ?? PAUSA_DOPO;
  const h = heygen[s.id];
  let voce;
  if (prova) {
    voce = secondiVoceStimati(s.testo);
  } else {
    if (!h?.file || !fs.existsSync(path.join(audio, h.file))) esci(`${s.id}: audio non scaricato (lancia prima scarica-audio.mjs ${nome})`);
    voce = h.durataReale ?? h.duration;
    if (!(voce > 0)) esci(`${s.id}: durata della voce sconosciuta in heygen.json`);
  }
  const voceDa = Math.round(prima * FPS);
  const voceFine = voceDa + fotogrammiPerEccesso(voce);
  // la scena contiene pausa prima + voce + pausa dopo, e almeno durataMinima; poi il taglio va sul battito vicino
  const minima = Math.max(fotogrammiPerEccesso(prima + voce + dopo), voceFine + Math.round(dopo * FPS), s.durataMinima ? fotogrammiPerEccesso(s.durataMinima) : 0);
  const durata = agganciaAlBattito(da + minima, battiti) - da;

  // parole: con i tempi di HeyGen ogni parola ha il suo tempo reale; senza, stima in proporzione ai caratteri
  const tempi = h?.tempi ?? [];
  let stimate;
  let abbinate = null;
  if (tempi.length) {
    ({ parole: stimate, abbinate } = allineaTempiParole(s.testo, tempi, voce));
    if (abbinate / (stimate.length || 1) < 0.8) {
      console.log(`AVVISO: ${s.id}: solo ${abbinate}/${stimate.length} parole del copione trovate nei tempi HeyGen (le altre sono interpolate). Il testo inviato era identico al piano?`);
    }
  } else {
    stimate = stimaTempiParole(s.testo, voce);
  }
  const parole = stimate.map(({ parola, start }) => [parola, voceDa + Math.round(start * FPS)]);

  // audio della scena: silenzio prima, voce così com'è, silenzio fino alla fine della scena
  const file = path.join(tmp, `${s.id}.wav`);
  if (prova) silenzio(file, durata);
  else ffmpeg(['-i', path.join(audio, h.file), '-af', `aresample=48000,adelay=${voceDa * CAMPIONI_PER_FOTOGRAMMA}S:all=1,apad`, '-t', (durata / FPS).toFixed(6), '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', file]);
  pezzi.push(file);

  scene.push({ id: s.id, da, durata, voceDa, voceFine, parole, stimato: abbinate === null, abbinate });
  da += durata;
}
const totale = da;

// voce del video: le scene una dopo l'altra (concat di FFmpeg, percorsi tra apici)
const lista = path.join(tmp, 'lista.txt');
fs.writeFileSync(lista, pezzi.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n'));
ffmpeg(['-f', 'concat', '-safe', '0', '-i', lista, '-c:a', 'pcm_s16le', path.join(audio, 'voce.wav')]);

scriviJson(path.join(dir, 'timeline.json'), { fps: FPS, prova, totale, scene });

// traccia del video: voce con musica ed effetti del piano, lunga quanto il video
try {
  await montaTraccia({ cartella: dir, voce: path.join(audio, 'voce.wav'), musica: piano.musica ?? undefined, effetti: piano.effetti ?? [], durata: totale / FPS });
} catch (e) {
  esci(e.message);
}

const mmss = (f) => `${Math.floor(f / FPS / 60)}:${String(Math.round((f / FPS) % 60)).padStart(2, '0')}`;
console.log(`${prova ? 'PROVA (silenzio stimato)' : 'Voce HeyGen'}: ${scene.length} scene, durata ${mmss(totale)} (${totale} fotogrammi)`);
for (const s of scene) {
  const nota = s.abbinate !== null ? `parole reali ${s.abbinate}/${s.parole.length}` : '(parole stimate)';
  console.log(`  ${s.id}  da ${String(s.da).padStart(6)}  durata ${String(s.durata).padStart(5)}  voce ${s.voceDa}–${s.voceFine}  ${nota}`);
}
