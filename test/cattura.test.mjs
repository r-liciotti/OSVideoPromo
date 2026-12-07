// Cattura delle schermate (strumenti/cattura.mjs): modo locale, modo online con il profilo collegato, sessione scaduta,
// sostituzioni, dati reali rimasti e login con un Chrome finto. Le pagine vengono dall'app di prova (test/dati/app-prova).
// Gli scatti sono veri: chrome-headless-shell del motore, nessuna finestra.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { after, test } from 'node:test';
import { pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer-core';
import { percorsoChrome } from 'os-engine/chrome';
import { cartellaDiLavoro, SKILL, tempDir } from './area.mjs';
import { avviaApp, COOKIE, NOME_CLIENTE } from './dati/app-prova/server.mjs';
import { percorsoChromeFinestra as finestraPrepara } from '../skill/osvideopromo/prepara.mjs';

const CARTELLA = await cartellaDiLavoro('cattura ');
// profilo di Chrome dei test: fuori dalla cartella di lavoro (come quello vero, nei dati delle app del sistema), in una
// cartella provvisoria; OSVIDEOPROMO_PROFILO vale anche per gli strumenti lanciati dai test (ereditano l'ambiente)
const PROFILO = path.join(tempDir('profilo '), 'OSVideoPromo', 'profilo-chrome');
process.env.OSVIDEOPROMO_PROFILO = PROFILO;
const modulo = await import(pathToFileURL(path.join(CARTELLA, 'strumenti', 'cattura.mjs')).href);
const { cartellaProfilo, percorsoChromeFinestra } = await import(pathToFileURL(path.join(SKILL, 'modello', 'strumenti', 'chrome.mjs')).href);

const app = await avviaApp();
const appLibera = await avviaApp({ conLogin: false });
after(() => Promise.all([app.chiudi(), appLibera.chiudi()]));

const MESSAGGIO_SCADUTO = (nome) => `Accesso scaduto: rifai il login con \`cattura.mjs ${nome} --login\``;

// Lancia uno strumento della cartella di lavoro, da lì, come fa Claude (asincrono: il server di prova gira in questo processo).
function strumento(nome, ...argomenti) {
  return new Promise((ok) => {
    const p = spawn(process.execPath, [path.join(CARTELLA, 'strumenti', `${nome}.mjs`), ...argomenti], { cwd: CARTELLA });
    let stdout = '';
    let stderr = '';
    p.stdout.on('data', (d) => (stdout += d));
    p.stderr.on('data', (d) => (stderr += d));
    p.on('close', (status) => ok({ status, stdout, stderr, testo: `${stdout}\n${stderr}` }));
  });
}

const dirVideo = (nome) => path.join(CARTELLA, 'video', nome);
const leggiJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
// Larghezza e altezza di un PNG (intestazione IHDR).
const misurePng = (file) => {
  const b = fs.readFileSync(file);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
};

// Video nuovo con la sua cattura.json: due pagine dell'app di prova.
async function videoConCattura(nome, { modo, base, extra = {} }) {
  const r = await strumento('nuovo-video', nome);
  assert.equal(r.status, 0, r.testo);
  const config = {
    modo,
    BASE: base,
    VIEWPORT: { width: 1920, height: 1080, deviceScaleFactor: 2 },
    SETTLE_MS: 100,
    PAGES: [
      {
        name: 'progetti',
        path: '/progetti',
        boxes: [{ key: 'sezioni', selector: 'main h2', all: true }, { key: 'testata', selector: 'header' }],
        cutouts: [
          { name: 'nav', selector: 'header' },
          { name: 'card', selector: 'article', all: true, max: 2 },
          { name: 'float-search', selector: 'input', parent: true, omitBackground: true },
        ],
        hideForEmptyPlate: 'article',
      },
      { name: 'dettaglio', path: '/dettaglio', boxes: [{ key: 'righe', selector: 'tbody tr', all: true }], cutouts: [] },
    ],
    ...(modo === 'online' ? { login: { url: '/login', pronto: '#utente' } } : {}),
    sostituisci: [{ selettore: '.cliente', testo: 'Rossi Arredamenti' }],
    ...extra,
  };
  fs.writeFileSync(path.join(dirVideo(nome), 'cattura.json'), JSON.stringify(config, null, 2));
  return dirVideo(nome);
}

const LIVE = (dir) => path.join(dir, 'public', 'textures', 'live');

// Profilo già collegato: un Chrome senza finestra sul profilo della cartella di lavoro, con il cookie dell'app.
async function profiloCollegato() {
  fs.rmSync(PROFILO, { recursive: true, force: true });
  const browser = await puppeteer.launch({ executablePath: percorsoChrome(), headless: 'shell', userDataDir: PROFILO });
  const [nome, valore] = COOKIE.split('=');
  await browser.setCookie({ name: nome, value: valore, domain: '127.0.0.1', path: '/', expires: Math.floor(Date.now() / 1000) + 3600 });
  await browser.close();
}

// ───────────── percorso del Chrome con finestra ─────────────

test('chrome.mjs: percorsoChromeFinestra uguale a quello di prepara.mjs (Mac Intel, Mac Apple, Windows)', () => {
  for (const sistema of [{ piattaforma: 'darwin', arch: 'x64' }, { piattaforma: 'darwin', arch: 'arm64' }, { piattaforma: 'win32', arch: 'x64' }]) {
    const atteso = finestraPrepara(CARTELLA, sistema);
    assert.ok(atteso, 'la cartella di lavoro ha il motore');
    assert.equal(percorsoChromeFinestra(CARTELLA, sistema), atteso, JSON.stringify(sistema));
  }
  const senzaMotore = path.join(tempDir(), 'vuota');
  assert.equal(percorsoChromeFinestra(senzaMotore), null);
  assert.equal(finestraPrepara(senzaMotore), null);
});

// ───────────── modo locale ─────────────

test('locale: tre schermate a 2x, i ritagli e live-layout.json con le chiavi dei boxes', async () => {
  const dir = await videoConCattura('cattura-locale', { modo: 'locale', base: appLibera.base });
  const r = await strumento('cattura', 'cattura-locale');
  assert.equal(r.status, 0, r.testo);
  for (const f of ['progetti-full.png', 'progetti-empty.png', 'dettaglio-full.png']) {
    const { w } = misurePng(path.join(LIVE(dir), f));
    assert.equal(w, 3840, `${f} a 2x`);
  }
  for (const f of ['nav.png', 'card1.png', 'card2.png', 'float-search.png']) assert.ok(fs.existsSync(path.join(LIVE(dir), f)), f);
  assert.ok(!fs.existsSync(path.join(LIVE(dir), 'card3.png')), 'max: 2');
  const layout = leggiJson(path.join(dir, 'src', 'live-layout.json'));
  assert.equal(layout.pageW, 1920);
  assert.deepEqual(Object.keys(layout.progetti.boxes), ['sezioni', 'testata']);
  assert.equal(layout.progetti.boxes.sezioni.length, 2);
  assert.equal(layout.progetti.boxes.testata.h, 60);
  assert.equal(layout.dettaglio.boxes.righe.length, 2);
  assert.deepEqual(layout.progetti.cutouts.map((c) => c.file), ['nav.png', 'card1.png', 'card2.png', 'float-search.png']);
  assert.ok(layout.progetti.pageH >= 1080);
  // nessuna cartella provvisoria rimasta
  assert.deepEqual(fs.readdirSync(path.join(dir, 'out')).filter((f) => f.startsWith('.cattura')), []);
  // il rapporto conta le sostituzioni pagina per pagina: una regola generale che non trova nulla, o che cambia la
  // pagina sbagliata, si vede subito
  const rapporto = fs.readFileSync(path.join(dir, 'out', 'qa', 'cattura.md'), 'utf8');
  assert.match(rapporto, /## Sostituzioni/);
  assert.match(rapporto, /^\| progetti \| `\.cliente` \| Rossi Arredamenti \| 1 \|$/m, rapporto);
  assert.match(rapporto, /^\| dettaglio \| `\.cliente` \| Rossi Arredamenti \| 0 \|$/m, rapporto);
});

// ───────────── modo online ─────────────

test('online: con il profilo già collegato gli scatti si fanno, senza finestra', async () => {
  await profiloCollegato();
  const dir = await videoConCattura('cattura-online', { modo: 'online', base: app.base });
  const r = await strumento('cattura', 'cattura-online');
  assert.equal(r.status, 0, r.testo);
  for (const f of ['progetti-full.png', 'progetti-empty.png', 'dettaglio-full.png']) assert.ok(fs.existsSync(path.join(LIVE(dir), f)), f);
  assert.ok(fs.existsSync(path.join(dir, 'src', 'live-layout.json')));
});

test('online, sessione scaduta: si ferma con «Accesso scaduto» e non salva nessuna schermata', async () => {
  fs.rmSync(PROFILO, { recursive: true, force: true }); // profilo senza cookie: l'app rimanda al login
  const dir = await videoConCattura('cattura-scaduta', { modo: 'online', base: app.base });
  fs.mkdirSync(LIVE(dir), { recursive: true });
  fs.writeFileSync(path.join(LIVE(dir), 'progetti-full.png'), 'vecchia');
  const r = await strumento('cattura', 'cattura-scaduta');
  assert.notEqual(r.status, 0);
  assert.ok(r.stderr.includes(MESSAGGIO_SCADUTO('cattura-scaduta')), r.testo);
  assert.deepEqual(fs.readdirSync(LIVE(dir)), ['progetti-full.png']);
  assert.equal(fs.readFileSync(path.join(LIVE(dir), 'progetti-full.png'), 'utf8'), 'vecchia');
  assert.ok(!fs.existsSync(path.join(dir, 'src', 'live-layout.json')));
  assert.deepEqual(fs.readdirSync(path.join(dir, 'out')).filter((f) => f.startsWith('.cattura')), []);
});

// ───────────── sostituzioni e dati reali ─────────────

test('sostituisci: il testo cambia prima dello scatto (DOM letto dallo stesso browser)', async () => {
  await videoConCattura('cattura-sostituisci', { modo: 'locale', base: appLibera.base });
  const letti = [];
  // lancia che usa il Chrome vero e, a ogni scatto della pagina intera, legge il testo della pagina in quel momento
  const lancia = async (opzioni) => {
    const browser = await puppeteer.launch(opzioni);
    const nuovaPagina = browser.newPage.bind(browser);
    browser.newPage = async () => {
      const pagina = await nuovaPagina();
      const scatta = pagina.screenshot.bind(pagina);
      pagina.screenshot = async (o) => {
        if (o?.fullPage) letti.push(await pagina.evaluate(() => document.querySelector('.cliente')?.textContent ?? null));
        return scatta(o);
      };
      return pagina;
    };
    return browser;
  };
  await modulo.cattura({ cartella: CARTELLA, nome: 'cattura-sostituisci', lancia, log: () => {} });
  assert.ok(letti.length >= 2, `scatti letti: ${letti.length}`);
  assert.equal(letti[0], 'Rossi Arredamenti');
  assert.ok(!letti.includes(NOME_CLIENTE));
});

test('dati reali rimasti: email e IBAN nel rapporto «da controllare» con tipo di dato e pagina', async () => {
  const dir = await videoConCattura('cattura-dati', { modo: 'locale', base: appLibera.base });
  const r = await strumento('cattura', 'cattura-dati');
  assert.equal(r.status, 0, r.testo);
  const rapporto = fs.readFileSync(path.join(dir, 'out', 'qa', 'cattura.md'), 'utf8');
  const righe = rapporto.split('\n');
  const riga = (tipo) => righe.find((l) => l.includes('dettaglio') && l.includes(tipo));
  for (const tipo of ['email', 'IBAN']) {
    assert.ok(riga(tipo), `manca ${tipo} nel rapporto:\n${rapporto}`);
    assert.match(riga(tipo), /da controllare/);
  }
  assert.ok(!righe.some((l) => l.includes('progetti') && l.includes('da controllare')), rapporto);
  // il rapporto non ripete il dato per intero
  assert.ok(!rapporto.includes('mario.rossi@esempio.it'));
  assert.match(r.stdout, /da controllare/);
});

test('dati reali nei campi dei moduli (input e textarea): segnalati «da controllare»', async () => {
  const dir = await videoConCattura('cattura-modulo', {
    modo: 'locale',
    base: appLibera.base,
    extra: { PAGES: [{ name: 'modulo', path: '/modulo', boxes: [], cutouts: [] }] },
  });
  const r = await strumento('cattura', 'cattura-modulo');
  assert.equal(r.status, 0, r.testo);
  const rapporto = fs.readFileSync(path.join(dir, 'out', 'qa', 'cattura.md'), 'utf8');
  const righe = rapporto.split('\n');
  for (const tipo of ['email', 'IBAN']) {
    const riga = righe.find((l) => l.includes('modulo') && l.includes(tipo));
    assert.ok(riga, `manca ${tipo} del modulo nel rapporto:\n${rapporto}`);
    assert.match(riga, /da controllare/);
  }
  assert.ok(!rapporto.includes('segreta'), 'le password non si leggono');
});

test('trovaDatiSensibili: email, telefono italiano, IBAN, codice fiscale; non scambia cifre e date', () => {
  const tipi = (testo) => modulo.trovaDatiSensibili(testo).map((d) => d.tipo);
  assert.deepEqual(tipi('scrivi a anna.bianchi@ditta.com'), ['email']);
  assert.deepEqual(tipi('cell. +39 347 123 4567'), ['telefono']);
  assert.deepEqual(tipi('tel 02 12345678'), ['telefono']);
  assert.deepEqual(tipi('IBAN IT60X0542811101000000123456'), ['IBAN']);
  assert.deepEqual(tipi('CF RSSMRA85T10A562S'), ['codice fiscale']);
  assert.deepEqual(tipi('Totale 1.234,56 € il 04/12/2026, ordine 2026-0042'), []);
});

// ───────────── profilo di Chrome ─────────────

test('chrome.mjs: il profilo sta nei dati delle app del sistema, fuori da Documenti (iCloud, OneDrive)', () => {
  const env = {};
  assert.equal(cartellaProfilo({ piattaforma: 'darwin', home: '/Users/anna', env }), '/Users/anna/Library/Application Support/OSVideoPromo/profilo-chrome');
  assert.equal(cartellaProfilo({ piattaforma: 'win32', home: 'C:\\Users\\anna', env: { LOCALAPPDATA: 'C:\\Users\\anna\\AppData\\Local' } }), 'C:\\Users\\anna\\AppData\\Local\\OSVideoPromo\\profilo-chrome');
  assert.equal(cartellaProfilo({ piattaforma: 'win32', home: 'C:\\Users\\anna', env }), 'C:\\Users\\anna\\AppData\\Local\\OSVideoPromo\\profilo-chrome');
  assert.equal(cartellaProfilo({ piattaforma: 'linux', home: '/home/anna', env: { XDG_DATA_HOME: '/dati' } }), '/dati/OSVideoPromo/profilo-chrome');
  assert.equal(cartellaProfilo({ piattaforma: 'linux', home: '/home/anna', env }), '/home/anna/.local/share/OSVideoPromo/profilo-chrome');
  assert.equal(cartellaProfilo({ piattaforma: 'darwin', home: '/Users/anna', env: { OSVIDEOPROMO_PROFILO: '/prove/p' } }), '/prove/p');
  for (const piattaforma of ['darwin', 'win32', 'linux']) assert.ok(!/Documents/.test(cartellaProfilo({ piattaforma, home: '/h', env })), piattaforma);
});

test('vecchio profilo-chrome/ nella cartella di lavoro: un avviso di una riga, la cartella non si tocca', async () => {
  await videoConCattura('cattura-vecchio-profilo', { modo: 'online', base: app.base, extra: { PAGES: [] } });
  const vecchio = path.join(CARTELLA, 'profilo-chrome');
  fs.mkdirSync(vecchio, { recursive: true });
  fs.writeFileSync(path.join(vecchio, 'Cookies'), 'x');
  const righe = [];
  const fermo = new Error('lanciato');
  await assert.rejects(modulo.login({ cartella: CARTELLA, nome: 'cattura-vecchio-profilo', lancia: async () => { throw fermo; }, log: (r) => righe.push(r) }), (e) => e === fermo);
  const avvisi = righe.filter((r) => r.includes('profilo-chrome'));
  assert.equal(avvisi.length, 1, righe.join('\n'));
  assert.match(avvisi[0], /^AVVISO: .*si può cancellare/);
  assert.ok(!avvisi[0].includes('\n'));
  assert.ok(fs.existsSync(path.join(vecchio, 'Cookies')), 'la vecchia cartella la cancella l\'utente, non lo strumento');
  fs.rmSync(vecchio, { recursive: true, force: true });
});

// ───────────── login ─────────────

test('--login con un Chrome finto: apre il profilo giusto sulla pagina di accesso e termina quando compare «pronto»', async () => {
  fs.rmSync(PROFILO, { recursive: true, force: true });
  await videoConCattura('cattura-login', { modo: 'online', base: app.base });
  let opzioniLancio = null;
  const righe = [];
  // Chrome «finto»: niente finestra (chrome-headless-shell sullo stesso profilo); l'utente è simulato dal test,
  // che preme «Entra» sulla pagina di accesso.
  const lancia = async (opzioni) => {
    opzioniLancio = opzioni;
    const browser = await puppeteer.launch({ ...opzioni, executablePath: percorsoChrome(), headless: 'shell' });
    (async () => {
      for (let i = 0; i < 100; i++) {
        const pagine = await browser.pages().catch(() => []);
        const accesso = pagine.find((p) => p.url().endsWith('/login'));
        if (accesso) {
          await accesso.waitForSelector('#entra');
          await accesso.click('#entra');
          return;
        }
        await new Promise((r) => setTimeout(r, 100));
      }
    })().catch(() => {});
    return browser;
  };
  await modulo.login({ cartella: CARTELLA, nome: 'cattura-login', lancia, log: (r) => righe.push(r) });
  assert.equal(opzioniLancio.userDataDir, PROFILO);
  assert.equal(opzioniLancio.headless, false);
  assert.equal(opzioniLancio.executablePath, percorsoChromeFinestra(CARTELLA));
  assert.ok(righe.includes('Accesso fatto'), righe.join('\n'));
  const fileSessione = path.join(PROFILO, modulo.FILE_SESSIONE);
  assert.ok(fs.existsSync(fileSessione), 'cookie di sessione salvati');
  if (process.platform !== 'win32') assert.equal(fs.statSync(fileSessione).mode & 0o777, 0o600, 'solo il proprietario legge il file della sessione');

  // il cookie dell'app è di sessione (senza scadenza): la cattura senza finestra lo ritrova lo stesso
  const r = await strumento('cattura', 'cattura-login');
  assert.equal(r.status, 0, r.testo);
  assert.ok(fs.existsSync(path.join(LIVE(dirVideo('cattura-login')), 'dettaglio-full.png')));
});

test('file della sessione: sparisce con «Accesso scaduto», torna con un nuovo --login (sempre 0600)', async () => {
  fs.rmSync(PROFILO, { recursive: true, force: true });
  await videoConCattura('cattura-sessione', { modo: 'online', base: app.base });
  const fileSessione = path.join(PROFILO, modulo.FILE_SESSIONE);
  // sessione salvata ma non più valida sul server: valore vecchio, permessi larghi
  fs.mkdirSync(PROFILO, { recursive: true });
  fs.writeFileSync(fileSessione, JSON.stringify([{ name: 'sessione', value: 'vecchia', domain: '127.0.0.1', path: '/', session: true, expires: -1 }]), { mode: 0o644 });
  const r = await strumento('cattura', 'cattura-sessione');
  assert.notEqual(r.status, 0);
  assert.ok(r.stderr.includes(MESSAGGIO_SCADUTO('cattura-sessione')), r.testo);
  assert.ok(!fs.existsSync(fileSessione), 'il file della sessione scaduta va cancellato');

  // un file rimasto da prima (permessi larghi) non sopravvive al nuovo login: si riscrive a 0600
  fs.writeFileSync(fileSessione, '[]', { mode: 0o644 });
  if (process.platform !== 'win32') fs.chmodSync(fileSessione, 0o644);
  const lancia = async (opzioni) => {
    const browser = await puppeteer.launch({ ...opzioni, executablePath: percorsoChrome(), headless: 'shell' });
    (async () => {
      for (let i = 0; i < 100; i++) {
        const accesso = (await browser.pages().catch(() => [])).find((p) => p.url().endsWith('/login'));
        if (accesso) {
          await accesso.waitForSelector('#entra');
          await accesso.click('#entra');
          return;
        }
        await new Promise((r) => setTimeout(r, 100));
      }
    })().catch(() => {});
    return browser;
  };
  await modulo.login({ cartella: CARTELLA, nome: 'cattura-sessione', lancia, log: () => {} });
  assert.ok(fs.existsSync(fileSessione));
  assert.match(fs.readFileSync(fileSessione, 'utf8'), /valida/);
  if (process.platform !== 'win32') assert.equal(fs.statSync(fileSessione).mode & 0o777, 0o600);
});

test('--login nel modo locale: errore chiaro', async () => {
  await videoConCattura('cattura-login-locale', { modo: 'locale', base: appLibera.base });
  const r = await strumento('cattura', 'cattura-login-locale', '--login');
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /^ERRORE: .*online/m);
});

test('--login non chiede pagine: PAGES vuoto o assente basta per il login, non per la cattura', async () => {
  const dir = await videoConCattura('cattura-solo-login', { modo: 'online', base: app.base, extra: { PAGES: [] } });
  assert.doesNotThrow(() => modulo.leggiConfig(CARTELLA, 'cattura-solo-login', { soloLogin: true }));
  assert.throws(() => modulo.leggiConfig(CARTELLA, 'cattura-solo-login'), /PAGES/);
  // login() arriva ad aprire Chrome (qui un lanciatore finto che si ferma subito): la configurazione è stata accettata
  const fermo = new Error('lanciato');
  await assert.rejects(modulo.login({ cartella: CARTELLA, nome: 'cattura-solo-login', lancia: async () => { throw fermo; }, log: () => {} }), (e) => e === fermo);
  const senza = JSON.parse(fs.readFileSync(path.join(dir, 'cattura.json'), 'utf8'));
  delete senza.PAGES;
  fs.writeFileSync(path.join(dir, 'cattura.json'), JSON.stringify(senza));
  assert.doesNotThrow(() => modulo.leggiConfig(CARTELLA, 'cattura-solo-login', { soloLogin: true }));
  const r = await strumento('cattura', 'cattura-solo-login');
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /^ERRORE: .*PAGES/m);
});

test('cattura.json mancante o con il modo sbagliato: errore chiaro', async () => {
  assert.equal((await strumento('nuovo-video', 'senza-config')).status, 0);
  const r = await strumento('cattura', 'senza-config');
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /^ERRORE: manca il file .*cattura\.json/m);
  await videoConCattura('modo-strano', { modo: 'locale', base: appLibera.base, extra: { modo: 'remoto' } });
  const s = await strumento('cattura', 'modo-strano');
  assert.match(s.stderr, /^ERRORE: .*modo/m);
});
