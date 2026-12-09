// Analisi del ritmo del brano scelto: battiti e colpi di batteria, per tagliare le scene sul battito.
// Uso: node ritmo.mjs <nome> <id del brano | file audio>
//   id del brano: quello del catalogo di os-engine (per esempio bgm/house-vibez) o di suoni-extra.json;
//   file audio: un percorso (assoluto, o relativo alla cartella di lavoro).
// Scrive video/<nome>/audio/ritmo.json:
//   { bpm, fase, battiti: [s], colpi: { kick: [s], snare: [s], hihat: [s] }, origine: "librosa" | "catalogo",
//     brano: { id } | { file }, inizio: s, battitiCassa?: [s] }
// battitiCassa (solo se ci sono i kick): per ogni battito, il colpo di cassa vero più vicino entro 4,5 fotogrammi (e un terzo
// di battito, lontano dal mezzo battito), o il battito stesso. La griglia di librosa è regolare, la cassa no: nei brani prova (cat-walk) i colpi forti di inizio
// frase cadono ~3 fotogrammi dopo la griglia e gli altri sopra. I tagli si fanno su battitiCassa; se qualche battito
// si sposta di 2 fotogrammi o più, un AVVISO lo dice.
// e mette i battiti (secondi) in piano.json, «musica.battiti»: monta-audio.mjs vi aggancia i tagli delle scene.
// «brano» e «inizio» dicono per quale musica valgono i battiti: render.mjs avvisa e monta-audio.mjs si ferma se
// piano.musica non è più quella.
// Se piano.musica è un altro brano, il piano passa al brano analizzato (volume e il resto restano) e «inizio» si toglie
// (era un secondo del brano vecchio), con un AVVISO: così musica e battiti sono sempre dello stesso brano.
// Con uv (scaricato da prepara.mjs) l'analisi la fa librosa (ritmo.py). Senza uv, o se l'analisi non riesce, si usano i
// bpm del catalogo: battiti a passo fisso dall'istante 0, nessun colpo di batteria, e un avviso. Un brano senza bpm
// e senza uv non ha ritmo: errore.
// Tutti gli istanti sono secondi in virgola mobile; la conversione in fotogrammi la fa chi li usa.
// Se piano.musica.inizio c'è (la musica parte da quel secondo del brano), gli istanti sono già nel tempo del video.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cartellaSuoni, elencoSuoni, percorsoSuono, scaricaSuoni } from 'os-engine/suoni';
import { RADICE, branoDellaMusica, cartellaVideo, durataAudio, esci, ffmpeg, leggiJson, nomeBrano, scriviJson, stessoBrano } from './_comune.mjs';
import { suoniExtra } from './suoni.mjs';
import { percorsoUv } from './uv.mjs';

const AVVISO_SENZA_UV = 'analisi del ritmo non disponibile: uso i bpm del catalogo (battiti a passo fisso dall\'inizio del brano, senza colpi di batteria)';
const ERRORE_SENZA_BPM = 'Ritmo non disponibile per questo brano: scegline uno ritmato del catalogo';
const MINUTI_MASSIMI_UV = 10; // il primo lancio può scaricare librosa
const arrotonda = (n) => Number(n.toFixed(4));

// ───────────── brano ─────────────

// → { file, bpm (del catalogo, se c'è), id (se è un id) }
async function trovaBrano(brano) {
  const voce = elencoSuoni().find((s) => s.id === brano) ?? suoniExtra().find((s) => s.id === brano);
  if (voce) {
    if (voce.tipo === 'effetto') esci(`${brano} è un effetto, non un brano`);
    if (elencoSuoni().some((s) => s.id === brano)) {
      try {
        return { file: percorsoSuono(brano), bpm: voce.bpm, id: brano };
      } catch (e) {
        esci(e.message);
      }
    }
    const file = path.join(cartellaSuoni(), ...brano.split('/')) + '.mp3';
    if (!fs.existsSync(file)) {
      const esito = await scaricaSuoni({ suoni: [voce] });
      if (esito.mancanti.length) esci(`brano ${brano} non scaricato: ${esito.mancanti[0].errore}`);
    }
    return { file, bpm: voce.bpm, id: brano };
  }
  const file = path.resolve(RADICE, brano);
  if (!fs.existsSync(file)) esci(`brano sconosciuto: ${brano} (un id del catalogo, per esempio bgm/house-vibez, oppure un file audio)`);
  return { file, bpm: undefined, id: undefined };
}

// ───────────── analisi con librosa ─────────────

// librosa legge file di ogni formato solo se c'è un decodificatore: si passa un WAV mono a 22,05 kHz ricavato con l'FFmpeg di os-engine.
function analizzaConLibrosa(uv, file, dirAudio) {
  const wav = path.join(dirAudio, 'ritmo-provvisorio.wav');
  try {
    ffmpeg(['-i', file, '-ac', '1', '-ar', '22050', '-c:a', 'pcm_s16le', wav]);
    // --no-build: solo pacchetti già compilati (sui Mac Intel le ultime numba/llvmlite andrebbero compilate e fallirebbe)
    const r = spawnSync(uv, ['run', '--no-build', '--python', '3.11', '--with', 'librosa', '--with', 'scipy', 'python', path.join(path.dirname(fileURLToPath(import.meta.url)), 'ritmo.py'), wav], {
      cwd: RADICE,
      encoding: 'utf8',
      timeout: MINUTI_MASSIMI_UV * 60_000,
      maxBuffer: 64 * 1024 * 1024,
    });
    if (r.error || r.status !== 0) return { errore: (r.error?.message ?? r.stderr ?? '').trim().split('\n').at(-1) || `uv uscito con codice ${r.status}` };
    const riga = r.stdout.split('\n').findLast((l) => l.startsWith('{'));
    const dati = JSON.parse(riga ?? '');
    if (!(dati.bpm > 0) || !Array.isArray(dati.battiti) || !dati.battiti.length || !dati.colpi) return { errore: 'risposta dell\'analisi incompleta' };
    return { dati };
  } catch (e) {
    return { errore: e.message };
  } finally {
    fs.rmSync(wav, { force: true });
  }
}

// ───────────── ripiego sui bpm del catalogo ─────────────

function dalCatalogo(file, bpm) {
  const passo = 60 / bpm;
  const durata = durataAudio(file);
  const battiti = [];
  for (let n = 0; n * passo < durata; n++) battiti.push(arrotonda(n * passo));
  return { bpm, fase: 0, battiti, colpi: { kick: [], snare: [], hihat: [] } };
}

// ───────────── programma ─────────────

const [nome, brano] = process.argv.slice(2);
if (!nome || !brano) esci('uso: node strumenti/ritmo.mjs <nome> <id del brano | file audio>');
const dir = cartellaVideo(nome);
const filePiano = path.join(dir, 'piano.json');
const piano = leggiJson(filePiano);
const { file, bpm, id } = await trovaBrano(brano);
const analizzato = id ? { id } : { file };
const precedente = branoDellaMusica(piano.musica, dir);
if (precedente && !stessoBrano(precedente, analizzato)) {
  const { id: _id, file: _file, inizio: vecchioInizio, battiti: _battiti, ...resto } = typeof piano.musica === 'object' ? piano.musica : {};
  piano.musica = { ...resto, ...analizzato };
  console.log(`AVVISO: il piano aveva la musica ${nomeBrano(precedente)}: ora è ${nomeBrano(analizzato)}, il brano analizzato${vecchioInizio ? `; «inizio» (${vecchioInizio} s del brano vecchio) tolto: se serve, rimettilo in piano.musica e rilancia ritmo.mjs` : ''}`);
}
const dirAudio = path.join(dir, 'audio');
fs.mkdirSync(dirAudio, { recursive: true });

let ritmo;
const uv = percorsoUv(RADICE);
if (uv) {
  const r = analizzaConLibrosa(uv, file, dirAudio);
  if (r.dati) ritmo = { ...r.dati, origine: 'librosa' };
  else console.log(`AVVISO: l'analisi con librosa non è riuscita (${r.errore}); uso i bpm del catalogo`);
} else {
  console.log(`AVVISO: ${AVVISO_SENZA_UV}`);
}
if (!ritmo) {
  if (!(bpm > 0)) esci(ERRORE_SENZA_BPM);
  ritmo = { ...dalCatalogo(file, bpm), origine: 'catalogo' };
}

// Per ogni battito, il kick più vicino entro `tolleranza` secondi, altrimenti il battito (secondi, 4 decimali).
function battitiSullaCassa(battiti, kick, tolleranza) {
  return battiti.map((b) => {
    let vicino = null;
    for (const k of kick) if (Math.abs(k - b) <= tolleranza && (vicino === null || Math.abs(k - b) < Math.abs(vicino - b))) vicino = k;
    return arrotonda(vicino ?? b);
  });
}

// musica.inizio (secondi del brano da cui parte la musica, vedi suoni.mjs): gli istanti passano al tempo del video,
// cioè meno inizio, e quelli prima dell'inizio si tolgono. Così beatF(n) e i tagli restano sul battito vero.
const inizio = piano.musica?.inizio ?? 0;
ritmo = { ...ritmo, brano: analizzato, inizio };
if (inizio > 0) {
  const sposta = (elenco) => elenco.map((t) => arrotonda(t - inizio)).filter((t) => t >= 0);
  const periodo = 60 / ritmo.bpm;
  ritmo = {
    ...ritmo,
    fase: arrotonda((((ritmo.fase - inizio) % periodo) + periodo) % periodo),
    battiti: sposta(ritmo.battiti),
    colpi: Object.fromEntries(Object.entries(ritmo.colpi).map(([k, v]) => [k, sposta(v)])),
  };
}

if (ritmo.colpi.kick.length) {
  ritmo.battitiCassa = battitiSullaCassa(ritmo.battiti, ritmo.colpi.kick, Math.min(4.5 / 30, 60 / ritmo.bpm / 3));
  const spostati = ritmo.battiti.map((b, i) => Math.round((ritmo.battitiCassa[i] - b) * 30)).filter((d) => Math.abs(d) >= 2);
  if (spostati.length) {
    const max = spostati.reduce((a, d) => (Math.abs(d) > Math.abs(a) ? d : a));
    console.log(`AVVISO: in ${spostati.length} battiti su ${ritmo.battiti.length} la cassa vera è a 2 o più fotogrammi dalla griglia (fino a ${max > 0 ? '+' : ''}${max}): i tagli vanno su battitiCassa di ritmo.json, non sulla griglia`);
  }
}

scriviJson(path.join(dirAudio, 'ritmo.json'), ritmo);
// la musica del piano resta com'è (id, volume…): si aggiungono solo i battiti; se il piano non ha ancora musica, è questo brano
piano.musica = { ...(typeof piano.musica === 'object' && piano.musica ? piano.musica : analizzato), battiti: ritmo.battiti };
scriviJson(filePiano, piano);

console.log(`Ritmo: ${ritmo.bpm} bpm, ${ritmo.battiti.length} battiti${ritmo.colpi.kick.length ? `, ${ritmo.colpi.kick.length} kick` : ''} (${ritmo.origine}) → ${path.relative(RADICE, path.join(dirAudio, 'ritmo.json')).split(path.sep).join('/')}`);
