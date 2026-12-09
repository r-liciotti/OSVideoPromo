// Analisi del ritmo (strumenti/ritmo.mjs): battiti e colpi del brano scelto → video/<nome>/audio/ritmo.json e
// piano.musica.battiti (secondi). Con uv: librosa. Senza uv: i bpm del catalogo, fase 0 (punto di revisione 4).
// I test con il vero uv si saltano se sulla macchina non c'è: qui non si scarica mai nulla.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { ffmpeg } from 'os-engine/ffmpeg';
import { elencoSuoni, suonoPresente } from 'os-engine/suoni';
import { percorsoUv as uvPrepara } from '../skill/osvideopromo/prepara.mjs';
import { cartellaDiLavoro, tempDir } from './area.mjs';

const CARTELLA = await cartellaDiLavoro('ritmo ');
const { percorsoUv } = await import(pathToFileURL(path.join(CARTELLA, 'strumenti', 'uv.mjs')).href);

const BRANO = 'bgm/house-vibez';
const voceCatalogo = elencoSuoni().find((s) => s.id === BRANO);
const NO_BRANO = suonoPresente(BRANO) ? false : `il brano ${BRANO} non è scaricato (npx os-engine-strumenti)`;
const ERRORE_SENZA_BPM = 'ERRORE: Ritmo non disponibile per questo brano: scegline uno ritmato del catalogo';

function ritmo(...argomenti) {
  const r = spawnSync(process.execPath, [path.join(CARTELLA, 'strumenti', 'ritmo.mjs'), ...argomenti], { cwd: CARTELLA, encoding: 'utf8' });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr, testo: `${r.stdout}\n${r.stderr}` };
}

// Cartella del video con un piano.json (con o senza musica).
function video(nome, piano = {}) {
  const dir = path.join(CARTELLA, 'video', nome);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'piano.json'), JSON.stringify({ nome, ...piano }, null, 2));
  return dir;
}
const leggi = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

// uv della cartella di lavoro: un eseguibile qualsiasi collegato in .osvideopromo/uv/
function mettiUv(origine) {
  const cartellaUv = path.join(CARTELLA, '.osvideopromo', 'uv');
  fs.mkdirSync(cartellaUv, { recursive: true });
  const exe = path.join(cartellaUv, process.platform === 'win32' ? 'uv.exe' : 'uv');
  fs.rmSync(exe, { force: true });
  if (typeof origine === 'string' && origine.startsWith('#!')) fs.writeFileSync(exe, origine, { mode: 0o755 });
  else fs.symlinkSync(origine, exe);
  return exe;
}
const togliUv = () => fs.rmSync(path.join(CARTELLA, '.osvideopromo', 'uv'), { recursive: true, force: true });

// ───────────── percorso di uv ─────────────

test('uv.mjs: percorsoUv uguale a quello di prepara.mjs (Mac, Windows) e null se uv non c\'è', () => {
  togliUv();
  assert.equal(percorsoUv(CARTELLA), null);
  assert.equal(uvPrepara(CARTELLA), null);
  for (const piattaforma of ['darwin', 'win32']) {
    const exe = path.join(CARTELLA, '.osvideopromo', 'uv', piattaforma === 'win32' ? 'uv.exe' : 'uv');
    fs.mkdirSync(path.dirname(exe), { recursive: true });
    fs.writeFileSync(exe, '');
    assert.equal(percorsoUv(CARTELLA, { piattaforma }), uvPrepara(CARTELLA, { piattaforma }), piattaforma);
    assert.equal(percorsoUv(CARTELLA, { piattaforma }), exe);
    fs.rmSync(exe);
  }
  togliUv();
});

// ───────────── senza uv: bpm del catalogo ─────────────

test('senza uv: bpm del catalogo, fase 0, avviso, ritmo.json e piano.musica.battiti', { skip: NO_BRANO }, () => {
  togliUv();
  const dir = video('ritmo-catalogo', { musica: { id: BRANO, volume: 0.4 } });
  const r = ritmo('ritmo-catalogo', BRANO);
  assert.equal(r.status, 0, r.testo);
  assert.match(r.stdout, /AVVISO: .*bpm del catalogo/);
  const j = leggi(path.join(dir, 'audio', 'ritmo.json'));
  assert.equal(j.origine, 'catalogo');
  assert.equal(j.bpm, voceCatalogo.bpm);
  assert.equal(j.fase, 0);
  assert.deepEqual(j.colpi, { kick: [], snare: [], hihat: [] });
  const T = 60 / voceCatalogo.bpm;
  assert.equal(j.battiti[0], 0);
  assert.ok(Math.abs(j.battiti[10] - 10 * T) < 1e-3);
  assert.ok(j.battiti.at(-1) < voceCatalogo.durata + 0.01 && j.battiti.at(-1) > voceCatalogo.durata - T - 0.01, 'battiti su tutta la durata del brano');
  const piano = leggi(path.join(dir, 'piano.json'));
  assert.deepEqual(piano.musica.battiti, j.battiti);
  assert.equal(piano.musica.id, BRANO, 'il resto della musica resta com\'era');
  assert.equal(piano.musica.volume, 0.4);
});

test('senza uv e senza musica nel piano: la musica del piano diventa il brano analizzato', { skip: NO_BRANO }, () => {
  togliUv();
  const dir = video('ritmo-senza-musica');
  assert.equal(ritmo('ritmo-senza-musica', BRANO).status, 0);
  const piano = leggi(path.join(dir, 'piano.json'));
  assert.equal(piano.musica.id, BRANO);
  assert.ok(piano.musica.battiti.length > 100);
});

test('senza uv, con musica.inizio nel piano: battiti in tempo del video (spostati di inizio, nessuno prima di 0)', { skip: NO_BRANO }, () => {
  togliUv();
  const T = 60 / voceCatalogo.bpm;
  const inizio = 16 * T + 0.1;
  const dir = video('ritmo-inizio', { musica: { id: BRANO, volume: 0.4, inizio } });
  const r = ritmo('ritmo-inizio', BRANO);
  assert.equal(r.status, 0, r.testo);
  const j = leggi(path.join(dir, 'audio', 'ritmo.json'));
  assert.equal(j.inizio, inizio);
  assert.ok(j.battiti[0] >= 0);
  // il battito 17 del brano è il primo dopo inizio: nel video cade a 17T - inizio
  assert.ok(Math.abs(j.battiti[0] - (17 * T - inizio)) < 1e-3, `primo battito ${j.battiti[0]}`);
  assert.ok(j.fase >= 0 && j.fase < T);
  const piano = leggi(path.join(dir, 'piano.json'));
  assert.deepEqual(piano.musica.battiti, j.battiti);
  assert.equal(piano.musica.inizio, inizio);
});

test('ritmo.json annota sempre il brano analizzato e «inizio», anche 0', { skip: NO_BRANO }, () => {
  togliUv();
  const dir = video('ritmo-annota', { musica: { id: BRANO } });
  assert.equal(ritmo('ritmo-annota', BRANO).status, 0);
  const j = leggi(path.join(dir, 'audio', 'ritmo.json'));
  assert.deepEqual(j.brano, { id: BRANO });
  assert.equal(j.inizio, 0);
});

test('brano diverso da piano.musica: il piano passa al brano analizzato, «inizio» si toglie, con un avviso', { skip: NO_BRANO }, () => {
  togliUv();
  const dir = video('ritmo-cambio', { musica: { id: 'bgm/vecchio', volume: 0.3, inizio: 4.2 } });
  const r = ritmo('ritmo-cambio', BRANO);
  assert.equal(r.status, 0, r.testo);
  assert.match(r.stdout, /AVVISO: .*bgm\/vecchio.*bgm\/house-vibez/);
  assert.match(r.stdout, /inizio/);
  const piano = leggi(path.join(dir, 'piano.json'));
  assert.equal(piano.musica.id, BRANO);
  assert.equal(piano.musica.file, undefined);
  assert.equal(piano.musica.inizio, undefined, 'l\'inizio del brano vecchio non vale per il nuovo');
  assert.equal(piano.musica.volume, 0.3, 'il volume resta');
  const j = leggi(path.join(dir, 'audio', 'ritmo.json'));
  assert.equal(j.inizio, 0);
  assert.equal(j.battiti[0], 0, 'battiti del brano nuovo dall\'inizio, non spostati');
  assert.deepEqual(piano.musica.battiti, j.battiti);
});

test('piano.musica con un file e analisi di un id: il file si sostituisce con l\'id', { skip: NO_BRANO }, () => {
  togliUv();
  const dir = video('ritmo-cambio-file', { musica: { file: 'audio/brano.wav' } });
  const r = ritmo('ritmo-cambio-file', BRANO);
  assert.equal(r.status, 0, r.testo);
  assert.match(r.stdout, /AVVISO: /);
  const piano = leggi(path.join(dir, 'piano.json'));
  assert.equal(piano.musica.id, BRANO);
  assert.equal(piano.musica.file, undefined);
});

test('senza uv e un brano senza bpm (file): esce con «Ritmo non disponibile per questo brano»', () => {
  togliUv();
  const dir = video('ritmo-senza-bpm');
  const file = path.join(tempDir('ritmo brano '), 'brano.wav');
  ffmpeg(['-f', 'lavfi', '-i', 'sine=f=440:d=2', '-ar', '48000', '-ac', '1', file]);
  const r = ritmo('ritmo-senza-bpm', file);
  assert.equal(r.status, 1);
  assert.equal(r.stderr.trim(), ERRORE_SENZA_BPM);
  assert.ok(!fs.existsSync(path.join(dir, 'audio', 'ritmo.json')));
  assert.equal(leggi(path.join(dir, 'piano.json')).musica, undefined);
});

test('brano sconosciuto e video inesistente: errori chiari', () => {
  video('ritmo-errori');
  const a = ritmo('ritmo-errori', 'bgm/non-esiste');
  assert.equal(a.status, 1);
  assert.match(a.stderr, /^ERRORE: .*non-esiste/);
  const b = ritmo('ritmo-non-creato', BRANO);
  assert.equal(b.status, 1);
  assert.match(b.stderr, /^ERRORE: /);
  const c = ritmo('ritmo-errori');
  assert.equal(c.status, 1);
  assert.match(c.stderr, /^ERRORE: .*uso/i);
});

// ───────────── con uv ─────────────

const RISPOSTA = { bpm: 123.02, fase: 0.21, battiti: [0.21, 0.6979, 1.1858], colpi: { kick: [0.21, 0.7], snare: [0.45], hihat: [0.1, 0.3] } };
const PROVA_POSIX = process.platform === 'win32' ? 'uv finto di prova solo su Mac' : false;

test('con uv (finto): lancia «uv run --no-build --python 3.11 --with librosa --with scipy python ritmo.py <file>» e scrive origine «librosa»', { skip: PROVA_POSIX || NO_BRANO }, () => {
  const registro = path.join(tempDir('ritmo uv '), 'argomenti.json');
  mettiUv(`#!/bin/sh\nnode -e 'require("fs").writeFileSync(process.argv[1], JSON.stringify(process.argv.slice(2)))' "${registro}" "$@"\necho '${JSON.stringify(RISPOSTA)}'\n`);
  const dir = video('ritmo-uv-finto', { musica: { id: BRANO } });
  const r = ritmo('ritmo-uv-finto', BRANO);
  togliUv();
  assert.equal(r.status, 0, r.testo);
  const argomenti = leggi(registro);
  // --no-build: solo pacchetti già compilati. Sui Mac Intel le ultime numba/llvmlite non hanno il pacchetto pronto e
  // uv proverebbe a compilarle (serve LLVM, fallisce): con --no-build sceglie le ultime versioni pronte.
  assert.deepEqual(argomenti.slice(0, 9), ['run', '--no-build', '--python', '3.11', '--with', 'librosa', '--with', 'scipy', 'python']);
  assert.equal(path.basename(argomenti[9]), 'ritmo.py');
  assert.ok(fs.existsSync(argomenti[9]));
  assert.ok(argomenti[10].endsWith('.wav'), 'il brano arriva a librosa come WAV mono (lo legge qualunque formato)');
  const j = leggi(path.join(dir, 'audio', 'ritmo.json'));
  // battitiCassa: il kick a 0,7 s è a 0,06 fotogrammi dal battito 0,6979 (lo prende, senza avviso); il terzo battito
  // non ha kick vicino e resta sé stesso
  assert.deepEqual(j, { ...RISPOSTA, origine: 'librosa', brano: { id: BRANO }, inizio: 0, battitiCassa: [0.21, 0.7, 1.1858] });
  assert.deepEqual(leggi(path.join(dir, 'piano.json')).musica.battiti, RISPOSTA.battiti);
  assert.ok(!r.stdout.includes('AVVISO'));
  assert.deepEqual(fs.readdirSync(path.join(dir, 'audio')), ['ritmo.json'], 'nessun file provvisorio rimasto');
});

test('con uv (finto) e la cassa 3 fotogrammi dopo la griglia: battitiCassa sui kick veri e un AVVISO', { skip: PROVA_POSIX || NO_BRANO }, () => {
  // come cat-walk: il kick del secondo battito arriva 0,1 s (3 fotogrammi) dopo; uno a 0,3 s dal battito non conta
  const risposta = { ...RISPOSTA, colpi: { ...RISPOSTA.colpi, kick: [0.21, 0.7979, 1.4858] } };
  mettiUv(`#!/bin/sh\necho '${JSON.stringify(risposta)}'\n`);
  const dir = video('ritmo-cassa-tardi', { musica: { id: BRANO } });
  const r = ritmo('ritmo-cassa-tardi', BRANO);
  togliUv();
  assert.equal(r.status, 0, r.testo);
  assert.deepEqual(leggi(path.join(dir, 'audio', 'ritmo.json')).battitiCassa, [0.21, 0.7979, 1.1858]);
  assert.match(r.stdout, /AVVISO: in 1 battiti su 3 la cassa vera è a 2 o più fotogrammi dalla griglia \(fino a \+3\): i tagli vanno su battitiCassa/);
  assert.deepEqual(leggi(path.join(dir, 'piano.json')).musica.battiti, RISPOSTA.battiti, 'i battiti del piano restano la griglia (monta-audio.mjs)');
});

test('con uv che non riesce: si passa ai bpm del catalogo, con l\'avviso', { skip: PROVA_POSIX || NO_BRANO }, () => {
  mettiUv('#!/bin/sh\necho "nessuna rete" >&2\nexit 1\n');
  const dir = video('ritmo-uv-rotto', { musica: { id: BRANO } });
  const r = ritmo('ritmo-uv-rotto', BRANO);
  togliUv();
  assert.equal(r.status, 0, r.testo);
  assert.match(r.stdout, /AVVISO: /);
  assert.equal(leggi(path.join(dir, 'audio', 'ritmo.json')).origine, 'catalogo');
});

// uv vero: si usa quello che c'è sulla macchina (cartella dei test: .osvideopromo/uv/ → collegamento), mai scaricato.
const uvVero = (() => {
  const candidati = [process.env.OSVIDEOPROMO_UV, path.join(os.homedir(), '.local', 'bin', 'uv'), '/usr/local/bin/uv', '/opt/homebrew/bin/uv'].filter(Boolean);
  const dalPath = spawnSync(process.platform === 'win32' ? 'where' : 'which', ['uv'], { encoding: 'utf8' });
  if (dalPath.status === 0) candidati.push(dalPath.stdout.split(/\r?\n/)[0].trim());
  return candidati.find((p) => fs.existsSync(p)) ?? null;
})();

test('con uv vero e un brano bgm del catalogo: origine «librosa» e bpm entro ±2 da quello del catalogo', { skip: uvVero ? NO_BRANO : 'uv non è installato su questa macchina (e i test non scaricano nulla)', timeout: 600000 }, () => {
  mettiUv(uvVero);
  const dir = video('ritmo-librosa', { musica: { id: BRANO } });
  const r = ritmo('ritmo-librosa', BRANO);
  togliUv();
  assert.equal(r.status, 0, r.testo);
  const j = leggi(path.join(dir, 'audio', 'ritmo.json'));
  assert.equal(j.origine, 'librosa');
  assert.ok(Math.abs(j.bpm - voceCatalogo.bpm) <= 2, `bpm ${j.bpm} contro ${voceCatalogo.bpm} del catalogo`);
  assert.ok(j.colpi.kick.length > 20);
  assert.deepEqual(leggi(path.join(dir, 'piano.json')).musica.battiti, j.battiti);
});

// Brani con colpi a ogni ottavo (bgm/cat-walk, 130 bpm): la copertura dei kick è uguale sulla griglia a 1x e a 2x, e il
// controllo metà/doppio sceglieva 260 bpm. Un tempo fuori da 70–180 bpm non è un battito da taglio: si resta nell'intervallo.
const RITMATI = elencoSuoni().filter((s) => s.tipo === 'brano-ritmato' && s.bpm > 0 && suonoPresente(s.id));
for (const brano of RITMATI) {
  test(`con uv vero, ${brano.id}: bpm entro ±2 da quello del catalogo (niente metà o doppio) e dentro 70–180`, { skip: uvVero ? false : 'uv non è installato su questa macchina (e i test non scaricano nulla)', timeout: 600000 }, () => {
    mettiUv(uvVero);
    const nome = `ritmo-${brano.id.replace(/\W+/g, '-')}`;
    const dir = video(nome, { musica: { id: brano.id } });
    const r = ritmo(nome, brano.id);
    togliUv();
    assert.equal(r.status, 0, r.testo);
    const j = leggi(path.join(dir, 'audio', 'ritmo.json'));
    assert.equal(j.origine, 'librosa');
    assert.ok(j.bpm >= 70 && j.bpm <= 180, `bpm ${j.bpm} fuori da 70–180`);
    assert.ok(Math.abs(j.bpm - brano.bpm) <= 2, `bpm ${j.bpm} contro ${brano.bpm} del catalogo`);
  });
}
