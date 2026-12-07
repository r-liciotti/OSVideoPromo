// Voce HeyGen: stima dei crediti, scarico degli audio, montaggio della voce con i tempi guidati dalla voce
// (timeline.json), tagli sul battito, parole agganciate con w('parola') e musica più corta della voce.
// Niente rete: gli audio «HeyGen» sono toni generati con l'FFmpeg di os-engine e già presenti in audio/, i dati delle
// risposte stanno in test/dati/heygen-prova.json.
import assert from 'node:assert/strict';
import { execFile, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { ffmpeg, percorsoFfmpeg } from 'os-engine/ffmpeg';
import { RADICE_REPO, SKILL, cartellaDiLavoro } from './area.mjs';

const CARTELLA = await cartellaDiLavoro('voce ');
const { agganciaAlBattito } = await import(pathToFileURL(path.join(CARTELLA, 'strumenti', '_comune.mjs')).href);
const { creaScena } = await import(pathToFileURL(path.join(SKILL, 'modello', 'src', 'tempi-dati.ts')).href);
const HEYGEN_PROVA = path.join(RADICE_REPO, 'test', 'dati', 'heygen-prova.json');
const FPS = 30;

function strumento(nome, ...argomenti) {
  const r = spawnSync(process.execPath, [path.join(CARTELLA, 'strumenti', `${nome}.mjs`), ...argomenti], { cwd: CARTELLA, encoding: 'utf8' });
  return { ...r, testo: `${r.stdout}\n${r.stderr}` };
}
const dirVideo = (nome) => path.join(CARTELLA, 'video', nome);
const leggiJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const scriviJson = (file, dati) => fs.writeFileSync(file, JSON.stringify(dati, null, 2));

// impronta di un indirizzo HeyGen (SHA-256, 16 caratteri): quella che scarica-audio annota in «scaricato»
const impronta = (url) => createHash('sha256').update(url).digest('hex').slice(0, 16);

const VOCE = { voiceId: 'voce-prova', nome: 'Prova', language: 'it', speed: 1 };
const SCENE = [
  { id: 'S01', testo: 'Il nostro prodotto semplifica il lavoro.' },
  { id: 'S02', testo: 'Provalo oggi con Overside.' },
];

// Video con voce: piano con le scene, heygen.json di prova e gli audio «HeyGen» (toni a 1000 Hz lunghi quanto
// «duration») già in audio/, così scarica-audio non va in rete.
function videoConVoce(nome, campi = {}) {
  const r = strumento('nuovo-video', nome, '--voce');
  assert.equal(r.status, 0, r.testo);
  const dir = dirVideo(nome);
  scriviJson(path.join(dir, 'piano.json'), { ...leggiJson(path.join(dir, 'piano.json')), voce: VOCE, scene: SCENE, ...campi });
  const audio = path.join(dir, 'audio');
  fs.mkdirSync(audio, { recursive: true });
  const heygen = leggiJson(HEYGEN_PROVA);
  for (const [id, h] of Object.entries(heygen)) {
    ffmpeg(['-f', 'lavfi', '-i', `sine=f=1000:sample_rate=48000:d=${h.duration}`, '-ar', '48000', '-ac', '1', path.join(audio, `${id}.wav`)]);
  }
  // gli audio sono già «scaricati»: heygen.json annota l'impronta dell'indirizzo da cui vengono
  for (const h of Object.values(heygen)) h.scaricato = impronta(h.audio_url);
  scriviJson(path.join(audio, 'heygen.json'), heygen);
  return dir;
}

// Tratti non silenziosi ([inizio, fine] in secondi) di un file audio, con silencedetect dell'FFmpeg del motore.
function trattiSonori(file, { filtro = null, soglia = -50 } = {}) {
  const af = [filtro, `silencedetect=n=${soglia}dB:d=0.2`].filter(Boolean).join(',');
  const r = spawnSync(percorsoFfmpeg(), ['-hide_banner', '-i', file, '-af', af, '-f', 'null', '-'], { encoding: 'utf8' });
  const durata = r.stderr.match(/time=(\d+):(\d+):([\d.]+)/g).map((t) => t.match(/(\d+):(\d+):([\d.]+)/)).map(([, h, m, s]) => Number(h) * 3600 + Number(m) * 60 + Number(s)).at(-1);
  const inizi = [...r.stderr.matchAll(/silence_start: (-?[\d.]+)/g)].map((m) => Math.max(0, Number(m[1])));
  const fini = [...r.stderr.matchAll(/silence_end: ([\d.]+)/g)].map((m) => Number(m[1]));
  const tratti = [];
  let da = 0;
  inizi.forEach((inizio, i) => {
    if (inizio > da) tratti.push([da, inizio]);
    da = fini[i] ?? durata;
  });
  if (da < durata - 0.01) tratti.push([da, durata]);
  return tratti;
}

// Livello medio (dB) del tratto [da, a) di un file, con un filtro facoltativo. Il filtro agisce su tutto il file e
// il taglio viene dopo: un taglio a metà di un tono darebbe al filtro uno scalino che passa anche dal passa-basso.
function livello(file, da, a, filtro = null) {
  const af = [filtro, `atrim=start=${da}:end=${a}`, 'volumedetect'].filter(Boolean).join(',');
  const r = spawnSync(percorsoFfmpeg(), ['-hide_banner', '-i', file, '-af', af, '-f', 'null', '-'], { encoding: 'utf8' });
  const media = Number(r.stderr.match(/mean_volume: (-?[\d.]+) dB/)?.[1]);
  assert.ok(Number.isFinite(media), `volumedetect non leggibile:\n${r.stderr.slice(-500)}`);
  return media;
}
// la musica di prova è a 220 Hz, la voce a 1000 Hz: sei passa-basso a 300 Hz tolgono la voce di oltre 100 dB
const SOLO_MUSICA = Array(6).fill('lowpass=f=300').join(',');
const SOLO_VOCE = 'highpass=f=700,highpass=f=700,highpass=f=700'; // la voce di prova è a 1000 Hz

// ───────────── tagli sul battito ─────────────

test('agganciaAlBattito: il taglio va sul battito entro la tolleranza, mai prima della fine della scena', () => {
  assert.equal(agganciaAlBattito(100, [96, 103, 120]), 103);
  assert.equal(agganciaAlBattito(100, [90, 110]), 100);
  assert.equal(agganciaAlBattito(100, []), 100);
  assert.equal(agganciaAlBattito(100, [104]), 104);
  assert.equal(agganciaAlBattito(100, [105]), 100);
  assert.equal(agganciaAlBattito(100, [100]), 100);
});

// ───────────── stima ─────────────

test('stima: 280 parole → 2 minuti e 6,6 crediti (3,3 al minuto da tariffe.json)', () => {
  const t = leggiJson(path.join(SKILL, 'modello', 'strumenti', 'tariffe.json'));
  assert.equal(t.crediti.voce, 3.3);
  assert.deepEqual(Object.keys(t.crediti), ['voce']);
  const r = strumento('nuovo-video', 'stima-280', '--voce');
  assert.equal(r.status, 0, r.testo);
  const dir = dirVideo('stima-280');
  const testo = Array.from({ length: 280 }, () => 'parola').join(' ');
  scriviJson(path.join(dir, 'piano.json'), { ...leggiJson(path.join(dir, 'piano.json')), voce: VOCE, scene: [{ id: 'S01', testo }] });
  const j = strumento('stima', 'stima-280', '--json');
  assert.equal(j.status, 0, j.testo);
  const s = JSON.parse(j.stdout);
  assert.equal(s.parole, 280);
  assert.equal(s.minuti, 2);
  assert.equal(s.crediti, 6.6);
  assert.equal(s.chiamate, 1);
  const t2 = strumento('stima', 'stima-280');
  assert.equal(t2.status, 0, t2.testo);
  assert.match(t2.stdout, /6,6 crediti/);
  assert.match(t2.stdout, /2:00/);
});

test('stima: una scena senza testo è un errore', () => {
  assert.equal(strumento('nuovo-video', 'stima-errata', '--voce').status, 0);
  const dir = dirVideo('stima-errata');
  scriviJson(path.join(dir, 'piano.json'), { ...leggiJson(path.join(dir, 'piano.json')), scene: [{ id: 'S01' }] });
  const r = strumento('stima', 'stima-errata');
  assert.equal(r.status, 1, r.testo);
  assert.match(r.testo, /ERRORE: S01: manca il testo/);
});

// ───────────── scarico e montaggio ─────────────

test('scarica-audio + monta-audio: tempi guidati dalla voce, voce mai stirata, nessun indirizzo stampato', () => {
  const dir = videoConVoce('voce-base');
  const s = strumento('scarica-audio', 'voce-base');
  assert.equal(s.status, 0, s.testo);
  assert.ok(!s.testo.includes('esempio.invalid'), `indirizzo nel registro:\n${s.testo}`);
  const heygen = leggiJson(path.join(dir, 'audio', 'heygen.json'));
  assert.equal(heygen.S01.file, 'S01.wav');
  assert.ok(Math.abs(heygen.S01.durataReale - 1.5) < 0.01);

  const m = strumento('monta-audio', 'voce-base');
  assert.equal(m.status, 0, m.testo);
  const tl = leggiJson(path.join(dir, 'timeline.json'));
  // S01: 0,7 s di pausa + 1,5 s di voce + 0,4 s = 78 fotogrammi; S02: 0,7 + 2,2 + 0,4 = 99
  assert.deepEqual(tl.scene.map((x) => [x.id, x.da, x.durata, x.voceDa]), [['S01', 0, 78, 21], ['S02', 78, 99, 21]]);
  assert.equal(tl.totale, 177);
  assert.equal(tl.prova, false);
  assert.ok(fs.existsSync(path.join(dir, 'audio', 'voce.wav')));

  // la voce nella traccia del video: due tratti lunghi quanto gli audio HeyGen, nei punti della timeline
  const traccia = path.join(dir, 'public', 'audio', 'traccia.wav');
  assert.ok(fs.existsSync(traccia));
  const tratti = trattiSonori(traccia);
  assert.equal(tratti.length, 2, JSON.stringify(tratti));
  const somma = tratti.reduce((a, [x, y]) => a + (y - x), 0);
  assert.ok(Math.abs(somma - (1.5 + 2.2)) <= 1 / FPS, `voce nella traccia ${somma} s, attesi 3,7 s`);
  assert.ok(Math.abs(tratti[0][0] - 21 / FPS) <= 1 / FPS, `S01 parte a ${tratti[0][0]} s`);
  assert.ok(Math.abs(tratti[1][0] - (78 + 21) / FPS) <= 1 / FPS, `S02 parte a ${tratti[1][0]} s`);
});

test('scarica-audio: una scena rigenerata (indirizzo nuovo in heygen.json) si riscarica; le altre no (server locale)', async () => {
  // due «voci» diverse per S01 (1,5 s e poi 1,9 s dopo la rigenerazione), una per S02
  const tmp = path.join(CARTELLA, '.prova-server');
  fs.mkdirSync(tmp, { recursive: true });
  const toni = { '/v1/S01.wav': 1.5, '/v2/S01.wav': 1.9, '/v1/S02.wav': 2.2 };
  for (const [url, d] of Object.entries(toni)) {
    const f = path.join(tmp, url.replace(/\//g, '-') );
    ffmpeg(['-f', 'lavfi', '-i', `sine=f=1000:sample_rate=48000:d=${d}`, '-ar', '48000', '-ac', '1', f]);
  }
  const richieste = [];
  const server = http.createServer((req, res) => {
    richieste.push(req.url);
    const f = path.join(tmp, req.url.replace(/\//g, '-'));
    if (!toni[req.url]) return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': 'audio/wav' }).end(fs.readFileSync(f));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const lancia = () => promisify(execFile)(process.execPath, [path.join(CARTELLA, 'strumenti', 'scarica-audio.mjs'), 'voce-rigenerata'], { cwd: CARTELLA, encoding: 'utf8' });
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const dir = videoConVoce('voce-rigenerata');
    for (const id of ['S01', 'S02']) fs.rmSync(path.join(dir, 'audio', `${id}.wav`));
    const fileH = path.join(dir, 'audio', 'heygen.json');
    const h = leggiJson(fileH);
    h.S01.audio_url = `${base}/v1/S01.wav`;
    h.S02.audio_url = `${base}/v1/S02.wav`;
    delete h.S01.scaricato;
    delete h.S02.scaricato;
    scriviJson(fileH, h);

    const primo = await lancia();
    assert.ok(!primo.stdout.includes('127.0.0.1'), `indirizzo nel registro:\n${primo.stdout}`);
    assert.deepEqual(richieste.sort(), ['/v1/S01.wav', '/v1/S02.wav']);
    assert.ok(Math.abs(leggiJson(fileH).S01.durataReale - 1.5) < 0.01);

    // di nuovo, senza cambiamenti: nessun download
    richieste.length = 0;
    await lancia();
    assert.deepEqual(richieste, []);

    // S01 rigenerata: heygen.json ha la risposta nuova (indirizzo e durata), il file vecchio è ancora lì
    const h2 = leggiJson(fileH);
    h2.S01 = { ...h2.S01, audio_url: `${base}/v2/S01.wav`, duration: 1.9 };
    scriviJson(fileH, h2);
    const terzo = await lancia();
    assert.deepEqual(richieste, ['/v2/S01.wav'], 'solo la scena rigenerata');
    assert.ok(Math.abs(leggiJson(fileH).S01.durataReale - 1.9) < 0.01, 'la durata è quella della voce nuova');
    assert.match(terzo.stdout, /OK +S01: 1\.90 s/);
    assert.ok(!terzo.stdout.includes('127.0.0.1'));
  } finally {
    server.close();
  }
});

test('scaricaConTempo (usato da scarica-audio): un server che non risponde → «nessuna risposta in N s», senza indirizzo', async () => {
  const { scaricaConTempo } = await import(pathToFileURL(path.join(CARTELLA, 'strumenti', '_comune.mjs')).href);
  const server = http.createServer(() => {});
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try {
    await assert.rejects(scaricaConTempo(`http://127.0.0.1:${server.address().port}/S01.wav`, { secondi: 0.3 }), (e) => /^nessuna risposta in 0\.3 s$/.test(e.message));
  } finally {
    server.closeAllConnections();
    server.close();
  }
});

test("w('prodotto') dà il fotogramma della parola da heygen.json", () => {
  const dir = videoConVoce('voce-parole');
  assert.equal(strumento('scarica-audio', 'voce-parole').status, 0);
  const m = strumento('monta-audio', 'voce-parole');
  assert.equal(m.status, 0, m.testo);
  const tl = leggiJson(path.join(dir, 'timeline.json'));
  const s1 = creaScena(tl.scene[0]);
  // fotogramma locale: 21 (pausa prima) + 0,5 s × 30 = 36
  assert.equal(s1.w('prodotto'), 36);
  assert.equal(s1.w('il', 1), 21 + 36);
  assert.equal(s1.wDopo('il', 24), 57);
  assert.equal(s1.sec(2), 60);
  assert.throws(() => s1.w('assente'), /assente/);
  const s2 = creaScena(tl.scene[1]);
  assert.equal(s2.w('Overside'), 21 + 39);
});

test('monta-audio: i tagli cadono sul battito vicino, il tempo in più è silenzio', () => {
  // S01 finirebbe a 78; battito a 2,7 s = 81 (entro 4 fotogrammi) → taglio a 81. S02 finirebbe a 81 + 99 = 180;
  // il battito a 6,5 s = 195 è lontano → resta 180.
  const dir = videoConVoce('voce-battito', { musica: { file: 'audio/brano.wav', battiti: [2.7, 6.5] } });
  ffmpeg(['-f', 'lavfi', '-i', 'sine=f=220:sample_rate=48000:d=8', '-ar', '48000', '-ac', '1', path.join(dir, 'audio', 'brano.wav')]);
  assert.equal(strumento('scarica-audio', 'voce-battito').status, 0);
  const m = strumento('monta-audio', 'voce-battito');
  assert.equal(m.status, 0, m.testo);
  const tl = leggiJson(path.join(dir, 'timeline.json'));
  assert.deepEqual(tl.scene.map((x) => [x.id, x.da, x.durata]), [['S01', 0, 81], ['S02', 81, 99]]);
  assert.equal(tl.totale, 180);
  // la voce non si stira: nella traccia la sola voce dura sempre 3,7 s
  const tratti = trattiSonori(path.join(dir, 'audio', 'voce.wav'));
  const somma = tratti.reduce((a, [x, y]) => a + (y - x), 0);
  assert.ok(Math.abs(somma - 3.7) <= 1 / FPS, `voce ${somma} s`);
  assert.ok(Math.abs(tratti[1][0] - (81 + 21) / FPS) <= 1 / FPS, `S02 parte a ${tratti[1][0]} s`);
});

test('monta-audio: audio/ritmo.json di un altro brano o di un altro «inizio» → ERRORE «rilancia ritmo.mjs»', () => {
  const dir = videoConVoce('voce-ritmo-diverso', { musica: { file: 'audio/brano.wav', battiti: [2.7], inizio: 1 } });
  ffmpeg(['-f', 'lavfi', '-i', 'sine=f=220:sample_rate=48000:d=8', '-ar', '48000', '-ac', '1', path.join(dir, 'audio', 'brano.wav')]);
  assert.equal(strumento('scarica-audio', 'voce-ritmo-diverso').status, 0);
  const ritmo = { bpm: 120, fase: 0, battiti: [2.7], colpi: { kick: [], snare: [], hihat: [] } };
  scriviJson(path.join(dir, 'audio', 'ritmo.json'), { ...ritmo, brano: { id: 'bgm/altro' }, inizio: 1 });
  const a = strumento('monta-audio', 'voce-ritmo-diverso');
  assert.equal(a.status, 1, a.testo);
  assert.match(a.stderr, /^ERRORE: .*bgm\/altro.*brano\.wav.*rilancia ritmo\.mjs voce-ritmo-diverso/m);
  assert.ok(!fs.existsSync(path.join(dir, 'timeline.json')), 'nessuna timeline sui battiti sbagliati');
  scriviJson(path.join(dir, 'audio', 'ritmo.json'), { ...ritmo, brano: { file: path.join(dir, 'audio', 'brano.wav') }, inizio: 0 });
  const b = strumento('monta-audio', 'voce-ritmo-diverso');
  assert.equal(b.status, 1, b.testo);
  assert.match(b.stderr, /^ERRORE: .*inizio.*rilancia ritmo\.mjs/m);
  scriviJson(path.join(dir, 'audio', 'ritmo.json'), { ...ritmo, brano: { file: path.join(dir, 'audio', 'brano.wav') }, inizio: 1 });
  const c = strumento('monta-audio', 'voce-ritmo-diverso');
  assert.equal(c.status, 0, c.testo);
});

test('monta-audio: voce più lunga della musica → dissolvenza di 1 s prima della fine del brano, la voce prosegue, avviso', () => {
  // voce: S01 da 0,7 a 2,2 s, S02 da 3,3 a 5,5 s; brano di 5 s: sfuma da 4 a 5 s e finisce mentre S02 parla
  const dir = videoConVoce('voce-lunga', { musica: { file: 'audio/brano.wav' } });
  ffmpeg(['-f', 'lavfi', '-i', 'sine=f=220:sample_rate=48000:d=5', '-ar', '48000', '-ac', '1', path.join(dir, 'audio', 'brano.wav')]);
  assert.equal(strumento('scarica-audio', 'voce-lunga').status, 0);
  const m = strumento('monta-audio', 'voce-lunga');
  assert.equal(m.status, 0, m.testo);
  assert.match(m.stdout, /La musica finisce prima della voce/);
  const traccia = path.join(dir, 'public', 'audio', 'traccia.wav');
  // tutti e due i tratti sotto la voce (stessa attenuazione): prima della dissolvenza e nel suo ultimo decimo di secondo
  const prima = livello(traccia, 3.6, 3.9, SOLO_MUSICA);
  const quasiFine = livello(traccia, 4.88, 4.98, SOLO_MUSICA);
  assert.ok(prima - quasiFine >= 15, `musica prima della dissolvenza ${prima} dB, alla fine ${quasiFine} dB`);
  // dopo la fine del brano la musica non c'è più, la voce sì
  assert.ok(livello(traccia, 5.1, 5.45, SOLO_MUSICA) < -50);
  assert.ok(livello(traccia, 5.1, 5.45, SOLO_VOCE) > -30);
});

test('monta-audio: video senza voce → errore; con --prova tempi stimati in silenzio', () => {
  assert.equal(strumento('nuovo-video', 'senza-voce').status, 0);
  const dir = dirVideo('senza-voce');
  scriviJson(path.join(dir, 'piano.json'), { ...leggiJson(path.join(dir, 'piano.json')), scene: SCENE });
  const r = strumento('monta-audio', 'senza-voce');
  assert.equal(r.status, 1, r.testo);
  assert.match(r.stderr, /ERRORE: il video senza-voce non ha la voce/);
  assert.match(r.stderr, /--prova/);

  const p = strumento('monta-audio', 'senza-voce', '--prova');
  assert.equal(p.status, 0, p.testo);
  const tl = leggiJson(path.join(dir, 'timeline.json'));
  assert.equal(tl.prova, true);
  // S01: 6 parole a 140 al minuto = 2,571 s di voce stimata → 0,7 + 2,571 + 0,4 = 3,671 s → 111 fotogrammi
  assert.equal(tl.scene[0].durata, 111);
  assert.ok(tl.scene[0].parole.some(([p]) => p === 'prodotto'));
});

test('monta-audio: senza audio scaricato chiede di lanciare scarica-audio', () => {
  const dir = videoConVoce('voce-non-scaricata');
  fs.rmSync(path.join(dir, 'audio', 'S01.wav'));
  const r = strumento('monta-audio', 'voce-non-scaricata');
  assert.equal(r.status, 1, r.testo);
  assert.match(r.stderr, /S01: audio non scaricato/);
});

test('durataMinima: la scena dura almeno quanto chiesto, con silenzio in più', () => {
  const dir = videoConVoce('voce-minima', { scene: [{ ...SCENE[0], durataMinima: 4 }, SCENE[1]] });
  assert.equal(strumento('scarica-audio', 'voce-minima').status, 0);
  const m = strumento('monta-audio', 'voce-minima');
  assert.equal(m.status, 0, m.testo);
  const tl = leggiJson(path.join(dir, 'timeline.json'));
  assert.deepEqual(tl.scene.map((x) => x.durata), [120, 99]);
});

test('references/voce.md: regole di spesa e passi della voce', () => {
  const testo = fs.readFileSync(path.join(SKILL, 'references', 'voce.md'), 'utf8');
  for (const t of ['create_speech_without_player', 'forceRegenerate', 'choose_voice', 'list_voices', 'get_current_user', 'word_timestamps', 'audio/heygen.json', 'scarica-audio.mjs', 'monta-audio.mjs', 'stima.mjs', 'piano.voce.language']) {
    assert.ok(testo.includes(t), `manca ${t}`);
  }
  assert.doesNotMatch(testo, /avatar|lezion|corso/i);
});
