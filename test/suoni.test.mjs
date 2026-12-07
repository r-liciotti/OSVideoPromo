// Traccia audio premixata (strumenti/suoni.mjs, montaTraccia): voce, musica ed effetti mescolati con l'FFmpeg di
// os-engine. I volumi stanno nel mix, non in <Audio volume> (os-engine lo ignora).
// Suoni finti: elenco nel formato del catalogo di os-engine (OS_ENGINE_SUONI_ELENCO) e file generati con FFmpeg.
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { ffmpeg, percorsoFfmpeg } from 'os-engine/ffmpeg';
import { cartellaDiLavoro, tempDir } from './area.mjs';

const CARTELLA = await cartellaDiLavoro('suoni ');
const { montaTraccia } = await import(pathToFileURL(path.join(CARTELLA, 'strumenti', 'suoni.mjs')).href);

// File audio generato da FFmpeg (sorgente lavfi), nella cartella indicata.
function genera(file, sorgente, secondi) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  ffmpeg(['-f', 'lavfi', '-i', `${sorgente}:d=${secondi}`, '-ar', '48000', '-ac', '1', file]);
  return file;
}

// Livelli di un tratto [da, a) del file, con un filtro facoltativo prima della misura: { media, picco } in dB.
// volumedetect scrive su stderr (ffmpeg() del motore restituisce lo stdout): si lancia l'FFmpeg del motore a parte.
function misura(file, { da = 0, a = null, filtro = null } = {}) {
  const taglio = `atrim=start=${da}${a === null ? '' : `:end=${a}`}`;
  const r = spawnSync(percorsoFfmpeg(), ['-hide_banner', '-i', file, '-af', [taglio, filtro, 'volumedetect'].filter(Boolean).join(','), '-f', 'null', '-'], { encoding: 'utf8' });
  const media = Number(r.stderr.match(/mean_volume: (-?[\d.]+) dB/)?.[1]);
  const picco = Number(r.stderr.match(/max_volume: (-?[\d.]+) dB/)?.[1]);
  assert.ok(Number.isFinite(media) && Number.isFinite(picco), `volumedetect non leggibile:\n${r.stderr.slice(-800)}`);
  return { media, picco };
}

// Catalogo finto con un effetto e la cartella degli strumenti con il suo file.
function suoniFinti() {
  const radice = tempDir('suoni finti ');
  const strumenti = path.join(radice, 'strumenti');
  const elenco = path.join(radice, 'suoni.json');
  // seno a 1000 Hz con l'ampiezza predefinita di lavfi (1/8, circa −18 dB): lontano dal limitatore anche a volume 1
  const file = genera(path.join(strumenti, 'suoni', 'sfx', 'prova', 'bip.mp3'), 'sine=f=1000:sample_rate=48000', 0.5);
  fs.writeFileSync(elenco, JSON.stringify({ suoni: [{ id: 'sfx/prova/bip', tipo: 'effetto', categoria: 'prova', titolo: 'Bip', url: 'https://esempio.it/bip.mp3', licenza: 'prova', sha256: '0', durata: 0.5 }] }));
  return { strumenti, elenco, file };
}

async function conElenco(elenco, fn) {
  const prima = process.env.OS_ENGINE_SUONI_ELENCO;
  process.env.OS_ENGINE_SUONI_ELENCO = elenco;
  try {
    return await fn();
  } finally {
    if (prima === undefined) delete process.env.OS_ENGINE_SUONI_ELENCO;
    else process.env.OS_ENGINE_SUONI_ELENCO = prima;
  }
}

const nuovaCartellaVideo = (nome) => {
  const dir = path.join(CARTELLA, 'video', nome);
  fs.mkdirSync(path.join(dir, 'public'), { recursive: true });
  return dir;
};

test('montaTraccia: scrive public/audio/traccia.wav, lunga quanto chiesto', async () => {
  const { strumenti, elenco } = suoniFinti();
  await conElenco(elenco, async () => {
    const dir = nuovaCartellaVideo('solo-effetto');
    const traccia = await montaTraccia({ cartella: dir, effetti: [{ id: 'sfx/prova/bip', frame: 15, volume: 1 }], durata: 2, strumenti });
    assert.equal(traccia, path.join(dir, 'public', 'audio', 'traccia.wav'));
    assert.ok(fs.existsSync(traccia));
    const r = spawnSync(percorsoFfmpeg(), ['-hide_banner', '-i', traccia, '-f', 'null', '-'], { encoding: 'utf8' });
    const [, h, m, s] = r.stderr.match(/time=(\d+):(\d+):([\d.]+)/);
    assert.ok(Math.abs(Number(h) * 3600 + Number(m) * 60 + Number(s) - 2) < 0.05, r.stderr.slice(-300));
  });
});

test('montaTraccia: un effetto a volume 0,5 ha il picco circa 6 dB sotto lo stesso effetto a 1', async () => {
  const { strumenti, elenco } = suoniFinti();
  await conElenco(elenco, async () => {
    const pieno = await montaTraccia({ cartella: nuovaCartellaVideo('effetto-pieno'), effetti: [{ id: 'sfx/prova/bip', frame: 15, volume: 1 }], durata: 2, strumenti });
    const meta = await montaTraccia({ cartella: nuovaCartellaVideo('effetto-meta'), effetti: [{ id: 'sfx/prova/bip', frame: 15, volume: 0.5 }], durata: 2, strumenti });
    const differenza = misura(pieno).picco - misura(meta).picco;
    assert.ok(Math.abs(differenza - 6.02) <= 1, `differenza dei picchi ${differenza} dB, attesa circa 6`);
  });
});

test('montaTraccia: l\'effetto parte al suo fotogramma', async () => {
  const { strumenti, elenco } = suoniFinti();
  await conElenco(elenco, async () => {
    const traccia = await montaTraccia({ cartella: nuovaCartellaVideo('effetto-tempo'), effetti: [{ id: 'sfx/prova/bip', frame: 30 }], durata: 3, strumenti });
    // frame 30 a 30 fps = 1 s: prima silenzio, subito dopo il bip
    assert.ok(misura(traccia, { da: 0, a: 0.9 }).picco < -60);
    assert.ok(misura(traccia, { da: 1.0, a: 1.4 }).picco > -30);
  });
});

test('montaTraccia: un effetto con «durata» (fotogrammi) si taglia lì', async () => {
  const { strumenti, elenco } = suoniFinti();
  await conElenco(elenco, async () => {
    // bip di 0,5 s dal frame 30 (1 s), tagliato a 6 fotogrammi (0,2 s): suona fino a 1,2 s, poi silenzio
    const traccia = await montaTraccia({ cartella: nuovaCartellaVideo('effetto-taglio'), effetti: [{ id: 'sfx/prova/bip', frame: 30, durata: 6 }], durata: 3, strumenti });
    assert.ok(misura(traccia, { da: 1.0, a: 1.15 }).picco > -30);
    assert.ok(misura(traccia, { da: 1.25, a: 1.6 }).picco < -60);
    await assert.rejects(
      montaTraccia({ cartella: nuovaCartellaVideo('effetto-taglio-errato'), effetti: [{ id: 'sfx/prova/bip', frame: 0, durata: 0 }], durata: 1, strumenti }),
      /durata 0 non valida/,
    );
  });
});

test('montaTraccia: con la voce la musica scende di almeno 10 dB dove si parla', async () => {
  const dir = nuovaCartellaVideo('voce-musica');
  const audio = path.join(dir, 'audio');
  // voce: seno a 1000 Hz da 2 a 4 s, silenzio prima e dopo; musica: seno a 220 Hz per 8 s
  const voce = path.join(audio, 'voce.wav');
  fs.mkdirSync(audio, { recursive: true });
  ffmpeg(['-f', 'lavfi', '-i', 'sine=f=1000:sample_rate=48000:d=2', '-af', 'adelay=2000:all=1,apad=whole_dur=8', '-ar', '48000', '-ac', '1', voce]);
  const brano = genera(path.join(audio, 'brano.wav'), 'sine=f=220:sample_rate=48000', 8);
  const traccia = await montaTraccia({ cartella: dir, voce, musica: brano, effetti: [], durata: 8 });
  // solo la musica (220 Hz): il passa-basso toglie la voce a 1000 Hz
  const soloMusica = 'lowpass=f=400,lowpass=f=400,lowpass=f=400,lowpass=f=400';
  const sottoVoce = misura(traccia, { da: 2.6, a: 3.4, filtro: soloMusica }).media;
  const senzaVoce = misura(traccia, { da: 5.0, a: 6.0, filtro: soloMusica }).media;
  assert.ok(senzaVoce - sottoVoce >= 10, `musica sotto la voce ${sottoVoce} dB, senza voce ${senzaVoce} dB`);
  // la voce resta: a 1000 Hz il tratto parlato è ben udibile
  assert.ok(misura(traccia, { da: 2.6, a: 3.4, filtro: 'highpass=f=700,highpass=f=700,highpass=f=700' }).media > -30);
});

test('montaTraccia: musica.inizio (secondi) fa partire il brano da quel punto', async () => {
  const dir = nuovaCartellaVideo('musica-inizio');
  // brano: 2 s di silenzio, poi un seno a 440 Hz fino a 4 s
  const brano = genera(path.join(dir, 'audio', 'brano.wav'), "aevalsrc='if(gte(t,2),0.125*sin(2*PI*440*t),0)':s=48000", 4);
  const intero = await montaTraccia({ cartella: dir, musica: { file: brano, volume: 1 }, durata: 1.5 });
  assert.ok(misura(intero, { da: 0, a: 1.5 }).picco < -60, 'senza inizio i primi 1,5 s sono il silenzio del brano');
  const dalDue = await montaTraccia({ cartella: dir, musica: { file: brano, volume: 1, inizio: 2 }, durata: 1.5 });
  assert.ok(misura(dalDue, { da: 0.05, a: 0.4 }).picco > -30, 'con inizio 2 il seno parte subito');
  await assert.rejects(montaTraccia({ cartella: dir, musica: { file: brano, inizio: -1 }, durata: 1 }), /inizio/);
  await assert.rejects(montaTraccia({ cartella: dir, musica: { file: brano, inizio: 5 }, durata: 1 }), /inizio/);
});

test('montaTraccia: un effetto sconosciuto ferma il mix con un errore chiaro', async () => {
  const { strumenti, elenco } = suoniFinti();
  await conElenco(elenco, async () => {
    await assert.rejects(
      montaTraccia({ cartella: nuovaCartellaVideo('sconosciuto'), effetti: [{ id: 'sfx/prova/nessuno', frame: 0 }], durata: 1, strumenti }),
      /effetto sconosciuto: sfx\/prova\/nessuno/,
    );
  });
});

test('montaTraccia: gli effetti di suoni-extra.json si usano come quelli del catalogo', async () => {
  const { strumenti, elenco, file } = suoniFinti();
  // un effetto extra già scaricato: scaricaSuoni lo riconosce dallo SHA-256 e non va in rete
  const extra = path.join(strumenti, 'suoni', 'extra', 'pop.mp3');
  fs.mkdirSync(path.dirname(extra), { recursive: true });
  fs.copyFileSync(file, extra);
  const sha256 = createHash('sha256').update(fs.readFileSync(extra)).digest('hex');
  const fileExtra = path.join(CARTELLA, 'suoni-extra.json');
  const prima = fs.readFileSync(fileExtra, 'utf8');
  assert.ok(Array.isArray(JSON.parse(prima)));
  fs.writeFileSync(fileExtra, JSON.stringify([{ id: 'extra/pop', tipo: 'effetto', categoria: 'ui', titolo: 'Pop', url: 'https://esempio.it/pop.mp3', licenza: 'prova', sha256, durata: 0.5 }]));
  try {
    await conElenco(elenco, async () => {
      const traccia = await montaTraccia({ cartella: nuovaCartellaVideo('extra'), effetti: [{ id: 'extra/pop', frame: 15, volume: 1 }], durata: 2, strumenti });
      assert.ok(misura(traccia, { da: 0.5, a: 1 }).picco > -30);
    });
  } finally {
    fs.writeFileSync(fileExtra, prima);
  }
});
