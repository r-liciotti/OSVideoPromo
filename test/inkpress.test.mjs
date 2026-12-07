// Modello Ink Press (skill/osvideopromo/modello/inkpress, derivato dal template di video-shotcraft) su os-engine:
// - il modello è completo e senza le parti di Remotion (package.json, remotion.config.ts, workbench, <Audio volume>);
// - gli effetti del piano esistono (catalogo di os-engine o suoni-extra.json);
// - i fotogrammi 0, 90, 300, 540, 810 e 1050 resi da os-engine somigliano (SSIM ≥ 0,97) a quelli che Remotion
//   ha reso dal template originale (test/riferimenti/inkpress, fatti una volta sola fuori dal repository);
// - render.mjs di un video creato con --modello inkpress dà un MP4 di 1085 fotogrammi (come il template) con l'audio.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { percorsoFfmpeg, percorsoFfprobe } from 'os-engine/ffmpeg';
import { elencoSuoni } from 'os-engine/suoni';
import { confrontaCartelle } from 'os-engine/strumenti-test';
import { RADICE_REPO, SKILL, cartellaDiLavoro, tempDir } from './area.mjs';

const MODELLO = path.join(SKILL, 'modello', 'inkpress');
const RIFERIMENTI = path.join(RADICE_REPO, 'test', 'riferimenti', 'inkpress');
const FOTOGRAMMI = [0, 90, 300, 540, 810, 1050];
const SOGLIA = 0.97;
const FPS = 30;

const file = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? file(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const leggiJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));

const CARTELLA = await cartellaDiLavoro('inkpress ');
function strumento(nome, ...argomenti) {
  const r = spawnSync(process.execPath, [path.join(CARTELLA, 'strumenti', `${nome}.mjs`), ...argomenti], { cwd: CARTELLA, encoding: 'utf8' });
  return { ...r, testo: `${r.stdout}\n${r.stderr}` };
}

// ───────────── il modello ─────────────

test('modello inkpress: Video.tsx, piano.json da 1085 fotogrammi, niente parti di Remotion né del workbench', () => {
  assert.ok(fs.existsSync(path.join(MODELLO, 'src', 'Video.tsx')));
  for (const f of ['package.json', 'remotion.config.ts', 'src/workbench.ts', 'src/Root.tsx', 'src/index.ts', 'src/themes/manifest.tsx']) {
    assert.ok(!fs.existsSync(path.join(MODELLO, f)), `non deve esserci ${f}`);
  }
  const piano = leggiJson(path.join(MODELLO, 'piano.json'));
  assert.equal(piano.modello, 'inkpress');
  assert.equal(piano.voce, false);
  assert.equal(piano.durataFrame, 1085);
  const main = fs.readFileSync(path.join(MODELLO, 'src', 'aifl', 'Main.tsx'), 'utf8');
  assert.match(main, /export const AIFL_TOTAL = 1085;/);
  assert.ok(!fs.existsSync(path.join(MODELLO, 'public', 'audio')), 'gli audio non si copiano: li scarica os-engine');
  const sorgenti = file(path.join(MODELLO, 'src')).filter((f) => /\.tsx?$/.test(f));
  for (const f of sorgenti) {
    const testo = fs.readFileSync(f, 'utf8');
    const nome = path.relative(MODELLO, f);
    assert.doesNotMatch(testo, /from\s+['"]@remotion\/(?!motion-blur)/, nome);
    assert.doesNotMatch(testo, /<Audio\b/, `${nome}: gli effetti stanno in piano.effetti (traccia premixata)`);
    // commenti e scritte a schermo in italiano: niente cinese nel codice
    assert.doesNotMatch(testo, /[一-鿿]/, `${nome}: testo in cinese`);
  }
  // le pagine dimostrative sono tradotte (da loro escono anche le texture PNG del tema ink-press: sviluppo/inkpress-texture.mjs)
  const pagine = fs.readFileSync(path.join(MODELLO, 'src', 'themes', 'palette-assets.json'), 'utf8');
  assert.doesNotMatch(pagine, /[一-鿿]/, 'palette-assets.json: testo in cinese');
  assert.doesNotMatch(pagine, /YaHei/, 'palette-assets.json: font cinese');
});

test('modello inkpress: ogni effetto del piano è nel catalogo di os-engine o in suoni-extra.json', () => {
  const piano = leggiJson(path.join(MODELLO, 'piano.json'));
  const extra = leggiJson(path.join(SKILL, 'modello', 'suoni-extra.json'));
  for (const s of extra) {
    for (const k of ['id', 'tipo', 'categoria', 'titolo', 'url', 'licenza', 'sha256', 'durata']) assert.ok(s[k] !== undefined, `${s.id}: manca ${k}`);
    assert.match(s.url, /^https:\/\/assets\.mixkit\.co\/active_storage\/sfx\/\d+\/\d+-preview\.mp3$/);
    assert.match(s.sha256, /^[0-9a-f]{64}$/);
    assert.ok(!elencoSuoni().some((c) => c.id === s.id), `${s.id}: id già nel catalogo`);
  }
  const effetti = new Map([...elencoSuoni(), ...extra].filter((s) => s.tipo === 'effetto').map((s) => [s.id, s]));
  assert.ok(piano.effetti.length >= 30, `effetti: ${piano.effetti.length}`);
  for (const e of piano.effetti) {
    assert.ok(effetti.has(e.id), `effetto sconosciuto: ${e.id}`);
    assert.ok(Number.isInteger(e.frame) && e.frame >= 0 && e.frame < 1085, `${e.id}: frame ${e.frame}`);
    assert.ok(e.volume > 0 && e.volume <= 1, `${e.id}: volume ${e.volume}`);
  }
});

// ───────────── fotogrammi a confronto con Remotion ─────────────

test('inkpress: fotogrammi 0, 90, 300, 540, 810, 1050 con SSIM ≥ 0,97 rispetto al template reso con Remotion', { timeout: 600_000 }, async () => {
  const r0 = strumento('nuovo-video', 'ink-ssim', '--modello', 'inkpress');
  assert.equal(r0.status, 0, r0.testo);
  const r = strumento('fotogrammi', 'ink-ssim', '--frame', ...FOTOGRAMMI.map(String), '--singoli', '--tag', 'ssim');
  assert.equal(r.status, 0, r.testo);
  const qa = path.join(CARTELLA, 'video', 'ink-ssim', 'out', 'qa', 'ssim');
  const nostri = tempDir('inkpress-ssim-');
  for (const f of fs.readdirSync(qa).filter((n) => /^f\d{5}\.png$/.test(n))) fs.copyFileSync(path.join(qa, f), path.join(nostri, f));
  const esito = await confrontaCartelle(nostri, RIFERIMENTI);
  const valori = Object.entries(esito.valori).map(([n, v]) => `${n} ${v.toFixed(5)}`).join(', ');
  console.log(`SSIM inkpress: ${valori}`);
  for (const [nome, v] of Object.entries(esito.valori)) assert.ok(v >= SOGLIA, `${nome}: SSIM ${v} < ${SOGLIA} (${valori})`);
});

// ───────────── render del video intero ─────────────

test('inkpress: render.mjs di un video --modello inkpress dà un MP4 di 1085 fotogrammi esatti con l\'audio', { timeout: 1_200_000 }, () => {
  const r0 = strumento('nuovo-video', 'ink-render', '--modello', 'inkpress');
  assert.equal(r0.status, 0, r0.testo);
  const r = strumento('render', 'ink-render', '--bozza');
  assert.equal(r.status, 0, r.testo);
  const video = path.join(CARTELLA, 'video', 'ink-render', 'out', 'ink-render-bozza.mp4');
  assert.ok(fs.existsSync(video), r.testo);
  const p = spawnSync(percorsoFfprobe(), ['-v', 'error', '-count_frames', '-show_entries', 'format=duration:stream=codec_type,nb_read_frames', '-of', 'json', video], { encoding: 'utf8' });
  const dati = JSON.parse(p.stdout);
  const immagine = dati.streams.find((s) => s.codec_type === 'video');
  assert.equal(Number(immagine.nb_read_frames), 1085, `fotogrammi ${immagine.nb_read_frames}`);
  const durata = Number(dati.format.duration);
  assert.ok(Math.abs(durata - 1085 / FPS) <= 1 / FPS + 1e-3, `durata ${durata} s`);
  assert.ok(dati.streams.some((s) => s.codec_type === 'audio'), 'manca la traccia audio');
  // l'audio non è silenzio: gli effetti ci sono (il silenzio digitale dà -91 dB)
  const v = spawnSync(percorsoFfmpeg(), ['-hide_banner', '-i', video, '-map', '0:a', '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' });
  const picco = Number(v.stderr.match(/max_volume: (-?[\d.]+) dB/)?.[1]);
  assert.ok(picco > -30, `picco dell'audio ${picco} dB`);
});
