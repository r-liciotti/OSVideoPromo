// Componenti di src/lib compilati e resi davvero da os-engine: la composizione ProvaLib (test/dati/prova-lib) li usa
// tutti; si rendono i fotogrammi 0, 30 e 60. Più un controllo sul codice: niente three né @react-three.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ffmpeg } from 'os-engine/ffmpeg';
import { renderFotogrammi } from 'os-engine/render';
import { RADICE_REPO, SKILL, tempDir } from './area.mjs';

const LIB = path.join(SKILL, 'modello', 'src', 'lib');

const file = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? file(path.join(dir, e.name)) : [path.join(dir, e.name)]));

test('i componenti di lib non importano three né @react-three e non richiamano FlatPanel né camera', () => {
  const sorgenti = file(LIB).filter((f) => /\.tsx?$/.test(f));
  assert.ok(sorgenti.length >= 9, `file trovati: ${sorgenti.length}`);
  for (const f of sorgenti) {
    const testo = fs.readFileSync(f, 'utf8');
    assert.doesNotMatch(testo, /from\s+['"](three|@react-three\/[^'"]*)['"]|require\(\s*['"](three|@react-three)/, path.relative(LIB, f));
    assert.doesNotMatch(testo, /FlatPanel|helpers\/camera|from\s+['"]\.\/camera['"]/, path.relative(LIB, f));
    assert.doesNotMatch(testo, /from\s+['"]@remotion\/(?!motion-blur)/, path.relative(LIB, f));
  }
  assert.ok(!fs.existsSync(path.join(LIB, 'FlatPanel.tsx')));
  assert.ok(!fs.existsSync(path.join(LIB, 'helpers', 'camera.tsx')));
});

test('ProvaLib (PageCam, ClipCard, DigitRoll, FlashCut, Caption, VerticalTicker) rende i fotogrammi 0, 30 e 60', { timeout: 300_000 }, async () => {
  const pub = tempDir('prova-lib-public-');
  // schermata di prova (PNG con un gradiente) e filmato di 1 s: li crea l'FFmpeg di os-engine, nessun file nel repository
  ffmpeg(['-f', 'lavfi', '-i', 'gradients=s=1920x1080:d=1:n=3', '-frames:v', '1', path.join(pub, 'pagina.png')]);
  ffmpeg(['-f', 'lavfi', '-i', 'testsrc=s=256x256:r=30:d=1', '-c:v', 'mpeg4', path.join(pub, 'clip.mp4')]);
  const cartella = tempDir('prova-lib-fotogrammi-');
  const png = await renderFotogrammi({
    ingresso: path.join(RADICE_REPO, 'test', 'dati', 'prova-lib', 'ingresso.tsx'),
    composizione: 'ProvaLib', fotogrammi: [0, 30, 60], cartella, publicDir: pub, schede: 1,
  });
  assert.equal(png.length, 3);
  const dimensioni = new Set();
  for (const p of png) {
    const buf = fs.readFileSync(p);
    assert.deepEqual([...buf.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47], `${p} non è un PNG`);
    assert.equal(buf.readUInt32BE(16), 1920);
    assert.equal(buf.readUInt32BE(20), 1080);
    assert.ok(buf.length > 20_000, `${path.basename(p)} troppo piccolo (${buf.length} byte): fotogramma vuoto?`);
    dimensioni.add(buf.length);
  }
  assert.ok(dimensioni.size > 1, 'i tre fotogrammi sono identici: le animazioni non girano');
});
