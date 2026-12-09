// Cattura di una finestra del Mac (strumenti/finestra.mjs), per il modo «browser dell'utente» di references/cattura.md.
// Si provano le parti pure: argomenti, lettura dell'elenco delle finestre stampato dallo script Swift, scelta della
// finestra, controllo Retina. La cattura vera (swift + screencapture) si prova solo su un Mac e non scatta nulla:
// controlla solo che lo strumento rifiuti un titolo che non c'è.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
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
    nome: 'promo', titolo: 'Suggestio · Domande', id: undefined, file: '03-domande.png', app: 'Google Chrome', elenco: false,
  });
  assert.equal(m.leggiArgomenti(['promo', '--titolo', 'X', '--file', 'a.png', '--app', 'Safari']).app, 'Safari');
  assert.deepEqual(m.leggiArgomenti(['--elenco']), { nome: undefined, titolo: undefined, id: undefined, file: undefined, app: 'Google Chrome', elenco: true });
  assert.throws(() => m.leggiArgomenti(['promo', '--titolo', 'X']), /--file/);
  assert.throws(() => m.leggiArgomenti(['promo', '--file', 'a.png']), /--titolo/);
  assert.throws(() => m.leggiArgomenti(['promo', '--titolo', 'X', '--file', '../fuori.png']), /file/);
  assert.throws(() => m.leggiArgomenti(['promo', '--titolo', 'X', '--file', 'a.jpg']), /png/);
  assert.throws(() => m.leggiArgomenti(['promo', '--boh']), /sconosciuta/);
  assert.throws(() => m.leggiArgomenti(['Promo', '--titolo', 'X', '--file', 'a.png']), /nome del video/);
});

test('leggiFinestre: una riga JSON per finestra, righe vuote o rotte saltate', () => {
  const uscita = [
    '{"id":101,"app":"Google Chrome","titolo":"Suggestio · Domande - Google Chrome","larghezza":1440,"altezza":900,"sulloSchermo":true}',
    '',
    'avviso qualsiasi di swift',
    '{"id":7,"app":"Finder","titolo":"","larghezza":800,"altezza":600}',
  ].join('\n');
  assert.deepEqual(m.leggiFinestre(uscita), [
    { id: 101, app: 'Google Chrome', titolo: 'Suggestio · Domande - Google Chrome', larghezza: 1440, altezza: 900, sulloSchermo: true },
    { id: 7, app: 'Finder', titolo: '', larghezza: 800, altezza: 600, sulloSchermo: false },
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

test('scegliFinestra: una finestra a tutto schermo (non «sullo schermo» per CoreGraphics) si trova; con due finestre dello stesso negozio si sceglie con --id', () => {
  const tuttoSchermo = [{ id: 9, app: 'Google Chrome', titolo: 'Negozio · Suggestio · Shopify', larghezza: 1792, altezza: 1120, sulloSchermo: false }];
  assert.equal(m.scegliFinestra(tuttoSchermo, { app: 'Google Chrome', titolo: 'negozio' }).id, 9);
  const due = [...tuttoSchermo, { id: 10, app: 'Google Chrome', titolo: 'Negozio · Assistenza · Shopify', larghezza: 2560, altezza: 1415, sulloSchermo: true }];
  // nessuna preferenza per quella sullo schermo: la finestra giusta può essere quella a tutto schermo
  assert.throws(() => m.scegliFinestra(due, { app: 'Google Chrome', titolo: 'negozio' }), /2 finestre.*--id.*9, 10/s);
  assert.equal(m.scegliFinestra(due, { app: 'Google Chrome', id: 9 }).id, 9);
  assert.throws(() => m.scegliFinestra(due, { app: 'Google Chrome', id: 99 }), /nessuna finestra.*id 99/);
  assert.equal(m.leggiArgomenti(['v', '--id', '9', '--file', 'a.png']).id, 9);
  assert.throws(() => m.leggiArgomenti(['v', '--id', 'nove', '--file', 'a.png']), /--id vuole il numero/);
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

test('percorsoGrezza: le schermate grezze (dati veri, non mascherati) vanno in out/grezze/, fuori da public/', () => {
  const p = m.percorsoGrezza(CARTELLA, 'negozio', '01-home.png');
  assert.equal(p, path.join(CARTELLA, 'video', 'negozio', 'out', 'grezze', '01-home.png'));
  assert.ok(!p.split(path.sep).includes('public'), 'public/ entra nel video e nell\'impronta dei pezzi');
});

// Permesso «Registrazione schermo» del terminale (lo stesso che usa lo strumento): senza, i titoli delle finestre sono
// vuoti e la prova passerebbe per il motivo sbagliato. → null se c'è, altrimenti il motivo per saltare la prova.
function senzaPermessoSchermo() {
  if (process.platform !== 'darwin') return 'solo sul Mac';
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'osvideopromo-permesso-'));
  try {
    const script = path.join(dir, 'permesso.swift');
    fs.writeFileSync(script, 'import CoreGraphics\nprint(CGPreflightScreenCaptureAccess())\n');
    const r = spawnSync('swift', [script], { encoding: 'utf8', timeout: 90_000 });
    if (r.error || r.status !== 0) return 'swift non disponibile (strumenti da riga di comando di Xcode)';
    return r.stdout.trim() === 'true' ? null : 'il terminale non ha il permesso «Registrazione schermo»: i titoli delle finestre sarebbero vuoti';
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('sul Mac, con il permesso «Registrazione schermo»: un titolo che non c\'è non scatta nulla e lo dice', { timeout: 240_000 }, (t) => {
  const motivo = senzaPermessoSchermo();
  if (motivo) return t.skip(motivo);
  assert.equal(spawnSync(process.execPath, [path.join(CARTELLA, 'strumenti', 'nuovo-video.mjs'), 'finestra-prova'], { cwd: CARTELLA }).status, 0);
  const r = lancia('finestra-prova', '--titolo', 'nessuna-finestra-con-questo-titolo-7d1c', '--file', 'x.png');
  assert.notEqual(r.status, 0, r.testo);
  assert.match(r.stderr, /^ERRORE: .*nessuna finestra/im);
  assert.ok(!fs.existsSync(m.percorsoGrezza(CARTELLA, 'finestra-prova', 'x.png')));
});

// ───────────── controllo dei dati personali nel testo della pagina ─────────────

const controlla = (testo, ...argomenti) => {
  const r = spawnSync(process.execPath, [path.join(CARTELLA, 'strumenti', 'controlla-testo.mjs'), ...argomenti], { cwd: CARTELLA, encoding: 'utf8', input: testo });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr, testo: `${r.stdout}\n${r.stderr}` };
};

test('controlla-testo: stesse ricerche di cattura.mjs (una sola funzione, in dati-personali.mjs)', async () => {
  const dati = await import(pathToFileURL(path.join(CARTELLA, 'strumenti', 'dati-personali.mjs')).href);
  const cattura = await import(pathToFileURL(path.join(CARTELLA, 'strumenti', 'cattura.mjs')).href);
  assert.equal(cattura.trovaDatiSensibili, dati.trovaDatiSensibili);
});

test('controlla-testo: email, telefono, IBAN e codice fiscale dal testo della pagina (stdin) → DA CONTROLLARE, mascherati, codice 2', () => {
  const testo = 'Ordine #1042 del 12/03/2024\nCliente: mario.rossi@esempio.it, tel. 333 123 4567\nIBAN IT60X0542811101000000123456\nCF RSSMRA80A01H501U';
  const r = controlla(testo);
  assert.equal(r.status, 2, r.testo);
  for (const tipo of ['email', 'telefono', 'IBAN', 'codice fiscale']) assert.match(r.stdout, new RegExp(`^DA CONTROLLARE: ${tipo}`, 'm'));
  // il rapporto non ripete i dati per intero
  for (const dato of ['mario.rossi@esempio.it', '333 123 4567', 'IT60X0542811101000000123456', 'RSSMRA80A01H501U']) assert.ok(!r.stdout.includes(dato), dato);
});

test('controlla-testo: testo pulito → «Nessun dato personale trovato», codice 0; anche da file', () => {
  const r = controlla('Tema Bold, 3 sezioni, prezzo 29,00 € dal 12/03/2024');
  assert.equal(r.status, 0, r.testo);
  assert.match(r.stdout, /^Nessun dato personale trovato/m);
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'osvideopromo-testo-')), 'pagina.txt');
  fs.writeFileSync(file, 'scrivi a info@negozio.it');
  const f = controlla('', file);
  assert.equal(f.status, 2, f.testo);
  assert.match(f.stdout, /^DA CONTROLLARE: email/m);
  fs.rmSync(path.dirname(file), { recursive: true, force: true });
});

test('controlla-testo --immagine: legge il testo dalla schermata (app in un riquadro che get_page_text non vede) e trova i dati', { skip: process.platform === 'darwin' ? false : 'solo Mac', timeout: 240_000 }, (t) => {
  const prova = spawnSync('swift', ['--version'], { encoding: 'utf8' });
  if (prova.error || prova.status !== 0) return t.skip('swift non disponibile (strumenti da riga di comando di Xcode)');
  // pagina-con-dati.png: riquadro con email e telefono inventati (mario.rossi@esempio.it, 347 123 4567)
  const r = controlla('', '--immagine', path.join(import.meta.dirname, 'dati', 'pagina-con-dati.png'));
  assert.equal(r.status, 2, r.testo);
  assert.match(r.stdout, /^DA CONTROLLARE: email/m);
  assert.match(r.stdout, /^DA CONTROLLARE: telefono/m);
  assert.ok(!r.stdout.includes('mario.rossi@esempio.it'));
});

test('controlla-testo --immagine: senza file o con un file che non c\'è → ERRORE, codice 1', () => {
  assert.equal(controlla('', '--immagine').status, 1);
  const r = controlla('', '--immagine', 'non-esiste.png');
  assert.equal(r.status, 1, r.testo);
  assert.match(r.stderr, /^ERRORE: /m);
});
