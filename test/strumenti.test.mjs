// Strumenti di base nella cartella di lavoro: nuovo-video, render (con cache dei pezzi e video di prova), fotogrammi.
// I render sono veri (os-engine con Chrome e FFmpeg già scaricati), brevi e in bozza dove si può.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { ffmpeg, percorsoFfmpeg, percorsoFfprobe } from 'os-engine/ffmpeg';
import { cartellaDiLavoro } from './area.mjs';
import { VIDEO_PROVA } from '../skill/osvideopromo/prepara.mjs';

const CARTELLA = await cartellaDiLavoro('strumenti ');
const RENDER = { timeout: 240_000 };

// Lancia uno strumento della cartella di lavoro, da lì (cwd), come fa Claude.
function strumento(nome, ...argomenti) {
  const r = spawnSync(process.execPath, [path.join(CARTELLA, 'strumenti', `${nome}.mjs`), ...argomenti], { cwd: CARTELLA, encoding: 'utf8' });
  return { ...r, testo: `${r.stdout}\n${r.stderr}` };
}

const dirVideo = (nome) => path.join(CARTELLA, 'video', nome);
const leggiJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const scriviJson = (file, dati) => fs.writeFileSync(file, JSON.stringify(dati, null, 2));

// Durata (s) e flussi di un file con l'ffprobe del motore.
function sonda(file) {
  const r = spawnSync(percorsoFfprobe(), ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type,width,height', '-of', 'json', file], { encoding: 'utf8' });
  const dati = JSON.parse(r.stdout);
  return { durata: Number(dati.format.duration), flussi: dati.streams };
}

// Livello medio (dB) dell'audio di un file, con volumedetect dell'FFmpeg del motore (scrive su stderr).
// Il silenzio digitale dà -91 dB.
function livelloAudio(file) {
  const r = spawnSync(percorsoFfmpeg(), ['-hide_banner', '-i', file, '-map', '0:a', '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' });
  const media = Number(r.stderr.match(/mean_volume: (-?[\d.]+) dB/)?.[1]);
  assert.ok(Number.isFinite(media), `volumedetect non leggibile:\n${r.stderr.slice(-500)}`);
  return media;
}

// Video breve da usare nei render: creato con nuovo-video, con il componente del video di prova e la durata data.
function videoDiProva(nome, secondi) {
  const r = strumento('nuovo-video', nome);
  assert.equal(r.status, 0, r.testo);
  const dir = dirVideo(nome);
  fs.cpSync(path.join(CARTELLA, 'prova', 'src'), path.join(dir, 'src'), { recursive: true });
  scriviJson(path.join(dir, 'piano.json'), { ...leggiJson(path.join(dir, 'piano.json')), durata: secondi });
  return dir;
}

// ───────────── nuovo-video ─────────────

test('nuovo-video: crea piano.json vuoto, src/, public/ e out/', () => {
  const r = strumento('nuovo-video', 'promo-app');
  assert.equal(r.status, 0, r.testo);
  const dir = dirVideo('promo-app');
  for (const d of ['src', 'public', 'out']) assert.ok(fs.statSync(path.join(dir, d)).isDirectory(), d);
  assert.deepEqual(leggiJson(path.join(dir, 'piano.json')), { nome: 'promo-app', modello: 'vuoto', voce: false, scene: [] });
});

test('nuovo-video --voce: voce true nel piano', () => {
  const r = strumento('nuovo-video', 'con-voce', '--voce');
  assert.equal(r.status, 0, r.testo);
  assert.equal(leggiJson(path.join(dirVideo('con-voce'), 'piano.json')).voce, true);
});

test('nuovo-video: rifiuta un nome con maiuscole, senza creare nulla', () => {
  const r = strumento('nuovo-video', 'PromoApp');
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /^ERRORE: .*nome/m);
  assert.ok(!fs.existsSync(dirVideo('PromoApp')));
});

test('nuovo-video: rifiuta un video che esiste già e il nome riservato «prova»', () => {
  assert.equal(strumento('nuovo-video', 'doppio').status, 0);
  const r = strumento('nuovo-video', 'doppio');
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /esiste già/);
  const p = strumento('nuovo-video', 'prova');
  assert.notEqual(p.status, 0);
  assert.match(p.stderr, /riservato/);
});

test('nuovo-video --modello inkpress --voce: rifiuta e propone la creazione autonoma o insieme', () => {
  const r = strumento('nuovo-video', 'ink-voce', '--modello', 'inkpress', '--voce');
  assert.notEqual(r.status, 0);
  assert.ok(r.stderr.includes('Il modello Ink Press ha tempi fissi sul battito e non prevede la voce: usa la creazione autonoma o insieme'), r.testo);
  assert.ok(!fs.existsSync(dirVideo('ink-voce')));
});

test('nuovo-video: modello sconosciuto → errore', () => {
  const r = strumento('nuovo-video', 'altro', '--modello', 'boh');
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /modello/);
});

// ───────────── pezzi ─────────────

test('pezziVideo: coprono tutto il video; la traccia audio e le uscite non cambiano le impronte', async () => {
  const { pezziVideo } = await import(pathToFileURL(path.join(CARTELLA, 'strumenti', 'pezzi.mjs')).href);
  const dir = videoDiProva('impronte', 12);
  const calcola = () => pezziVideo({ radice: CARTELLA, dir, durata: 360, ingresso: 'x' });
  const prima = calcola();
  assert.equal(prima[0].da, 0);
  assert.equal(prima.at(-1).a, 360);
  prima.forEach((p, i) => i && assert.equal(p.da, prima[i - 1].a));
  assert.ok(prima.length >= 2);
  fs.mkdirSync(path.join(dir, 'public', 'audio'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'public', 'audio', 'traccia.wav'), 'audio');
  fs.writeFileSync(path.join(dir, 'out', 'qualcosa.mp4'), 'uscita');
  scriviJson(path.join(dir, 'piano.json'), { ...leggiJson(path.join(dir, 'piano.json')), musica: { id: 'bgm/cat-walk' }, effetti: [{ id: 'sfx/ui/switch-tap', frame: 3 }] });
  assert.deepEqual(calcola(), prima);
  // una scena cambiata, un'immagine nuova o un altro ingresso rifanno i pezzi
  fs.appendFileSync(path.join(dir, 'src', 'Video.tsx'), '\n// ritocco\n');
  const dopoScena = calcola();
  assert.notEqual(dopoScena[0].impronta, prima[0].impronta);
  fs.writeFileSync(path.join(dir, 'public', 'logo.svg'), '<svg/>');
  assert.notEqual(calcola()[0].impronta, dopoScena[0].impronta);
  assert.notEqual(pezziVideo({ radice: CARTELLA, dir, durata: 360, ingresso: 'y' })[0].impronta, calcola()[0].impronta);
});

test('pezziVideo: una nuova analisi del ritmo (audio/ritmo.json) rifà i pezzi', async () => {
  // pipeline.md, fase 3: senza voce i `from` di SHOTS sono beatF(n) con i battiti di video/<nome>/audio/ritmo.json.
  // Rifatta l'analisi (ritmo.mjs), i tagli si spostano: i pezzi resi prima non vanno riusati.
  const { pezziVideo } = await import(pathToFileURL(path.join(CARTELLA, 'strumenti', 'pezzi.mjs')).href);
  const dir = videoDiProva('impronte-ritmo', 12);
  const calcola = () => pezziVideo({ radice: CARTELLA, dir, durata: 360, ingresso: 'x' })[0].impronta;
  fs.mkdirSync(path.join(dir, 'audio'), { recursive: true });
  scriviJson(path.join(dir, 'audio', 'ritmo.json'), { bpm: 123, fase: 0, battiti: [0, 0.4878], origine: 'catalogo' });
  const prima = calcola();
  scriviJson(path.join(dir, 'audio', 'ritmo.json'), { bpm: 122, fase: 0.0828, battiti: [0.0828, 0.5745], origine: 'librosa' });
  assert.notEqual(calcola(), prima);
});

test('pezziVideo: con timeline.json i giunti stanno all\'inizio delle scene', async () => {
  const { pezziVideo } = await import(pathToFileURL(path.join(CARTELLA, 'strumenti', 'pezzi.mjs')).href);
  const dir = videoDiProva('con-timeline', 10);
  scriviJson(path.join(dir, 'timeline.json'), { totale: 300, scene: [{ id: 'S01', da: 0, durata: 100 }, { id: 'S02', da: 100, durata: 120 }, { id: 'S03', da: 220, durata: 80 }] });
  const pezzi = pezziVideo({ radice: CARTELLA, dir, durata: 300, ingresso: 'x' });
  assert.deepEqual(pezzi.map((p) => [p.nome, p.da, p.a]), [['S01', 0, 100], ['S02', 100, 220], ['S03', 220, 300]]);
});

// ───────────── render ─────────────

test('render prova: scrive .osvideopromo/prova.mp4 (contratto della verifica di prepara)', RENDER, () => {
  const r = strumento('render', 'prova');
  assert.equal(r.status, 0, r.testo);
  const video = path.join(CARTELLA, VIDEO_PROVA);
  assert.ok(fs.existsSync(video), r.testo);
  const { durata, flussi } = sonda(video);
  assert.ok(Math.abs(durata - 3) < 0.1, `durata ${durata}`);
  const immagine = flussi.find((f) => f.codec_type === 'video');
  assert.deepEqual([immagine.width, immagine.height], [1920, 1080]);
});

test('render prova fallito: codice ≠ 0 e una riga «ERRORE: …»', RENDER, async () => {
  const cartella = await cartellaDiLavoro('prova rotta ');
  fs.writeFileSync(path.join(cartella, 'prova', 'src', 'Video.tsx'), 'export const Video = () => { throw new Error("rotto"); };\n');
  const r = spawnSync(process.execPath, [path.join(cartella, 'strumenti', 'render.mjs'), 'prova'], { cwd: cartella, encoding: 'utf8' });
  assert.notEqual(r.status, 0);
  assert.match(`${r.stdout}\n${r.stderr}`, /^ERRORE: \S/m);
  assert.ok(!fs.existsSync(path.join(cartella, VIDEO_PROVA)));
});

test('render: video in bozza, e la seconda esecuzione riusa tutti i pezzi', RENDER, () => {
  const dir = videoDiProva('cache', 6);
  const primo = strumento('render', 'cache', '--bozza');
  assert.equal(primo.status, 0, primo.testo);
  const file = path.join(dir, 'out', 'cache-bozza.mp4');
  assert.ok(fs.existsSync(file), primo.testo);
  assert.ok(Math.abs(sonda(file).durata - 6) < 0.1);
  assert.match(primo.stdout, /pezzi riusati 0\/2/);
  const secondo = strumento('render', 'cache', '--bozza');
  assert.equal(secondo.status, 0, secondo.testo);
  const m = secondo.stdout.match(/pezzi riusati (\d+)\/(\d+)/);
  assert.ok(m, secondo.testo);
  assert.equal(m[1], m[2]);
  // la cache del video in bozza sta accanto al video, una cartella per file di uscita
  assert.ok(fs.statSync(path.join(dir, 'out', 'cache-bozza.pezzi')).isDirectory());
});

test('render: con la musica esce un solo video, con la musica; --anche-senza-musica fa anche quello senza', RENDER, () => {
  const dir = videoDiProva('con-musica', 3);
  fs.mkdirSync(path.join(dir, 'audio'), { recursive: true });
  ffmpeg(['-f', 'lavfi', '-i', 'sine=f=220:sample_rate=48000:d=5', '-ar', '48000', '-ac', '2', path.join(dir, 'audio', 'brano.wav')]);
  scriviJson(path.join(dir, 'piano.json'), { ...leggiJson(path.join(dir, 'piano.json')), musica: { file: 'audio/brano.wav' } });
  const conM = path.join(dir, 'out', 'con-musica-bozza.mp4');
  const senza = path.join(dir, 'out', 'con-musica-bozza-senza-musica.mp4');
  // predefinito: un solo video, con la musica
  const r = strumento('render', 'con-musica', '--bozza');
  assert.equal(r.status, 0, r.testo);
  assert.ok(fs.existsSync(conM), r.testo);
  assert.ok(!fs.existsSync(senza), `la versione senza musica si fa solo a richiesta\n${r.testo}`);
  assert.ok(livelloAudio(conM) > -40, 'video con la musica');
  // a richiesta: anche la versione senza musica, con i pezzi del primo video (cambia solo l'audio)
  const a = strumento('render', 'con-musica', '--bozza', '--anche-senza-musica');
  assert.equal(a.status, 0, a.testo);
  for (const file of [conM, senza]) assert.ok(sonda(file).flussi.some((f) => f.codec_type === 'audio'), file);
  assert.match(a.stdout, /senza-musica\.mp4.*pezzi riusati (\d+)\/\1/);
  // la musica (seno a 220 Hz) c'è solo nel video con la musica; quello senza musica è muto (piano senza voce né effetti)
  assert.ok(livelloAudio(conM) > -40, `video con la musica: livello medio ${livelloAudio(conM)} dB`);
  assert.ok(livelloAudio(senza) < -70, `video senza musica: livello medio ${livelloAudio(senza)} dB`);
  // un'opzione sbagliata non rende nulla
  const x = strumento('render', 'con-musica', '--bozza', '--anche-senza');
  assert.notEqual(x.status, 0);
  assert.match(x.stderr, /^ERRORE: .*opzione sconosciuta/m);
  // --mbit: un numero di Mbit/s; senza numero o fuori misura si ferma prima di rendere
  for (const v of [[], ['zero'], ['0'], ['80']]) {
    const m = strumento('render', 'con-musica', '--bozza', '--mbit', ...v);
    assert.notEqual(m.status, 0, `--mbit ${v.join(' ')}`);
    assert.match(m.stderr, /^ERRORE: --mbit vuole un numero di Mbit\/s/m);
  }
  const b = strumento('render', 'con-musica', '--bozza', '--senza-musica', '--mbit', '2');
  assert.equal(b.status, 0, b.testo);
});

test('render: senza src/Video.tsx si ferma con un errore chiaro', () => {
  assert.equal(strumento('nuovo-video', 'vuoto-senza-scene').status, 0);
  scriviJson(path.join(dirVideo('vuoto-senza-scene'), 'piano.json'), { nome: 'vuoto-senza-scene', modello: 'vuoto', voce: false, scene: [], durata: 3 });
  const r = strumento('render', 'vuoto-senza-scene', '--bozza');
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /^ERRORE: .*src\/Video\.tsx/m);
});

test('render: audio/ritmo.json di un altro brano o di un altro «inizio» → AVVISO «rilancia ritmo.mjs»', () => {
  assert.equal(strumento('nuovo-video', 'ritmo-diverso').status, 0);
  const dir = dirVideo('ritmo-diverso');
  scriviJson(path.join(dir, 'piano.json'), { nome: 'ritmo-diverso', modello: 'vuoto', voce: false, scene: [], durata: 3, musica: { id: 'bgm/b', inizio: 2 } });
  fs.mkdirSync(path.join(dir, 'audio'), { recursive: true });
  scriviJson(path.join(dir, 'audio', 'ritmo.json'), { bpm: 120, fase: 0, battiti: [0, 0.5], colpi: { kick: [], snare: [], hihat: [] }, brano: { id: 'bgm/a' }, inizio: 2 });
  const a = strumento('render', 'ritmo-diverso', '--bozza');
  assert.match(a.stdout, /^AVVISO: .*bgm\/a.*bgm\/b.*rilancia ritmo\.mjs ritmo-diverso/m);
  scriviJson(path.join(dir, 'audio', 'ritmo.json'), { bpm: 120, fase: 0, battiti: [0, 0.5], colpi: { kick: [], snare: [], hihat: [] }, brano: { id: 'bgm/b' }, inizio: 0 });
  const b = strumento('render', 'ritmo-diverso', '--bozza');
  assert.match(b.stdout, /^AVVISO: .*inizio.*rilancia ritmo\.mjs/m);
  scriviJson(path.join(dir, 'audio', 'ritmo.json'), { bpm: 120, fase: 0, battiti: [0, 0.5], colpi: { kick: [], snare: [], hihat: [] }, brano: { id: 'bgm/b' }, inizio: 2 });
  const c = strumento('render', 'ritmo-diverso', '--bozza');
  assert.ok(!/AVVISO: .*ritmo/.test(c.stdout), c.stdout);
});

test('render: senza durata nel piano né timeline.json si ferma con un errore chiaro', () => {
  assert.equal(strumento('nuovo-video', 'senza-durata').status, 0);
  fs.cpSync(path.join(CARTELLA, 'prova', 'src'), path.join(dirVideo('senza-durata'), 'src'), { recursive: true });
  const r = strumento('render', 'senza-durata', '--bozza');
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /^ERRORE: .*durata/m);
});

test('durataVideo: «durataFrame» del piano vale più di «durata»; un valore non valido ferma con «ERRORE:»', async () => {
  const { durataVideo } = await import(pathToFileURL(path.join(CARTELLA, 'strumenti', '_comune.mjs')).href);
  const dir = videoDiProva('durata-frame', 3);
  assert.equal(durataVideo(dir), 90);
  scriviJson(path.join(dir, 'piano.json'), { ...leggiJson(path.join(dir, 'piano.json')), durataFrame: 1085 });
  assert.equal(durataVideo(dir), 1085);
  for (const errato of [0, 12.5, '90']) {
    scriviJson(path.join(dir, 'piano.json'), { ...leggiJson(path.join(dir, 'piano.json')), durataFrame: errato });
    const r = strumento('fotogrammi', 'durata-frame', '--frame', '0');
    assert.notEqual(r.status, 0, `durataFrame ${JSON.stringify(errato)}`);
    assert.match(r.stderr, /^ERRORE: .*durataFrame/m);
  }
});

// ───────────── fotogrammi ─────────────

test('fotogrammi: fogli di controllo e, con --singoli, i fotogrammi scelti', RENDER, () => {
  const dir = videoDiProva('controllo', 3);
  const r = strumento('fotogrammi', 'controllo', '--frame', '0', '45', '--singoli', '--tag', 'giro1');
  assert.equal(r.status, 0, r.testo);
  const qa = path.join(dir, 'out', 'qa', 'giro1');
  assert.deepEqual(fs.readdirSync(qa).sort(), ['f00000.png', 'f00045.png', 'foglio-01.png']);
  // senza --frame: istanti distribuiti su tutto il video, un foglio
  const d = strumento('fotogrammi', 'controllo', '--tag', 'giro2');
  assert.equal(d.status, 0, d.testo);
  assert.deepEqual(fs.readdirSync(path.join(dir, 'out', 'qa', 'giro2')), ['foglio-01.png']);
});
