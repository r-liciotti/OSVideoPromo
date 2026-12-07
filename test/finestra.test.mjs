// Cattura di una finestra del Mac (strumenti/finestra.mjs), per il modo «browser dell'utente» di references/cattura.md.
// Si provano le parti pure: argomenti, lettura dell'elenco delle finestre stampato dallo script Swift, scelta della
// finestra, controllo Retina. La cattura vera (swift + screencapture) si prova solo su un Mac e non scatta nulla:
// controlla solo che lo strumento rifiuti un titolo che non c'è.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { cartellaDiLavoro } from './area.mjs';

const CARTELLA = await cartellaDiLavoro('finestra ');
const STRUMENTO = path.join(CARTELLA, 'strumenti', 'finestra.mjs');
const m = await import(pathToFileURL(STRUMENTO).href);

const lancia = (...argomenti) => {
  const r = spawnSync(process.execPath, [STRUMENTO, ...argomenti], { cwd: CARTELLA, encoding: 'utf8' });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr, testo: `${r.stdout}\n${r.stderr}` };
};

test('leggiArgomenti: nome, --titolo, --file, --app (predefinita Google Chrome) ed --elenco', () => {
  assert.deepEqual(m.leggiArgomenti(['promo', '--titolo', 'Suggestio · Domande', '--file', '03-domande.png']), {
    nome: 'promo', titolo: 'Suggestio · Domande', file: '03-domande.png', app: 'Google Chrome', elenco: false,
  });
  assert.equal(m.leggiArgomenti(['promo', '--titolo', 'X', '--file', 'a.png', '--app', 'Safari']).app, 'Safari');
  assert.deepEqual(m.leggiArgomenti(['--elenco']), { nome: undefined, titolo: undefined, file: undefined, app: 'Google Chrome', elenco: true });
  assert.throws(() => m.leggiArgomenti(['promo', '--titolo', 'X']), /--file/);
  assert.throws(() => m.leggiArgomenti(['promo', '--file', 'a.png']), /--titolo/);
  assert.throws(() => m.leggiArgomenti(['promo', '--titolo', 'X', '--file', '../fuori.png']), /file/);
  assert.throws(() => m.leggiArgomenti(['promo', '--titolo', 'X', '--file', 'a.jpg']), /png/);
  assert.throws(() => m.leggiArgomenti(['promo', '--boh']), /sconosciuta/);
  assert.throws(() => m.leggiArgomenti(['Promo', '--titolo', 'X', '--file', 'a.png']), /nome del video/);
});

test('leggiFinestre: una riga JSON per finestra, righe vuote o rotte saltate', () => {
  const uscita = [
    '{"id":101,"app":"Google Chrome","titolo":"Suggestio · Domande - Google Chrome","larghezza":1440,"altezza":900}',
    '',
    'avviso qualsiasi di swift',
    '{"id":7,"app":"Finder","titolo":"","larghezza":800,"altezza":600}',
  ].join('\n');
  assert.deepEqual(m.leggiFinestre(uscita), [
    { id: 101, app: 'Google Chrome', titolo: 'Suggestio · Domande - Google Chrome', larghezza: 1440, altezza: 900 },
    { id: 7, app: 'Finder', titolo: '', larghezza: 800, altezza: 600 },
  ]);
});

test('scegliFinestra: app esatta e titolo contenuto (senza maiuscole); nessuna o più finestre → errore chiaro', () => {
  const finestre = [
    { id: 1, app: 'Google Chrome', titolo: 'Suggestio · Domande', larghezza: 1440, altezza: 900 },
    { id: 2, app: 'Google Chrome', titolo: 'Suggestio · Albero', larghezza: 1440, altezza: 900 },
    { id: 3, app: 'Safari', titolo: 'Suggestio · Domande', larghezza: 1440, altezza: 900 },
  ];
  assert.equal(m.scegliFinestra(finestre, { app: 'Google Chrome', titolo: 'domande' }).id, 1);
  assert.throws(() => m.scegliFinestra(finestre, { app: 'Google Chrome', titolo: 'Template' }), /nessuna finestra/i);
  assert.throws(() => m.scegliFinestra(finestre, { app: 'Google Chrome', titolo: 'Suggestio' }), /2 finestre/);
});

test('scala: pixel della PNG diviso punti della finestra; avviso «schermo non Retina» se non è 2x', () => {
  assert.equal(m.scala({ larghezzaPx: 3584, larghezzaPunti: 1792 }), 2);
  assert.equal(m.avvisoRetina(2), null);
  assert.match(m.avvisoRetina(1), /schermo non Retina/);
});

test('misurePng: larghezza e altezza dall\'intestazione', () => {
  const file = path.join(CARTELLA, 'prova-misure.png');
  const b = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b, 0);
  b.write('IHDR', 12, 'latin1');
  b.writeUInt32BE(3584, 16);
  b.writeUInt32BE(2240, 20);
  fs.writeFileSync(file, b);
  assert.deepEqual(m.misurePng(file), { larghezza: 3584, altezza: 2240 });
});

test('fuori dal Mac: errore che rimanda alle schermate fatte dall\'utente', { skip: process.platform === 'darwin' ? 'su Mac lo strumento funziona' : false }, () => {
  const r = lancia('--elenco');
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /^ERRORE: .*solo sul Mac.*schermate/m);
});

test('sul Mac: un titolo che non c\'è non scatta nulla e lo dice', { skip: process.platform !== 'darwin' ? 'solo sul Mac' : false, timeout: 120_000 }, () => {
  assert.equal(spawnSync(process.execPath, [path.join(CARTELLA, 'strumenti', 'nuovo-video.mjs'), 'finestra-prova'], { cwd: CARTELLA }).status, 0);
  const r = lancia('finestra-prova', '--titolo', 'nessuna-finestra-con-questo-titolo-7d1c', '--file', 'x.png');
  assert.notEqual(r.status, 0, r.testo);
  assert.match(r.stderr, /^ERRORE: .*(nessuna finestra|swift)/im);
  assert.ok(!fs.existsSync(path.join(CARTELLA, 'video', 'finestra-prova', 'public', 'textures', 'grezze', 'x.png')));
});
