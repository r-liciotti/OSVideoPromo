// Render del video con os-engine (o in bozza a metà risoluzione) e anteprima nel browser.
// Uso: node render.mjs <nome> [--bozza] [--anche-senza-musica | --senza-musica] [--senza-cache] [--mbit N]
//      node render.mjs <nome> --studio   → anteprima nel browser (si chiude con Ctrl+C)
//      node render.mjs prova             → video di prova della preparazione: <cartella di lavoro>/.osvideopromo/prova.mp4
// Uscita in video/<nome>/out/: un solo video, <nome>.mp4 (in bozza <nome>-bozza.mp4), con la musica se il piano ce
// l'ha. La versione senza musica (gli effetti restano) solo a richiesta dell'utente:
//   --anche-senza-musica  anche <nome>[-bozza]-senza-musica.mp4, con gli stessi pezzi;
//   --senza-musica        solo <nome>[-bozza]-senza-musica.mp4.
// Prima di ogni render rifà la traccia audio (suoni.mjs) da piano.json: musica ({ id } o { file }), effetti
// ([{ id, frame, volume?, durata? }]) e voce (audio/voce.wav, se c'è).
// Il video si rende a pezzi con una cache in out/<nome>[-bozza].pezzi (vedi pezzi.mjs): un pezzo con la stessa
// impronta non si rifà. --senza-cache rende tutto da capo, senza cache.
// Qualità (Mac): bitrate medio MBIT Mbit/s, 4 salvo --mbit N. Il predefinito di os-engine, 1 Mbit/s, è tarato su slide e
// avatar; una promo è quasi tutta movimento. Misura sulla prova 3 (promo-suggestio-mkt, 30 s, SSIM medio sui fotogrammi
// senza perdite): 1 Mbit/s 4,6 MB, l'albero che ruota impastato (f470 0,987, f500 0,983); 4 Mbit/s 15,6 MB, 0,996 /
// 0,992 e a vista uguale all'originale; 8 Mbit/s 30,6 MB, nessun guadagno (0,997 / 0,993). Su Windows non conta:
// l'encoder lavora a qualità costante. Il bitrate è nell'impronta della cache: cambiarlo rifà i pezzi.
// Se audio/ritmo.json non è della musica del piano (altro brano o altro «inizio»), un AVVISO: rilanciare ritmo.mjs.
// In errore: una riga «ERRORE: …» e codice 1.
import fs from 'node:fs';
import path from 'node:path';
import { avviaAnteprima } from 'os-engine/anteprima';
import { renderVideo } from 'os-engine/render';
import { FPS, NOME_PROVA, RADICE, TRACCIA, avvisoRitmo, cartellaDaNome, durataVideo, esci, leggiJson, preparaIngresso } from './_comune.mjs';
import { pezziVideo } from './pezzi.mjs';
import { montaTraccia } from './suoni.mjs';

const args = process.argv.slice(2);
const nome = args[0];
const prova = nome === NOME_PROVA;
const bozza = args.includes('--bozza');
const senzaCache = args.includes('--senza-cache') || prova;
const soloSenzaMusica = args.includes('--senza-musica');
const ancheSenzaMusica = args.includes('--anche-senza-musica');
const OPZIONI = ['--bozza', '--senza-cache', '--senza-musica', '--anche-senza-musica', '--studio'];
const MBIT = 4;
const iMbit = args.indexOf('--mbit');
const mbit = iMbit < 0 ? MBIT : Number(args[iMbit + 1]);
if (iMbit >= 0 && !(mbit > 0 && mbit <= 50)) esci(`--mbit vuole un numero di Mbit/s fra 0 e 50 (valore: ${args[iMbit + 1] ?? 'mancante'})`);
const sconosciute = args.slice(1).filter((a, i) => !OPZIONI.includes(a) && !(iMbit >= 0 && (i + 1 === iMbit || i + 1 === iMbit + 1)));
if (sconosciute.length) esci(`opzione sconosciuta: ${sconosciute.join(' ')} (uso: render.mjs <nome> [--bozza] [--anche-senza-musica | --senza-musica] [--senza-cache] [--mbit N] [--studio])`);
const relativo = (f) => path.relative(RADICE, f).split(path.sep).join('/');

const dir = cartellaDaNome(nome);
if (!fs.existsSync(dir)) esci(`il video ${nome} non esiste: crealo con nuovo-video.mjs ${nome}`);
const piano = leggiJson(path.join(dir, 'piano.json'));
// battiti di un altro brano o di un altro «inizio»: il video si fa lo stesso, ma i tagli non sono più sul battito
const ritmoDiverso = avvisoRitmo(dir, piano, nome);
if (ritmoDiverso) console.log(`AVVISO: ${ritmoDiverso}`);

// Sorgenti della traccia audio dal piano; null se il video è muto (né voce, né musica, né effetti).
// Senza musica la traccia resta anche se rimane solo silenzio: le due versioni hanno lo stesso ingresso e gli
// stessi pezzi, e la versione senza musica ha comunque l'audio.
function sorgentiAudio({ conMusica }) {
  const voce = path.join(dir, 'audio', 'voce.wav');
  const s = {
    cartella: dir,
    voce: fs.existsSync(voce) ? voce : undefined,
    musica: piano.musica ?? undefined,
    effetti: piano.effetti ?? [],
  };
  if (!s.voce && !s.musica && !s.effetti.length) return null;
  return conMusica ? s : { ...s, musica: undefined };
}

// Rifà (o toglie, se il video è muto) public/audio/traccia.wav, lunga quanto il video.
async function traccia({ conMusica, durata }) {
  const sorgenti = sorgentiAudio({ conMusica });
  if (!sorgenti) {
    fs.rmSync(path.join(dir, 'public', ...TRACCIA.split('/')), { force: true });
    return;
  }
  try {
    await montaTraccia({ ...sorgenti, durata: durata / FPS });
  } catch (e) {
    esci(e.message);
  }
}

if (args.includes('--studio')) {
  // prima la traccia, poi l'ingresso: l'ingresso dice se la traccia c'è
  await traccia({ conMusica: true, durata: durataVideo(dir) });
  const { ingresso, publicDir } = preparaIngresso(dir);
  let anteprima;
  try {
    anteprima = await avviaAnteprima({ ingresso, composizione: 'Video', publicDir });
  } catch (e) {
    esci(`anteprima non avviata: ${e.message}`);
  }
  console.log(`Anteprima del video ${nome}: ${anteprima.url}`);
  console.log('Aprire l\'indirizzo nel browser. Ctrl+C per chiudere.');
  await new Promise((r) => {
    process.once('SIGINT', r);
    process.once('SIGTERM', r);
  });
  await anteprima.chiudi();
  process.exit(0);
}

// Avanzamento su stderr: su un terminale una riga che si aggiorna, altrimenti una riga ogni 10%.
let ultimoPasso = -1;
const stampaAvanzamento = (a) => {
  const testo = `Render ${a.fatti}/${a.totale} fotogrammi (${a.percentuale}%)`;
  if (process.stderr.isTTY) return process.stderr.write(`\r${testo}   `);
  const passo = Math.floor(a.percentuale / 10);
  if (passo === ultimoPasso) return;
  ultimoPasso = passo;
  process.stderr.write(`${testo}\n`);
};

// Un render: video `uscita` con la traccia com'è ora; con la cache dei pezzi `cache` (se c'è).
async function rendi({ uscita, cache }) {
  const { ingresso, testo, durata, publicDir } = preparaIngresso(dir);
  fs.mkdirSync(path.dirname(uscita), { recursive: true });
  ultimoPasso = -1;
  let esito;
  try {
    esito = await renderVideo({
      ingresso,
      composizione: 'Video',
      uscita,
      publicDir,
      ...(bozza ? { scala: 0.5 } : {}),
      mbit,
      ...(cache ? { pezzi: pezziVideo({ radice: RADICE, dir, durata, ingresso: testo }), cache } : {}),
      suAvanzamento: stampaAvanzamento,
    });
  } catch (e) {
    if (process.stderr.isTTY) process.stderr.write('\n');
    fs.rmSync(uscita, { force: true });
    esci(`render non riuscito: ${String(e.message).split('\n')[0]}`);
  }
  if (process.stderr.isTTY) process.stderr.write('\n');
  // i conteggi dei pezzi possono arrivare come numero o come elenco
  const quanti = (v) => (Array.isArray(v) ? v.length : Number(v));
  const notaPezzi = esito.pezzi ? `, pezzi riusati ${quanti(esito.pezzi.riusati)}/${quanti(esito.pezzi.riusati) + quanti(esito.pezzi.rifatti)}` : '';
  console.log(`Video pronto: ${relativo(uscita)} (${esito.fotogrammi} fotogrammi in ${Math.round(esito.secondi)} s${notaPezzi})`);
}

const durata = durataVideo(dir);

if (prova) {
  // video di prova della preparazione: muto, senza cache, nella cartella dello stato
  const uscita = path.join(RADICE, '.osvideopromo', 'prova.mp4');
  await traccia({ conMusica: true, durata });
  await rendi({ uscita });
  process.exit(0);
}

const base = path.join(dir, 'out', `${nome}${bozza ? '-bozza' : ''}`);
// una cartella di cache per bozza e finale (risoluzioni diverse); la versione senza musica usa quella del video
// con la musica: cambia solo l'audio, i pezzi si riusano tutti
const cache = senzaCache ? null : `${base}.pezzi`;
const conMusica = Boolean(piano.musica);

if (!soloSenzaMusica) {
  await traccia({ conMusica: true, durata });
  await rendi({ uscita: `${base}.mp4`, cache });
}
if (conMusica && (soloSenzaMusica || ancheSenzaMusica)) {
  await traccia({ conMusica: false, durata });
  await rendi({ uscita: `${base}-senza-musica.mp4`, cache });
  // la traccia resta quella completa (anteprima, fotogrammi), salvo con --senza-musica
  if (!soloSenzaMusica) await traccia({ conMusica: true, durata });
} else if (soloSenzaMusica || ancheSenzaMusica) {
  console.log('Il piano non ha musica: nessuna versione senza musica da fare.');
}
