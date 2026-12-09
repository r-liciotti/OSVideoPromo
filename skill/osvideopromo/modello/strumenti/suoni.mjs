// Traccia audio del video: voce, musica ed effetti mescolati con l'FFmpeg di os-engine in un solo file,
// public/audio/traccia.wav, che la composizione suona con <Audio>. os-engine ignora <Audio volume>: tutti i volumi
// stanno qui, nel mix.
// Effetti e brani: id del catalogo di os-engine (os-engine/suoni: sfx/<categoria>/<nome>, bgm/<nome>, musica/<nome>,
// scaricati da `npx os-engine-strumenti`) oppure di suoni-extra.json nella cartella di lavoro (stesso formato delle
// voci del catalogo: id, tipo, titolo, url, licenza, sha256, durata), scaricati qui al primo uso con scaricaSuoni.
import fs from 'node:fs';
import path from 'node:path';
import { cartellaSuoni, elencoSuoni, percorsoSuono, scaricaSuoni } from 'os-engine/suoni';
import { FPS, RADICE, TRACCIA, durataAudio, ffmpeg } from './_comune.mjs';

// Volumi (0–1) del mix e attenuazione della musica sotto la voce. Valori di partenza, da tarare ascoltando.
// limite: tetto del limitatore finale, 0,89 ≈ −1 dBFS. Con 0,95 (−0,45 dB) la codifica AAC del video faceva
// risalire i picchi sopra 0 dB (+1,0 dB misurati sull'audio decodificato in virgola mobile nella prova di
// Suggestio del 09/12/2026); 1 dB di margine è quello abituale per la codifica con perdita.
export const VOLUMI = { musica: 0.5, effetto: 1, limite: 0.89 };
export const SOTTO_VOCE_DB = -12; // la musica scende di 12 dB dove c'è la voce
const RAMPA = 0.15; // secondi per scendere e risalire intorno alle frasi
const USCITA_MUSICA = 1; // dissolvenza della musica alla sua fine (secondi)

const sec = (n) => Number(n.toFixed(6));

// Voci di suoni-extra.json (elenco vuoto se il file manca).
export function suoniExtra() {
  const file = path.join(RADICE, 'suoni-extra.json');
  if (!fs.existsSync(file)) return [];
  const dati = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!Array.isArray(dati)) throw new Error('suoni-extra.json deve contenere un elenco');
  return dati;
}

// File di un suono dato con il suo id: catalogo di os-engine, poi suoni-extra.json (scaricato se manca).
// tipo: 'effetto' per gli effetti, 'brano' per la musica (ogni tipo diverso da 'effetto').
async function fileSuono(id, tipo, strumenti) {
  const voce = elencoSuoni().find((s) => s.id === id) ?? suoniExtra().find((s) => s.id === id);
  const cosa = tipo === 'effetto' ? 'effetto' : 'brano';
  if (!voce) throw new Error(`${cosa} sconosciuto: ${id} (gli id sono quelli del catalogo di os-engine o di suoni-extra.json)`);
  if ((voce.tipo === 'effetto') !== (tipo === 'effetto')) throw new Error(`${id} non è un ${cosa}`);
  if (elencoSuoni().some((s) => s.id === id)) return percorsoSuono(id, strumenti);
  const esito = await scaricaSuoni({ cartella: strumenti, suoni: [voce] });
  if (esito.mancanti.length) throw new Error(`${cosa} ${id} non scaricato: ${esito.mancanti[0].errore}`);
  return path.join(cartellaSuoni(strumenti), ...id.split('/')) + '.mp3';
}

// Tratti in cui la voce parla ([inizio, fine] in secondi): il contrario dei silenzi trovati da FFmpeg.
function trattiVoce(file, durata) {
  const testo = String(ffmpeg(['-i', file, '-af', 'silencedetect=n=-40dB:d=0.3,ametadata=mode=print:file=-', '-f', 'null', '-']));
  const inizi = [...testo.matchAll(/lavfi\.silence_start=(-?[\d.]+)/g)].map((m) => Math.max(0, Number(m[1])));
  const fini = [...testo.matchAll(/lavfi\.silence_end=([\d.]+)/g)].map((m) => Number(m[1]));
  const tratti = [];
  let da = 0;
  inizi.forEach((inizio, i) => {
    if (inizio > da) tratti.push([da, inizio]);
    da = fini[i] ?? durata;
  });
  if (da < durata) tratti.push([da, durata]);
  return tratti.filter(([a, b]) => b - a > 0.05);
}

// Volume della musica nel tempo (espressione di FFmpeg in t): pieno, e 12 dB sotto nei tratti della voce, con rampe.
function volumeMusica(volume, tratti) {
  if (!tratti.length) return String(volume);
  const g = 10 ** (SOTTO_VOCE_DB / 20);
  const r = RAMPA;
  const dentro = tratti.map(([a, b]) => `clip((t-${sec(a - r)})/${r},0,1)*clip((${sec(b + r)}-t)/${r},0,1)`).join('+');
  return `${volume}*(1-${sec(1 - g)}*min(1,${dentro}))`;
}

// Mescola e scrive <cartella>/public/audio/traccia.wav (48 kHz stereo). → percorso del file.
//   cartella: cartella del video; voce: file della voce (assoluto o relativo al video), facoltativo;
//   musica: id di un brano, file (relativo al video) o { id | file, volume?, inizio? }, facoltativa; inizio: secondi
//           del brano da cui parte la musica (per partire da un battito scelto; predefinito 0);
//   effetti: [{ id, frame (fotogramma del video, 30 fps), volume? (0–1, predefinito 1), durata? (fotogrammi: l'effetto
//            si taglia lì; senza, suona per intero) }];
//   durata: secondi della traccia (di norma quella del video); senza, la più lunga tra voce, musica ed effetti;
//   strumenti: cartella degli strumenti di os-engine da cui leggere i suoni (predefinita quella del motore);
//   avvisa: funzione che riceve gli avvisi (predefinita: una riga «AVVISO: …» sullo stdout).
// Se la voce parla ancora dopo la fine del brano, la musica sfuma nel suo ultimo secondo, la voce prosegue da sola e
// arriva l'avviso «La musica finisce prima della voce».
export async function montaTraccia({ cartella, voce, musica, effetti = [], durata, strumenti, avvisa = (m) => console.log(`AVVISO: ${m}`) } = {}) {
  if (!cartella) throw new Error('montaTraccia: manca la cartella del video');
  const assoluto = (f) => (path.isAbsolute(f) ? f : path.join(cartella, f));
  const ingressi = [];
  const filtri = [];
  const tracce = [];
  const stereo = 'aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo';
  const lunghezze = [];

  let fileVoce = null;
  if (voce) {
    fileVoce = assoluto(voce);
    if (!fs.existsSync(fileVoce)) throw new Error(`manca il file della voce: ${voce}`);
    lunghezze.push(durataAudio(fileVoce));
  }

  let brano = null;
  if (musica) {
    const m = typeof musica === 'string' ? (fs.existsSync(assoluto(musica)) ? { file: musica } : { id: musica }) : musica;
    const file = m.file ? assoluto(m.file) : await fileSuono(m.id, 'brano', strumenti);
    if (!fs.existsSync(file)) throw new Error(`manca il file della musica: ${m.file}`);
    const inizio = m.inizio ?? 0;
    const intera = durataAudio(file);
    if (!(typeof inizio === 'number' && inizio >= 0 && inizio < intera)) {
      throw new Error(`musica.inizio ${inizio} non valido: secondi del brano da cui partire, da 0 a meno di ${intera.toFixed(1)}`);
    }
    brano = { file, volume: m.volume ?? VOLUMI.musica, inizio, lunghezza: intera - inizio };
    lunghezze.push(brano.lunghezza);
  }

  const suoni = [];
  for (const e of effetti) {
    if (!e?.id) throw new Error('effetto senza id');
    if (!Number.isInteger(e.frame) || e.frame < 0) throw new Error(`effetto ${e.id}: frame ${e.frame} non valido (numero intero da 0)`);
    if (e.durata !== undefined && !(Number.isInteger(e.durata) && e.durata > 0)) throw new Error(`effetto ${e.id}: durata ${e.durata} non valida (fotogrammi, numero intero da 1)`);
    const file = await fileSuono(e.id, 'effetto', strumenti);
    const taglio = e.durata === undefined ? null : e.durata / FPS;
    suoni.push({ file, inizio: e.frame / FPS, volume: e.volume ?? VOLUMI.effetto, taglio });
    lunghezze.push(e.frame / FPS + Math.min(durataAudio(file), taglio ?? Infinity));
  }

  const totale = sec(durata ?? Math.max(0, ...lunghezze));
  if (!(totale > 0)) throw new Error('niente da mescolare: servono voce, musica o effetti, oppure una durata');

  // ingresso 0: silenzio lungo quanto la traccia, così il mix dura esattamente `totale`
  ingressi.push('-f', 'lavfi', '-t', String(totale), '-i', 'anullsrc=r=48000:cl=stereo');
  tracce.push('[0:a]');
  let n = 1;

  if (fileVoce) {
    ingressi.push('-i', fileVoce);
    // la voce si porta a mono e si copia uguale sui due canali (aformat stereo la abbasserebbe di 3 dB)
    filtri.push(`[${n}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=mono,pan=stereo|c0=c0|c1=c0[voce]`);
    tracce.push('[voce]');
    n++;
  }

  if (brano) {
    const tratti = fileVoce ? trattiVoce(fileVoce, totale) : [];
    const fine = Math.min(totale, brano.lunghezza);
    const fineVoce = tratti.length ? Math.min(totale, tratti.at(-1)[1]) : 0;
    if (fineVoce > brano.lunghezza + 0.05) {
      avvisa(`La musica finisce prima della voce (brano di ${brano.lunghezza.toFixed(1)} s, voce fino a ${fineVoce.toFixed(1)} s): la musica sfuma nel suo ultimo secondo e il resto della voce prosegue senza musica. Per avere la musica fino alla fine, scegli un brano più lungo.`);
    }
    const uscita = Math.min(USCITA_MUSICA, fine);
    ingressi.push('-i', brano.file);
    const salto = brano.inizio > 0 ? `atrim=start=${sec(brano.inizio)},asetpts=PTS-STARTPTS,` : '';
    filtri.push(`[${n}:a]${salto}${stereo},atrim=end=${sec(fine)},volume=eval=frame:volume='${volumeMusica(brano.volume, tratti)}',afade=t=out:st=${sec(fine - uscita)}:d=${sec(uscita)}[musica]`);
    tracce.push('[musica]');
    n++;
  }

  suoni.forEach((s, k) => {
    ingressi.push('-i', s.file);
    const taglio = s.taglio === null ? '' : `,atrim=end=${sec(s.taglio)}`;
    filtri.push(`[${n}:a]${stereo}${taglio},volume=${s.volume},adelay=${Math.round(s.inizio * 1000)}:all=1[e${k}]`);
    tracce.push(`[e${k}]`);
    n++;
  });

  filtri.push(`${tracce.join('')}amix=inputs=${tracce.length}:normalize=0:duration=first,alimiter=limit=${VOLUMI.limite}:level=0:latency=1,atrim=end=${totale}[uscita]`);

  const file = path.join(cartella, 'public', ...TRACCIA.split('/'));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const provvisorio = `${file}.parziale.wav`;
  try {
    ffmpeg([...ingressi, '-filter_complex', filtri.join(';'), '-map', '[uscita]', '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le', provvisorio]);
  } catch (e) {
    fs.rmSync(provvisorio, { force: true });
    throw new Error(`mix della traccia non riuscito: ${e.stderr?.toString().trim() || e.message}`);
  }
  fs.renameSync(provvisorio, file);
  return file;
}
