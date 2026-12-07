// Preparazione della cartella di lavoro (skill/osvideopromo/prepara.mjs). Nessuna rete: scaricamenti ed esecuzioni sono finti.
import { computeExecutablePath, Browser } from '@puppeteer/browsers';
import { versioniStrumenti } from 'os-engine/strumenti';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { RADICE_REPO, SKILL, tempDir } from './area.mjs';
import {
  cartellaLavoroPredefinita, eseguiQuieto, estraiArchivio, installaModello, leggiConfigurazione, leggiStato, npmDi, packageCliente,
  PARTI_GESTITE, PASSI_FACOLTATIVI, passiDaFare, PASSI, percorsoChromeFinestra, percorsoUv, prepara, scaricaUv, VERSIONE_UV, VIDEO_PROVA,
} from '../skill/osvideopromo/prepara.mjs';

// Esegue fn con le variabili d'ambiente indicate (undefined = tolta), poi le rimette com'erano.
function conAmbiente(variabili, fn) {
  const prima = Object.fromEntries(Object.keys(variabili).map((k) => [k, process.env[k]]));
  for (const [k, v] of Object.entries(variabili)) v === undefined ? delete process.env[k] : (process.env[k] = v);
  try {
    return fn();
  } finally {
    for (const [k, v] of Object.entries(prima)) v === undefined ? delete process.env[k] : (process.env[k] = v);
  }
}

const scriviFile = (file, testo) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, testo);
};
const progetto = JSON.parse(fs.readFileSync(path.join(RADICE_REPO, 'package.json'), 'utf8'));
const MOTORE = leggiConfigurazione(SKILL).motore;
const NOMI_PASSI = ['modello', 'dipendenze', 'strumenti', 'chrome-finestra', 'ritmo', 'verifica'];
const tuttiOk = () => Object.fromEntries(NOMI_PASSI.map((p) => [p, { ok: true, data: 'x', secondi: 1 }]));
const CONFIG = { versione: '1.0.0', motore: { versione: '0.4.1', url: 'https://esempio.it/os-engine.tgz' } };
// Fine del log della preparazione, per capire da un test fallito come è finito un comando.
const codaLog = (cartella) => {
  try { return `log della preparazione:\n${fs.readFileSync(path.join(cartella, '.osvideopromo', 'preparazione.log'), 'utf8').split('\n').slice(-30).join('\n')}`; } catch { return 'log della preparazione assente'; }
};

// Cartella di lavoro con spazi e accento; node_modules collegato a quello del repository (motore 0.4.1 già installato).
function cartellaDiLavoro(prefisso = 'lavoro ') {
  const cartella = path.join(tempDir(prefisso), 'Video promo à');
  fs.mkdirSync(cartella, { recursive: true });
  fs.symlinkSync(path.join(RADICE_REPO, 'node_modules'), path.join(cartella, 'node_modules'), 'dir');
  return cartella;
}

// Esecutore finto: registra i comandi; `comportamento(comando, argomenti, opzioni)` può restituire un esito o fallire.
function finto(comportamento = () => null) {
  const chiamate = [];
  const esegui = async (comando, argomenti, opzioni) => {
    const riga = argomenti.join(' ');
    chiamate.push({ comando, argomenti, riga, opzioni });
    const r = comportamento(comando, argomenti, opzioni);
    return r ?? { ok: true, codice: 0, ultimeRighe: [] };
  };
  return { esegui, chiamate };
}
const fallisce = (testo) => ({ ok: false, codice: 1, ultimeRighe: [testo] });
const eVerifica = (argomenti) => argomenti.some((a) => a.endsWith('render.mjs')) && argomenti.includes('prova');
const eChrome = (argomenti) => argomenti.includes('--input-type=module');
const eUv = (comando) => path.basename(comando).startsWith('uv');
const eFfprobe = (comando) => path.basename(comando).startsWith('ffprobe');

// Esecutore che fa riuscire tutto, compreso il video di prova (creato dalla finta render.mjs prova) e la sua durata.
function tuttoRiesce({ durata = '3.5', aggiungi = () => null } = {}) {
  return finto((comando, argomenti, opzioni) => {
    const extra = aggiungi(comando, argomenti, opzioni);
    if (extra) return extra;
    if (eVerifica(argomenti)) scriviFile(path.join(opzioni.cwd, VIDEO_PROVA), 'mp4');
    if (eFfprobe(comando)) return { ok: true, codice: 0, ultimeRighe: [durata] };
    return null;
  });
}

// uv finto: «scarica» un file e «estrae» come l'archivio vero (cartella con dentro uv o uv.exe).
function uvFinto(sistema) {
  const scaricati = [];
  const nome = sistema.piattaforma === 'win32' ? 'uv.exe' : 'uv';
  return {
    scaricati,
    scarica: async ({ url, destinazione }) => {
      scaricati.push(url);
      scriviFile(destinazione, 'archivio finto');
    },
    estrai: async ({ archivio, destinazione }) => {
      assert.ok(fs.existsSync(archivio), 'l\'archivio deve essere già sul disco');
      scriviFile(path.join(destinazione, 'uv-cartella', nome), 'binario finto');
    },
  };
}
const SISTEMA = { piattaforma: 'darwin', arch: 'x64' };

async function preparaCon(cartella, { esegui, sistema = SISTEMA, uv = uvFinto(sistema), testo } = {}) {
  const esito = await prepara({
    cartella, dirSkill: SKILL, esegui, stampa: testo ? (t) => { testo.push(t); } : () => {}, sistema, scarica: uv.scarica, estrai: uv.estrai,
  });
  return { esito, uv };
}

// ───────────── configurazione, cartella, package.json ─────────────
test('leggiConfigurazione: versione della skill e motore da skill.json', () => {
  conAmbiente({ OSVIDEOPROMO_MOTORE_URL: undefined }, () => {
    const c = leggiConfigurazione(SKILL);
    assert.deepEqual(c, JSON.parse(fs.readFileSync(path.join(SKILL, 'skill.json'), 'utf8')));
    assert.equal(c.motore.versione, '0.4.1');
    assert.equal(c.motore.url, 'https://github.com/r-liciotti/os-engine/releases/download/v0.4.1/os-engine-0.4.1.tgz');
  });
});

test('leggiConfigurazione: OSVIDEOPROMO_MOTORE_URL sostituisce l\'indirizzo del motore', () => {
  conAmbiente({ OSVIDEOPROMO_MOTORE_URL: 'file:///tmp/os-engine-0.4.1.tgz' }, () => {
    const c = leggiConfigurazione(SKILL);
    assert.equal(c.motore.url, 'file:///tmp/os-engine-0.4.1.tgz');
    assert.equal(c.motore.versione, '0.4.1');
  });
});

test('cartellaLavoroPredefinita: Documents/VideoPromo su Mac e Windows', () => {
  conAmbiente({ OSVIDEOPROMO_CARTELLA: undefined }, () => {
    assert.equal(cartellaLavoroPredefinita({ piattaforma: 'darwin', casa: '/Users/Mario Rossi' }), '/Users/Mario Rossi/Documents/VideoPromo');
    assert.equal(cartellaLavoroPredefinita({ piattaforma: 'win32', casa: 'C:\\Users\\Mario Rossi' }), 'C:\\Users\\Mario Rossi\\Documents\\VideoPromo');
  });
  conAmbiente({ OSVIDEOPROMO_CARTELLA: '/tmp/Video promo à' }, () => {
    assert.equal(cartellaLavoroPredefinita({ piattaforma: 'darwin', casa: '/Users/x' }), path.resolve('/tmp/Video promo à'));
  });
});

test('packageCliente: motore dall\'indirizzo HTTPS, puppeteer-core e react con le versioni del repository, niente git né typescript', () => {
  const pkg = packageCliente(CONFIG);
  assert.equal(pkg.private, true);
  assert.equal(pkg.type, 'module');
  assert.equal(pkg.dependencies['os-engine'], CONFIG.motore.url);
  for (const nome of ['puppeteer-core', 'react', 'react-dom']) {
    assert.equal(pkg.dependencies[nome], progetto.devDependencies[nome], nome);
  }
  assert.match(pkg.dependencies['puppeteer-core'], /^\d+\.\d+\.\d+$/, 'versione esatta, senza ^ o ~');
  const tutti = { ...pkg.dependencies, ...pkg.devDependencies };
  for (const [nome, valore] of Object.entries(tutti)) assert.doesNotMatch(String(valore), /github:|git\+/, `${nome}: ${valore}`);
  assert.equal(tutti.typescript, undefined);
});

// ───────────── passi e stato ─────────────
test('PASSI: l\'ordine dei sei passi', () => {
  assert.deepEqual(PASSI, NOMI_PASSI);
});

test('passiDaFare: stato vuoto, tutto fatto, motore cambiato, passo fallito', () => {
  assert.deepEqual(passiDaFare({ passi: {} }, CONFIG), NOMI_PASSI);
  const pronto = { versioneSkill: '1.0.0', versioneMotore: '0.4.1', passi: tuttiOk() };
  assert.deepEqual(passiDaFare(pronto, CONFIG), []);
  assert.deepEqual(passiDaFare({ ...pronto, versioneMotore: '0.4.0' }, CONFIG), NOMI_PASSI.slice(1));
  assert.deepEqual(passiDaFare({ ...pronto, versioneSkill: '0.9.0' }, CONFIG), NOMI_PASSI);
  assert.deepEqual(passiDaFare({ ...pronto, passi: { ...tuttiOk(), strumenti: { ok: false, errore: 'x' } } }, CONFIG), NOMI_PASSI.slice(2));
  const { dipendenze: _d, ...senzaDipendenze } = tuttiOk();
  assert.deepEqual(passiDaFare({ ...pronto, passi: senzaDipendenze }, CONFIG), NOMI_PASSI.slice(1));
});

test('leggiStato: cartella senza stato', () => {
  assert.deepEqual(leggiStato(path.join(tempDir('stato à '), 'non esiste')), { passi: {} });
});

// ───────────── modello ─────────────
test('installaModello: sostituisce le parti gestite, non tocca video/, .osvideopromo/ e node_modules/', () => {
  assert.deepEqual(PARTI_GESTITE, ['src', 'strumenti', 'tsconfig.json', 'prova', 'suoni-extra.json', 'inkpress', 'galleria']);
  const dirSkill = path.join(tempDir('skill finta '), 'skill');
  fs.copyFileSync(path.join(SKILL, 'skill.json'), (fs.mkdirSync(dirSkill, { recursive: true }), path.join(dirSkill, 'skill.json')));
  scriviFile(path.join(dirSkill, 'modello/src/index.ts'), 'nuovo');
  scriviFile(path.join(dirSkill, 'modello/strumenti/render.mjs'), 'render');
  scriviFile(path.join(dirSkill, 'modello/tsconfig.json'), '{}');
  scriviFile(path.join(dirSkill, 'modello/prova/piano.json'), '{}');
  scriviFile(path.join(dirSkill, 'modello/suoni-extra.json'), '[]');
  scriviFile(path.join(dirSkill, 'modello/inkpress/piano.json'), '{}');
  scriviFile(path.join(dirSkill, 'modello/galleria/library.html'), 'nuova pagina');
  scriviFile(path.join(dirSkill, 'modello/galleria/media/dev.mp4'), 'della skill: non si copia');
  for (const nome of ['lavoro ', 'Video promo à ']) {
    const cartella = path.join(tempDir(nome), 'Video promo à');
    scriviFile(path.join(cartella, 'video/x/piano.json'), '{"titolo":"mio"}');
    scriviFile(path.join(cartella, 'src/vecchio.ts'), 'vecchio');
    scriviFile(path.join(cartella, 'galleria/vecchia.html'), 'vecchia');
    scriviFile(path.join(cartella, 'galleria/media/a.mp4'), 'scaricato: resta');
    scriviFile(path.join(cartella, 'node_modules/segno.txt'), 'resta');
    scriviFile(path.join(cartella, '.osvideopromo/stato.json'), '{"passi":{}}');
    installaModello(cartella, dirSkill);
    assert.equal(fs.readFileSync(path.join(cartella, 'video/x/piano.json'), 'utf8'), '{"titolo":"mio"}');
    assert.ok(!fs.existsSync(path.join(cartella, 'src/vecchio.ts')));
    for (const f of ['src/index.ts', 'strumenti/render.mjs', 'tsconfig.json', 'prova/piano.json', 'suoni-extra.json', 'inkpress/piano.json']) {
      assert.ok(fs.existsSync(path.join(cartella, f)), f);
    }
    assert.ok(fs.existsSync(path.join(cartella, 'node_modules/segno.txt')));
    assert.equal(fs.readFileSync(path.join(cartella, 'galleria/library.html'), 'utf8'), 'nuova pagina');
    assert.ok(!fs.existsSync(path.join(cartella, 'galleria/vecchia.html')));
    assert.equal(fs.readFileSync(path.join(cartella, 'galleria/media/a.mp4'), 'utf8'), 'scaricato: resta', 'i video scaricati non si toccano');
    assert.ok(!fs.existsSync(path.join(cartella, 'galleria/media/dev.mp4')), 'i video della skill non si copiano');
    assert.deepEqual(leggiStato(cartella), { passi: {} });
    const pkg = JSON.parse(fs.readFileSync(path.join(cartella, 'package.json'), 'utf8'));
    assert.equal(pkg.dependencies['os-engine'], leggiConfigurazione(dirSkill).motore.url);
  }
});

test('installaModello: le parti che il modello non ha ancora non fanno errore', () => {
  const dirSkill = path.join(tempDir('skill vuota '), 'skill');
  fs.mkdirSync(path.join(dirSkill, 'modello'), { recursive: true });
  fs.copyFileSync(path.join(SKILL, 'skill.json'), path.join(dirSkill, 'skill.json'));
  const cartella = path.join(tempDir('vuoto '), 'lavoro');
  scriviFile(path.join(cartella, 'src/vecchio.ts'), 'vecchio');
  installaModello(cartella, dirSkill);
  assert.ok(!fs.existsSync(path.join(cartella, 'src')));
  assert.ok(fs.existsSync(path.join(cartella, 'package.json')));
});

// ───────────── esecuzione silenziosa e npm ─────────────
test('eseguiQuieto: niente a schermo, tutto nel log, ultime 15 righe', async () => {
  const cartella = tempDir();
  const log = path.join(cartella, 'Dettagli à', 'preparazione.log');
  // in un processo a parte, per vedere davvero cosa arriva a schermo
  const codice = `
    const { eseguiQuieto } = await import(${JSON.stringify(new URL('../skill/osvideopromo/prepara.mjs', import.meta.url).href)});
    const esito = await eseguiQuieto(process.execPath, ['-e', 'for (let i = 1; i <= 1000; i++) console.log("riga " + i); console.error("fine")'], { cwd: ${JSON.stringify(cartella)}, log: ${JSON.stringify(log)} });
    require('node:fs').writeFileSync(${JSON.stringify(path.join(cartella, 'esito.json'))}, JSON.stringify(esito));`;
  const r = spawnSync(process.execPath, ['--input-type=commonjs', '-e', `(async () => { ${codice} })()`], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, '');
  assert.equal(r.stderr, '');
  const esito = JSON.parse(fs.readFileSync(path.join(cartella, 'esito.json'), 'utf8'));
  assert.equal(esito.ok, true);
  assert.equal(esito.codice, 0);
  const righe = fs.readFileSync(log, 'utf8').split('\n');
  assert.equal(righe.filter((x) => /^riga \d+$/.test(x)).length, 1000);
  assert.equal(esito.ultimeRighe.length, 15);
  assert.equal(esito.ultimeRighe.at(-1), 'fine');
  const fallito = await eseguiQuieto(process.execPath, ['-e', 'process.exit(3)'], { cwd: cartella, log });
  assert.deepEqual([fallito.ok, fallito.codice], [false, 3]);
  const assente = await eseguiQuieto(path.join(cartella, 'non-esiste'), [], { cwd: cartella, log });
  assert.equal(assente.ok, false);
});

test('eseguiQuieto: un comando fallito senza scrivere nulla lascia nel log codice di uscita e segnale', async () => {
  const cartella = tempDir();
  const log = path.join(cartella, 'quieto.log');
  const muto = await eseguiQuieto(process.execPath, ['-e', 'process.exit(7)'], { cwd: cartella, log });
  assert.equal(muto.ok, false);
  assert.match(fs.readFileSync(log, 'utf8'), /uscito con codice 7/);
  const ucciso = await eseguiQuieto(process.execPath, ['-e', 'process.kill(process.pid, "SIGKILL")'], { cwd: cartella, log });
  assert.equal(ucciso.ok, false);
  assert.equal(ucciso.segnale, 'SIGKILL');
  assert.match(fs.readFileSync(log, 'utf8'), /terminato dal segnale SIGKILL/);
  assert.deepEqual(ucciso.ultimeRighe, ['terminato dal segnale SIGKILL']);
});

test('npmDi: npm accanto al Node in uso, eseguito con quel Node', () => {
  const { comando, argomenti } = npmDi(process.execPath);
  assert.equal(comando, process.execPath);
  assert.match(argomenti[0], /npm-cli\.js$/);
  assert.ok(fs.existsSync(argomenti[0]), argomenti[0]);
  assert.equal(npmDi('/opt/node/bin/node', 'darwin').argomenti[0], path.posix.join('/opt/node/lib/node_modules/npm/bin/npm-cli.js'));
  assert.equal(npmDi('C:\\Node\\node.exe', 'win32').argomenti[0], 'C:\\Node\\node_modules\\npm\\bin\\npm-cli.js');
});

// ───────────── prepara: flusso dei passi ─────────────
test('prepara: tutti e sei i passi, nell\'ordine, e un secondo avvio non fa niente', async () => {
  const cartella = cartellaDiLavoro();
  const primo = tuttoRiesce();
  const { esito } = await preparaCon(cartella, { esegui: primo.esegui });
  assert.equal(esito.pronta, true, esito.motivo);
  assert.deepEqual(esito.avvisi, []);
  // npm install, strumenti del motore, Chrome con finestra, uv run, render di prova, ffprobe
  assert.equal(primo.chiamate.length, 6, primo.chiamate.map((c) => c.riga).join('\n'));
  assert.match(primo.chiamate[0].riga, /install/);
  assert.match(primo.chiamate[1].riga, /scarica-strumenti\.mjs$/);
  assert.ok(eChrome(primo.chiamate[2].argomenti));
  assert.ok(eUv(primo.chiamate[3].comando));
  assert.ok(eVerifica(primo.chiamate[4].argomenti));
  for (const c of primo.chiamate) assert.equal(c.opzioni.cwd, cartella);
  const stato = leggiStato(cartella);
  for (const p of NOMI_PASSI) assert.equal(stato.passi[p].ok, true, p);
  const secondo = tuttoRiesce();
  const ancora = await preparaCon(cartella, { esegui: secondo.esegui });
  assert.equal(ancora.esito.pronta, true);
  assert.equal(secondo.chiamate.length, 0);
});

test('prepara: un passo fallito resta segnato e il riavvio riparte da lì', async () => {
  const cartella = cartellaDiLavoro('interrotta ');
  const primo = finto((c, a) => (a.includes('install') ? fallisce('npm error code ECONNREFUSED') : null));
  const { esito } = await preparaCon(cartella, { esegui: primo.esegui });
  assert.equal(esito.pronta, false);
  assert.match(esito.motivo, /non riesco a scaricare il motore/);
  let stato = leggiStato(cartella);
  assert.equal(stato.passi.modello.ok, true);
  assert.equal(stato.passi.dipendenze.ok, false);
  assert.equal(stato.passi.verifica?.ok, undefined);
  assert.deepEqual(passiDaFare(stato, leggiConfigurazione(SKILL)), NOMI_PASSI.slice(1));
  const secondo = tuttoRiesce();
  const ok = await preparaCon(cartella, { esegui: secondo.esegui });
  assert.equal(ok.esito.pronta, true, ok.esito.motivo);
  stato = leggiStato(cartella);
  for (const p of NOMI_PASSI) assert.equal(stato.passi[p].ok, true, p);
});

test('prepara: un passo rimesso in gioco da una nuova versione non resta «ok» se si interrompe', async () => {
  const cartella = cartellaDiLavoro('versione ');
  await preparaCon(cartella, { esegui: tuttoRiesce().esegui });
  fs.writeFileSync(path.join(cartella, '.osvideopromo', 'stato.json'), JSON.stringify({ ...leggiStato(cartella), versioneMotore: '0.0.1' }));
  await preparaCon(cartella, { esegui: finto((c, a) => (a.includes('install') ? fallisce('npm error') : null)).esegui });
  const stato = leggiStato(cartella);
  assert.equal(stato.passi.dipendenze.ok, false);
  for (const p of ['strumenti', 'chrome-finestra', 'ritmo', 'verifica']) assert.equal(stato.passi[p], undefined, p);
});

test('prepara: il motore installato di versione diversa fa fallire le dipendenze', async () => {
  const cartella = path.join(tempDir('motore sbagliato '), 'lavoro');
  scriviFile(path.join(cartella, 'node_modules/os-engine/package.json'), JSON.stringify({ version: '0.0.9' }));
  const { esito } = await preparaCon(cartella, { esegui: finto().esegui });
  assert.equal(esito.pronta, false);
  assert.match(esito.motivo, /0\.0\.9.*0\.4\.1/);
});

test('prepara: la stima degli strumenti è «circa 2 minuti» e i passi hanno una riga ciascuno', async () => {
  const cartella = cartellaDiLavoro('annuncio ');
  const testo = [];
  await preparaCon(cartella, { esegui: tuttoRiesce().esegui, testo });
  const intero = testo.join('');
  assert.match(intero.split('\n').find((r) => r.startsWith('Preparo gli strumenti')), /circa 2 minuti/);
  assert.doesNotMatch(intero, /corsi/i);
  assert.equal(intero.split('\n').filter(Boolean).length, 6);
});

// ───────────── chrome-finestra ─────────────
test('chrome-finestra: scarica Chrome for Testing con la versione di chrome-headless-shell del motore, in .osvideopromo/chrome', async () => {
  const cartella = cartellaDiLavoro('chrome ');
  const f = tuttoRiesce();
  await preparaCon(cartella, { esegui: f.esegui });
  const chiamata = f.chiamate.find((c) => eChrome(c.argomenti));
  assert.ok(chiamata, 'nessuna chiamata per Chrome');
  assert.equal(chiamata.comando, process.execPath);
  const buildId = versioniStrumenti().chrome.buildId;
  assert.ok(chiamata.argomenti.includes(buildId), chiamata.riga);
  assert.ok(chiamata.argomenti.includes(path.join(cartella, '.osvideopromo', 'chrome')), chiamata.riga);
  // lo script importa @puppeteer/browsers e installa Chrome con finestra, non la headless shell
  const codice = chiamata.argomenti[chiamata.argomenti.indexOf('-e') + 1];
  assert.match(codice, /@puppeteer\/browsers/);
  assert.match(codice, /Browser\.CHROME\b/);
  assert.equal(chiamata.opzioni.cwd, cartella, 'gira nella cartella di lavoro, dove si trova @puppeteer/browsers');
});

test('chrome-finestra: se fallisce, pronta resta vera con l\'avviso «Cattura online non disponibile»', async () => {
  const cartella = cartellaDiLavoro('chrome ko ');
  const f = tuttoRiesce({ aggiungi: (c, a) => (eChrome(a) ? fallisce('connect ECONNREFUSED') : null) });
  const { esito } = await preparaCon(cartella, { esegui: f.esegui });
  assert.equal(esito.pronta, true, esito.motivo);
  assert.deepEqual(esito.avvisi, ['Cattura online non disponibile']);
  assert.ok(f.chiamate.some((c) => eVerifica(c.argomenti)), 'i passi dopo continuano');
  assert.equal(leggiStato(cartella).passi['verifica'].ok, true);
});

test('percorsoChromeFinestra: lo stesso eseguibile che calcola @puppeteer/browsers per Chrome for Testing', () => {
  const cartella = cartellaDiLavoro('percorso ');
  const buildId = versioniStrumenti().chrome.buildId;
  const atteso = (piattaforma, arch, platform) => computeExecutablePath({
    browser: Browser.CHROME, buildId, cacheDir: path.join(cartella, '.osvideopromo', 'chrome'), platform,
  });
  assert.equal(percorsoChromeFinestra(cartella), atteso(null, null, {
    darwin: process.arch === 'arm64' ? 'mac_arm' : 'mac', win32: 'win64', linux: 'linux',
  }[process.platform]));
  assert.equal(percorsoChromeFinestra(cartella, { piattaforma: 'darwin', arch: 'x64' }), atteso(null, null, 'mac'));
  assert.equal(percorsoChromeFinestra(cartella, { piattaforma: 'darwin', arch: 'arm64' }), atteso(null, null, 'mac_arm'));
  assert.equal(percorsoChromeFinestra(cartella, { piattaforma: 'win32', arch: 'x64' }), atteso(null, null, 'win64'));
  assert.equal(percorsoChromeFinestra(path.join(tempDir(), 'senza motore')), null);
});

// ───────────── ritmo (uv) ─────────────
test('ritmo: scarica uv dalla release ufficiale, lo estrae in .osvideopromo/uv e scalda la cache di librosa', async () => {
  const cartella = cartellaDiLavoro('ritmo ');
  const f = tuttoRiesce();
  const { esito, uv } = await preparaCon(cartella, { esegui: f.esegui });
  assert.equal(esito.pronta, true);
  assert.deepEqual(uv.scaricati, [`https://github.com/astral-sh/uv/releases/download/${VERSIONE_UV}/uv-x86_64-apple-darwin.tar.gz`]);
  const exe = percorsoUv(cartella, SISTEMA);
  assert.equal(exe, path.join(cartella, '.osvideopromo', 'uv', 'uv'));
  assert.ok(fs.existsSync(exe));
  assert.deepEqual(fs.readdirSync(path.join(cartella, '.osvideopromo', 'uv')), ['uv'], 'archivio e cartelle provvisorie ripulite');
  const chiamata = f.chiamate.find((c) => eUv(c.comando));
  assert.equal(chiamata.comando, exe);
  assert.equal(chiamata.riga, 'run --no-build --python 3.11 --with librosa --with scipy python -c import librosa', '--no-build: sui Mac Intel numba e llvmlite recenti andrebbero compilate (e fallirebbe)');
});

test('ritmo: l\'archivio giusto per ogni piattaforma, uv già presente non si riscarica', async () => {
  const attesi = {
    'darwin-x64': ['darwin', 'x64', 'uv-x86_64-apple-darwin.tar.gz', 'uv'],
    'darwin-arm64': ['darwin', 'arm64', 'uv-aarch64-apple-darwin.tar.gz', 'uv'],
    'win32-x64': ['win32', 'x64', 'uv-x86_64-pc-windows-msvc.zip', 'uv.exe'],
  };
  for (const [piattaforma, arch, archivio, nomeExe] of Object.values(attesi)) {
    const cartella = cartellaDiLavoro(`uv ${piattaforma} `);
    const sistema = { piattaforma, arch };
    const uv = uvFinto(sistema);
    const f = tuttoRiesce();
    const { esito } = await preparaCon(cartella, { esegui: f.esegui, sistema, uv });
    assert.equal(esito.pronta, true);
    assert.deepEqual(uv.scaricati, [`https://github.com/astral-sh/uv/releases/download/${VERSIONE_UV}/${archivio}`]);
    assert.equal(path.basename(percorsoUv(cartella, sistema)), nomeExe);
    // nuova versione della skill: i passi si rifanno, ma uv è già lì
    fs.writeFileSync(path.join(cartella, '.osvideopromo', 'stato.json'), JSON.stringify({ ...leggiStato(cartella), versioneSkill: '0.0.0' }));
    const secondo = uvFinto(sistema);
    await preparaCon(cartella, { esegui: tuttoRiesce().esegui, sistema, uv: secondo });
    assert.deepEqual(secondo.scaricati, []);
  }
});

test('ritmo: se fallisce uv run, pronta resta vera con l\'avviso sui bpm del catalogo', async () => {
  const cartella = cartellaDiLavoro('ritmo ko ');
  const f = tuttoRiesce({ aggiungi: (c) => (eUv(c) ? fallisce('error: Failed to download Python') : null) });
  const { esito } = await preparaCon(cartella, { esegui: f.esegui });
  assert.equal(esito.pronta, true, esito.motivo);
  assert.deepEqual(esito.avvisi, ['Analisi del ritmo non disponibile: si useranno i bpm del catalogo']);
  assert.equal(leggiStato(cartella).passi.verifica.ok, true);
});

test('ritmo: se il download di uv fallisce, stesso avviso; piattaforma non supportata idem', async () => {
  const cartella = cartellaDiLavoro('uv ko ');
  const uv = { ...uvFinto(SISTEMA), scarica: async () => { throw new Error('connect ECONNREFUSED'); } };
  const { esito } = await preparaCon(cartella, { esegui: tuttoRiesce().esegui, uv });
  assert.equal(esito.pronta, true, esito.motivo);
  assert.deepEqual(esito.avvisi, ['Analisi del ritmo non disponibile: si useranno i bpm del catalogo']);
  assert.equal(percorsoUv(cartella, SISTEMA), null);
  const altra = cartellaDiLavoro('uv linux ');
  const sistema = { piattaforma: 'linux', arch: 'x64' };
  const r = await preparaCon(altra, { esegui: tuttoRiesce().esegui, sistema, uv: uvFinto(sistema) });
  assert.equal(r.esito.pronta, true);
  assert.deepEqual(r.esito.avvisi, ['Analisi del ritmo non disponibile: si useranno i bpm del catalogo']);
  assert.deepEqual(r.uv.scaricati, []);
});

test('ritmo e Chrome falliti insieme: due avvisi, pronta vera', async () => {
  const cartella = cartellaDiLavoro('due avvisi ');
  const f = tuttoRiesce({ aggiungi: (c, a) => (eChrome(a) || eUv(c) ? fallisce('no') : null) });
  const { esito } = await preparaCon(cartella, { esegui: f.esegui });
  assert.equal(esito.pronta, true);
  assert.deepEqual(esito.avvisi, ['Cattura online non disponibile', 'Analisi del ritmo non disponibile: si useranno i bpm del catalogo']);
});

test('scaricaUv: un server che non risponde → errore «nessuna risposta» entro il tempo massimo', { timeout: 10_000 }, async () => {
  const server = http.createServer(() => {}); // non risponde mai
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  // senza tempo massimo la prova resterebbe appesa: dopo 5 s il server chiude lui le connessioni
  setTimeout(() => server.closeAllConnections(), 5000).unref();
  try {
    const url = `http://127.0.0.1:${server.address().port}/uv.tgz`;
    await assert.rejects(scaricaUv({ url, destinazione: path.join(tempDir('uv lento '), 'uv.tgz'), secondi: 0.3 }), /nessuna risposta in 0\.3 s/);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});

test('scaricaUv: controlla lo SHA-256 pubblicato accanto all\'archivio (server locale, niente rete)', async () => {
  const contenuto = Buffer.from('archivio di prova');
  const giusta = createHash('sha256').update(contenuto).digest('hex');
  const server = http.createServer((req, res) => {
    const corpi = {
      '/buono.tgz': contenuto, '/buono.tgz.sha256': `${giusta}  buono.tgz\n`,
      '/rotto.tgz': contenuto, '/rotto.tgz.sha256': `${'0'.repeat(64)}  rotto.tgz\n`,
      '/senza.tgz': contenuto,
    };
    const corpo = corpi[req.url];
    res.writeHead(corpo ? 200 : 404).end(corpo);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const cartella = tempDir('scarica uv ');
    await scaricaUv({ url: `${base}/buono.tgz`, destinazione: path.join(cartella, 'sotto', 'buono.tgz') });
    assert.deepEqual(fs.readFileSync(path.join(cartella, 'sotto', 'buono.tgz')), contenuto);
    await assert.rejects(scaricaUv({ url: `${base}/rotto.tgz`, destinazione: path.join(cartella, 'rotto.tgz') }), /corrotto/);
    assert.ok(!fs.existsSync(path.join(cartella, 'rotto.tgz')), 'un file non verificato non arriva su disco');
    await assert.rejects(scaricaUv({ url: `${base}/senza.tgz`, destinazione: path.join(cartella, 'senza.tgz') }), /somma di controllo/);
    await assert.rejects(scaricaUv({ url: `${base}/manca.tgz`, destinazione: path.join(cartella, 'manca.tgz') }), /non riuscito \(404\)/);
  } finally {
    server.close();
  }
});

test('estraiArchivio: scompatta un tar.gz con tar, in una cartella con spazi e accento', async () => {
  const base = tempDir('estrai ');
  scriviFile(path.join(base, 'origine', 'uv-x', 'uv'), 'binario');
  const archivio = path.join(base, 'uv à.tar.gz');
  assert.equal(spawnSync('tar', ['-czf', archivio, '-C', path.join(base, 'origine'), 'uv-x']).status, 0);
  const destinazione = path.join(base, 'estratto à');
  await estraiArchivio({ archivio, destinazione, log: path.join(base, 'estrai.log') });
  assert.equal(fs.readFileSync(path.join(destinazione, 'uv-x', 'uv'), 'utf8'), 'binario');
  await assert.rejects(estraiArchivio({ archivio: path.join(base, 'non-esiste.tgz'), destinazione, log: path.join(base, 'estrai.log') }), /scompattare/);
});

// ───────────── passi facoltativi: se falliscono si ritentano ─────────────
const FACOLTATIVI = {
  ritmo: { guasto: (c) => eUv(c), avviso: 'Analisi del ritmo non disponibile: si useranno i bpm del catalogo', chiamata: (c) => eUv(c.comando) },
  'chrome-finestra': { guasto: (c, a) => eChrome(a), avviso: 'Cattura online non disponibile', chiamata: (c) => eChrome(c.argomenti) },
};
for (const [passo, { guasto, avviso, chiamata }] of Object.entries(FACOLTATIVI)) {
  test(`${passo}: fallito al primo avvio (avviso, pronta, verifica fatta), ritentato al secondo e l'avviso sparisce`, async () => {
    const cartella = cartellaDiLavoro(`${passo} ritenta `);
    const primo = tuttoRiesce({ aggiungi: (c, a) => (guasto(c, a) ? fallisce('rete assente') : null) });
    const { esito } = await preparaCon(cartella, { esegui: primo.esegui });
    assert.equal(esito.pronta, true, esito.motivo);
    assert.deepEqual(esito.avvisi, [avviso]);
    assert.ok(primo.chiamate.some((c) => eVerifica(c.argomenti)), 'la verifica gira nello stesso giro');
    let stato = leggiStato(cartella);
    assert.equal(stato.passi[passo].ok, false);
    assert.equal(stato.passi.verifica.ok, true);
    assert.deepEqual(passiDaFare(stato, leggiConfigurazione(SKILL)), [passo], 'solo il passo facoltativo, senza rifare la verifica');
    // secondo avvio, ora riesce: il passo si rifà (e solo quello) e l'avviso non c'è più
    const secondo = tuttoRiesce();
    const dopo = await preparaCon(cartella, { esegui: secondo.esegui });
    assert.equal(dopo.esito.pronta, true);
    assert.deepEqual(dopo.esito.avvisi, []);
    assert.equal(secondo.chiamate.filter((c) => chiamata(c)).length, 1, 'il passo è stato eseguito di nuovo');
    assert.ok(!secondo.chiamate.some((c) => eVerifica(c.argomenti)), 'la verifica non si rifà');
    stato = leggiStato(cartella);
    assert.equal(stato.passi[passo].ok, true);
    assert.equal(stato.passi[passo].avviso, undefined);
    assert.deepEqual(passiDaFare(stato, leggiConfigurazione(SKILL)), []);
    // se fallisce ancora, l'avviso resta e il passo resta da rifare
    const cartella2 = cartellaDiLavoro(`${passo} ancora `);
    await preparaCon(cartella2, { esegui: tuttoRiesce({ aggiungi: (c, a) => (guasto(c, a) ? fallisce('no') : null) }).esegui });
    const ancora = await preparaCon(cartella2, { esegui: tuttoRiesce({ aggiungi: (c, a) => (guasto(c, a) ? fallisce('no') : null) }).esegui });
    assert.deepEqual(ancora.esito.avvisi, [avviso]);
    assert.deepEqual(passiDaFare(leggiStato(cartella2), leggiConfigurazione(SKILL)), [passo]);
  });
}

test('prepara --controlla: un passo facoltativo da rifare è «Pronta. Da completare», non «Non pronta»', async () => {
  assert.deepEqual(PASSI_FACOLTATIVI, ['chrome-finestra', 'ritmo']);
  const cartella = cartellaDiLavoro('controlla ');
  const lancia = () => spawnSync(process.execPath, [path.join(SKILL, 'prepara.mjs'), '--cartella', cartella, '--controlla'], { encoding: 'utf8' });
  await preparaCon(cartella, { esegui: tuttoRiesce({ aggiungi: (c, a) => (eUv(c) || eChrome(a) ? fallisce('no') : null) }).esegui });
  const r = lancia();
  assert.equal(r.status, 0, r.stdout);
  assert.equal(r.stdout.trim(), "Pronta. Da completare: Chrome per la cattura online, l'analisi del ritmo.");
  // un passo obbligatorio da rifare invece resta «Da preparare» con codice 1
  const stato = leggiStato(cartella);
  stato.passi.verifica = { ok: false, errore: 'x' };
  fs.writeFileSync(path.join(cartella, '.osvideopromo', 'stato.json'), JSON.stringify(stato));
  const k = lancia();
  assert.equal(k.status, 1);
  assert.match(k.stdout, /^Da preparare: .*il video di prova/);
});

test('@puppeteer/browsers si risolve dal repository (dipendenza di os-engine, usata per Chrome con finestra)', async () => {
  const modulo = await import('@puppeteer/browsers');
  assert.equal(typeof modulo.install, 'function');
  assert.ok(modulo.Browser.CHROME);
});

test('percorsoUv: null se uv non è stato scaricato', () => {
  assert.equal(percorsoUv(path.join(tempDir(), 'vuota'), SISTEMA), null);
});

// ───────────── verifica ─────────────
test('verifica: lancia render.mjs prova nella cartella di lavoro e controlla video e durata', async () => {
  const cartella = cartellaDiLavoro('verifica ');
  const f = tuttoRiesce({ durata: '4.2' });
  await preparaCon(cartella, { esegui: f.esegui });
  const render = f.chiamate.find((c) => eVerifica(c.argomenti));
  assert.equal(render.comando, process.execPath);
  assert.deepEqual(render.argomenti, [path.join(cartella, 'strumenti', 'render.mjs'), 'prova']);
  assert.equal(render.opzioni.cwd, cartella);
  const sonda = f.chiamate.find((c) => eFfprobe(c.comando));
  assert.ok(sonda.argomenti.includes(path.join(cartella, VIDEO_PROVA)), sonda.riga);
});

test('verifica: render fallito → pronta falsa, con il motivo di «ERRORE:»', async () => {
  const cartella = cartellaDiLavoro('verifica ko ');
  const f = finto((c, a) => (eVerifica(a) ? { ok: false, codice: 1, ultimeRighe: ['    at pila', 'ERRORE: Chrome non parte'] } : null));
  const { esito } = await preparaCon(cartella, { esegui: f.esegui });
  assert.equal(esito.pronta, false);
  assert.equal(esito.motivo, 'il video di prova non è riuscito (Chrome non parte)');
  assert.equal(leggiStato(cartella).passi.verifica.ok, false);
  assert.deepEqual(passiDaFare(leggiStato(cartella), leggiConfigurazione(SKILL)), ['verifica']);
});

test('verifica: render riuscito ma video mancante o con durata zero → pronta falsa', async () => {
  const senzaFile = await preparaCon(cartellaDiLavoro('verifica a '), { esegui: finto().esegui });
  assert.equal(senzaFile.esito.pronta, false);
  assert.match(senzaFile.esito.motivo, /video di prova/);
  for (const durata of ['0', '0.000000', 'N/A', '']) {
    const { esito } = await preparaCon(cartellaDiLavoro('verifica b '), { esegui: tuttoRiesce({ durata }).esegui });
    assert.equal(esito.pronta, false, `durata «${durata}»`);
    assert.match(esito.motivo, /video di prova/);
  }
  const sondaRotta = tuttoRiesce({ aggiungi: (c) => (eFfprobe(c) ? fallisce('moov atom not found') : null) });
  assert.equal((await preparaCon(cartellaDiLavoro('verifica c '), { esegui: sondaRotta.esegui })).esito.pronta, false);
});

// ───────────── riga di comando, con npm vero e senza rete ─────────────
test('prepara: motore irraggiungibile → «Non pronta», nessuno stato pronta', { timeout: 180_000 }, () => {
  const cartella = path.join(tempDir('irraggiungibile '), 'Video promo à');
  const r = spawnSync(process.execPath, [path.join(SKILL, 'prepara.mjs'), '--cartella', cartella], {
    encoding: 'utf8',
    env: { ...process.env, OSVIDEOPROMO_MOTORE_URL: 'https://127.0.0.1:9/os-engine.tgz', npm_config_fetch_retries: '0' },
  });
  assert.equal(r.status, 1, `${r.stdout}\n${r.stderr}`);
  assert.match(r.stdout, /Non pronta: non riesco a scaricare il motore/, codaLog(cartella));
  assert.ok(r.stdout.split('\n').filter(Boolean).length <= 4, `troppe righe a schermo:\n${r.stdout}`);
  assert.equal(r.stderr, '');
  const stato = leggiStato(cartella);
  assert.equal(stato.passi.dipendenze.ok, false);
  assert.equal(stato.passi.verifica?.ok, undefined);
  assert.match(fs.readFileSync(path.join(cartella, '.osvideopromo', 'preparazione.log'), 'utf8'), /ECONNREFUSED|fetch failed|connect/i);
  const c = spawnSync(process.execPath, [path.join(SKILL, 'prepara.mjs'), '--cartella', cartella, '--controlla'], { encoding: 'utf8' });
  assert.equal(c.status, 1);
  assert.match(c.stdout, /motore/);
});

test('prepara: archivio del motore rovinato → «Non pronta», nessuno stato pronta', { timeout: 180_000 }, () => {
  const base = tempDir('rovinato ');
  const archivio = path.join(base, 'os-engine-0.4.1.tgz');
  fs.writeFileSync(archivio, Buffer.from('questo non è un archivio tar.gz'));
  const cartella = path.join(base, 'Video promo à');
  const r = spawnSync(process.execPath, [path.join(SKILL, 'prepara.mjs'), '--cartella', cartella], {
    encoding: 'utf8',
    env: { ...process.env, OSVIDEOPROMO_MOTORE_URL: `file:${archivio}` },
  });
  assert.equal(r.status, 1, `${r.stdout}\n${r.stderr}`);
  assert.match(r.stdout, /Non pronta: l'archivio del motore scaricato è rovinato/, codaLog(cartella));
  const stato = leggiStato(cartella);
  assert.equal(stato.passi.dipendenze.ok, false);
  assert.equal(stato.passi.verifica?.ok, undefined);
});
