#!/usr/bin/env node
// Derivato da video-shotcraft (vedi NOTICE): assets/scripts/capture-template.mjs.
// Cattura delle schermate di un'app: trasforma le pagine vere del prodotto nei materiali del video.
//
// Uso:
//   node strumenti/cattura.mjs <nome>            scatta le pagine di video/<nome>/cattura.json
//   node strumenti/cattura.mjs <nome> --login    (modo online) apre Chrome con finestra: il login lo fa l'utente
//
// Produce i tre pezzi di video-shotcraft (tutto il materiale dei piani 3D delle pagine):
//   1. per ogni pagina la schermata intera a 2x (deviceScaleFactor 2: le texture in 3D restano nitide),
//      in video/<nome>/public/textures/live/<pagina>-full.png;
//   2. i ritagli dei singoli elementi (PNG, anche su fondo trasparente con omitBackground: gli «elementi sospesi»);
//   3. video/<nome>/src/live-layout.json: il riquadro di ogni elemento nelle coordinate della pagina intera,
//      perché le animazioni seguano la disposizione vera.
// In più il rapporto out/qa/cattura.md: i dati personali rimasti nel testo visibile, da controllare.
//
// video/<nome>/cattura.json è la CONFIG di video-shotcraft (BASE, VIEWPORT, SETTLE_MS, PAGES con name, path, boxes,
// cutouts…) più:
//   modo: "locale" | "online"
//   login: { url, pronto }     (solo online) pagina di accesso e selettore che c'è solo da collegati
//   sostituisci: [{ selettore, testo }]   testi inventati al posto di quelli veri, prima di ogni scatto
// Modo locale: l'app la avvia Claude con il comando del progetto (references/cattura.md), qui non si avvia nulla.
// Modo online: profilo di Chrome dedicato nei dati delle app del sistema, fuori da Documenti (vedi cartellaProfilo in
// chrome.mjs: Mac ~/Library/Application Support/OSVideoPromo/profilo-chrome, Windows %LOCALAPPDATA%\OSVideoPromo\
// profilo-chrome); il login lo fa l'utente.
// Regola di sempre: mai dati reali di clienti nelle schermate (dati inventati, account dimostrativo).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { percorsoChrome } from 'os-engine/chrome';
import { esci, NOME, RADICE } from './_comune.mjs';
import { VECCHIO_PROFILO, cartellaProfilo, percorsoChromeFinestra } from './chrome.mjs';

export const ATTESA_LOGIN_MS = 10 * 60 * 1000;
// Dopo il caricamento, quanto si aspetta il selettore «pronto» prima di dire che la sessione è scaduta.
const ATTESA_PRONTO_MS = 5000;
// Cookie di sessione (senza scadenza) del login, salvati nel profilo: Chrome non li conserva alla chiusura,
// la cattura senza finestra li rimette. Restano nella cartella del profilo, come gli altri cookie, leggibili solo
// dal proprietario (0600); si cancellano quando la sessione scade e all'inizio di ogni --login.
export const FILE_SESSIONE = 'sessione-osvideopromo.json';

const fileSessione = (profilo) => path.join(profilo, FILE_SESSIONE);
const cancellaSessione = (profilo) => fs.rmSync(fileSessione(profilo), { force: true });
// Scrive il file della sessione a 0600. `mode` vale solo per un file nuovo: per uno che c'è già si fa anche chmod
// (su Windows chmod non tocca i permessi NTFS: lì protegge la cartella dell'utente).
function scriviSessione(profilo, cookie) {
  const file = fileSessione(profilo);
  fs.writeFileSync(file, JSON.stringify(cookie), { mode: 0o600 });
  fs.chmodSync(file, 0o600);
}
const VIEWPORT_PREDEFINITO = { width: 1920, height: 1080, deviceScaleFactor: 2 };
const NOME_FILE = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;

export class ErroreCattura extends Error {}

export const messaggioScaduto = (nome) => `Accesso scaduto: rifai il login con \`cattura.mjs ${nome} --login\``;

// Un profilo-chrome/ delle versioni precedenti nella cartella di lavoro (in Documenti, che si sincronizza): non si usa
// più e non si cancella da qui (contiene l'accesso dell'utente: decide lui). Una riga di avviso.
function avvisaVecchioProfilo(cartella, log, profilo) {
  if (fs.existsSync(path.join(cartella, VECCHIO_PROFILO))) {
    log(`AVVISO: la cartella ${VECCHIO_PROFILO}/ nella cartella di lavoro è delle versioni precedenti e non si usa più: si può cancellare (il profilo ora sta in ${profilo}).`);
  }
}

const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const relativo = (cartella, file) => path.relative(cartella, file).split(path.sep).join('/');

// Indirizzo di una pagina: come in video-shotcraft BASE + path; un indirizzo completo resta com'è.
export function indirizzo(base, percorso) {
  if (/^https?:\/\//i.test(percorso)) return percorso;
  return `${base.replace(/\/+$/, '')}${percorso.startsWith('/') ? '' : '/'}${percorso}`;
}

// ───────────── cattura.json ─────────────

// soloLogin: per `--login` le pagine non servono (si fa solo l'accesso), quindi «PAGES» può mancare o essere vuoto.
export function leggiConfig(cartella, nome, { soloLogin = false } = {}) {
  if (!nome || !NOME.test(nome)) throw new ErroreCattura(`nome del video non valido: "${nome ?? ''}" (solo minuscole, numeri e trattini)`);
  const dir = path.join(cartella, 'video', nome);
  const file = path.join(dir, 'cattura.json');
  if (!fs.existsSync(file)) throw new ErroreCattura(`manca il file ${relativo(cartella, file)}: è la configurazione della cattura (vedi references/cattura.md)`);
  let config;
  try {
    config = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    throw new ErroreCattura(`JSON non valido in ${relativo(cartella, file)}: ${e.message}`);
  }
  const sbagliato = (msg) => new ErroreCattura(`cattura.json: ${msg}`);
  if (config.modo !== 'locale' && config.modo !== 'online') throw sbagliato(`«modo» deve essere "locale" o "online" (trovato ${JSON.stringify(config.modo)})`);
  if (typeof config.BASE !== 'string' || !/^https?:\/\//i.test(config.BASE)) throw sbagliato('«BASE» deve essere l\'indirizzo dell\'app (http://… o https://…)');
  if (soloLogin && config.PAGES === undefined) config.PAGES = [];
  if (!Array.isArray(config.PAGES) || (!soloLogin && config.PAGES.length === 0)) throw sbagliato('«PAGES» deve elencare almeno una pagina');
  for (const pg of config.PAGES) {
    if (typeof pg.name !== 'string' || !NOME_FILE.test(pg.name)) throw sbagliato(`nome di pagina non valido: ${JSON.stringify(pg.name)} (lettere, numeri, - e _)`);
    if (typeof pg.path !== 'string') throw sbagliato(`la pagina «${pg.name}» non ha «path»`);
    for (const c of pg.cutouts ?? []) {
      if (typeof c.name !== 'string' || !NOME_FILE.test(c.name)) throw sbagliato(`ritaglio della pagina «${pg.name}» con nome non valido: ${JSON.stringify(c.name)}`);
    }
    if (pg.interact !== undefined && typeof pg.interact !== 'string') throw sbagliato(`«interact» della pagina «${pg.name}» deve essere il testo di una funzione, per esempio "() => { … }"`);
  }
  if (config.modo === 'online' && (typeof config.login?.url !== 'string' || typeof config.login?.pronto !== 'string')) {
    throw sbagliato('nel modo online servono «login.url» (pagina di accesso) e «login.pronto» (selettore che c\'è solo da collegati)');
  }
  for (const s of [...(config.sostituisci ?? []), ...config.PAGES.flatMap((pg) => pg.sostituisci ?? [])]) {
    if (typeof s.selettore !== 'string' || typeof s.testo !== 'string') throw sbagliato('ogni voce di «sostituisci» vuole «selettore» e «testo»');
  }
  return { dir, config };
}

// ───────────── Dati personali nel testo visibile ─────────────
// Si cercano email, telefoni italiani, IBAN e codici fiscali. Nell'ordine: ogni dato trovato si toglie dal testo,
// così le cifre di un IBAN non sembrano anche un telefono.
const RICERCHE = [
  { tipo: 'email', re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g },
  { tipo: 'IBAN', re: /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,3})?\b/g },
  { tipo: 'codice fiscale', re: /\b[A-Z]{6}[0-9LMNPQRSTUV]{2}[ABCDEHLMPRST][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z]\b/g },
  {
    // cifre separate solo da spazi (niente punti, trattini o barre: sono date, importi e codici d'ordine);
    // cellulare 3xx con 9-10 cifre, fisso 0 + 5-10 cifre
    tipo: 'telefono',
    re: /(?<![\w+])(?:\+39 ?)?[03]\d(?: ?\d){4,10}(?!\d)/g,
    valido: (m) => {
      const cifre = m.replace(/^\+39/, '').replace(/\D/g, '');
      return /^3\d{8,9}$/.test(cifre) || /^0[1-9]\d{4,9}$/.test(cifre);
    },
  },
];

export function trovaDatiSensibili(testo) {
  const trovati = [];
  let resto = testo;
  for (const { tipo, re, valido } of RICERCHE) {
    resto = resto.replace(re, (m) => {
      if (valido && !valido(m)) return m;
      trovati.push({ tipo, valore: m });
      return ' '.repeat(m.length);
    });
  }
  return trovati;
}

// Il rapporto non ripete il dato per intero: bastano inizio e fine per ritrovarlo nella schermata.
const mascherato = (v) => (v.length <= 6 ? '…' : `${v.slice(0, 2)}…${v.slice(-3)}`);

// ───────────── Pagina ─────────────

// Testi inventati al posto di quelli veri: textContent degli elementi (value dei campi).
// → quanti elementi ha cambiato ogni regola (stesso ordine delle regole), per il rapporto.
async function sostituisci(page, regole) {
  if (!regole.length) return [];
  return page.evaluate((regole) => regole.map(({ selettore, testo }) => {
    const els = document.querySelectorAll(selettore);
    for (const el of els) {
      if ('value' in el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) el.value = testo;
      else el.textContent = testo;
    }
    return els.length;
  }), regole);
}

// Riquadro di un elemento nelle coordinate della pagina intera (quelle della schermata fullPage).
const riquadro = (el) =>
  el.evaluate((e) => {
    const r = e.getBoundingClientRect();
    return { x: r.x + window.scrollX, y: r.y + window.scrollY, w: r.width, h: r.height };
  });

// Modo online: dopo il caricamento la pagina deve essere quella dei collegati. Se l'app ha rimandato alla pagina di
// accesso, o il selettore «pronto» non compare, la sessione è scaduta.
// Sessione scaduta: i cookie salvati non valgono più e non si rimettono alla prossima cattura.
async function controllaAccesso(page, config, nome, profilo) {
  const scaduta = () => {
    cancellaSessione(profilo);
    return new ErroreCattura(messaggioScaduto(nome));
  };
  const attuale = new URL(page.url());
  const accesso = new URL(indirizzo(config.BASE, config.login.url));
  const sullaPaginaDiAccesso = attuale.origin === accesso.origin && attuale.pathname.replace(/\/+$/, '') === accesso.pathname.replace(/\/+$/, '');
  if (sullaPaginaDiAccesso) throw scaduta();
  try {
    await page.waitForSelector(config.login.pronto, { timeout: ATTESA_PRONTO_MS });
  } catch {
    throw scaduta();
  }
}

// Cookie di sessione salvati da --login: rimessi nel Chrome senza finestra.
async function ripristinaSessione(browser, profilo) {
  const file = fileSessione(profilo);
  if (!fs.existsSync(file)) return;
  let cookie;
  try {
    cookie = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return; // file rovinato: si va avanti con i cookie del profilo; se non bastano, la pagina dirà «Accesso scaduto»
  }
  const daRimettere = cookie.map(({ name, value, domain, path: p, httpOnly, secure, sameSite }) => ({ name, value, domain, path: p, httpOnly, secure, ...(sameSite ? { sameSite } : {}) }));
  if (daRimettere.length) await browser.setCookie(...daRimettere);
}

// ───────────── Cattura ─────────────

// Scatta tutte le pagine. Gli scatti vanno prima in una cartella provvisoria (out/.cattura-…) e si spostano al loro
// posto solo se tutte le pagine sono riuscite: con una sessione scaduta non si salva niente.
export async function cattura({ cartella = RADICE, nome, lancia = (o) => puppeteer.launch(o), log = console.log, profilo = cartellaProfilo() }) {
  const { dir, config } = leggiConfig(cartella, nome);
  const online = config.modo === 'online';
  const viewport = { ...VIEWPORT_PREDEFINITO, ...(config.VIEWPORT ?? {}) };
  const settleMs = config.SETTLE_MS ?? 600;
  if (online) {
    avvisaVecchioProfilo(cartella, log, profilo);
    fs.mkdirSync(profilo, { recursive: true, mode: 0o700 });
  }
  const provvisoria = path.join(dir, 'out', `.cattura-${process.pid}-${Date.now()}`);
  const dirScatti = path.join(provvisoria, 'live');
  fs.mkdirSync(dirScatti, { recursive: true });

  const layout = { pageW: viewport.width };
  const prodotti = []; // file prodotti, nell'ordine
  const daControllare = []; // { pagina, schermate, tipo, valore }
  const sostituzioni = []; // { pagina, selettore, testo, quanti }
  try {
    let browser;
    try {
      // chrome-headless-shell del motore. Online: il profilo dell'utente (cookie e memoria locale del login);
      // locale: un profilo temporaneo, come video-shotcraft.
      browser = await lancia({
        executablePath: percorsoChrome(),
        headless: 'shell',
        args: ['--hide-scrollbars', '--force-color-profile=srgb'],
        ...(online ? { userDataDir: profilo } : {}),
      });
    } catch (e) {
      const consiglio = online ? ' Se la finestra del login è ancora aperta, chiudila e riprova.' : '';
      throw new ErroreCattura(`Chrome non si è avviato: ${e.message.split('\n')[0]}.${consiglio}`);
    }
    try {
      if (online) await ripristinaSessione(browser, profilo);
      const page = await browser.newPage();
      await page.setViewport(viewport);

      // aspetta i font, poi una breve pausa: niente scatti con font provvisori o scheletri di caricamento
      const assesta = async () => {
        await page.evaluate(() => document.fonts.ready);
        await pausa(settleMs);
      };
      const scatta = async (file, opzioni = {}) => {
        await page.screenshot({ path: path.join(dirScatti, file), ...opzioni });
        prodotti.push(file);
      };
      // dati personali nel testo visibile della pagina, dopo le sostituzioni, più i valori dei campi dei moduli
      // (input e textarea visibili): innerText non li contiene, ma la schermata sì. Password, campi nascosti, caselle
      // e pulsanti esclusi.
      const controllaTesto = async (pagina, schermata) => {
        const testo = await page.evaluate(() => {
          const esclusi = new Set(['password', 'hidden', 'checkbox', 'radio', 'submit', 'button', 'reset', 'image', 'file']);
          const valori = [...document.querySelectorAll('input, textarea')]
            .filter((el) => !(el.tagName === 'INPUT' && esclusi.has(el.type)))
            .filter((el) => el.checkVisibility?.() ?? true)
            .map((el) => el.value)
            .filter(Boolean);
          return [document.body?.innerText ?? '', ...valori].join('\n');
        });
        for (const d of trovaDatiSensibili(testo)) {
          if (!daControllare.some((x) => x.pagina === pagina && x.tipo === d.tipo && x.valore === d.valore)) daControllare.push({ pagina, schermata, ...d });
        }
      };

      for (const pg of config.PAGES) {
        const regole = [...(config.sostituisci ?? []), ...(pg.sostituisci ?? [])];
        await page.goto(indirizzo(config.BASE, pg.path), { waitUntil: 'networkidle0' });
        if (online) await controllaAccesso(page, config, nome, profilo);
        await assesta();
        if (pg.waitMs) await pausa(pg.waitMs);
        const contati = await sostituisci(page, regole);
        regole.forEach((r, i) => sostituzioni.push({ pagina: pg.name, ...r, quanti: contati[i] }));

        const voce = { pageH: await page.evaluate(() => document.documentElement.scrollHeight) };
        layout[pg.name] = voce;

        // ---- 1. schermata intera a 2x ----
        await controllaTesto(pg.name, `${pg.name}-full.png`);
        await scatta(`${pg.name}-full.png`, { fullPage: true });
        log(`scattata ${pg.name}-full (${voce.pageH} px)`);

        // ---- 2. boxes: solo coordinate ----
        voce.boxes = {};
        for (const b of pg.boxes ?? []) {
          const els = await page.$$(b.selector);
          const scelti = b.all ? els.slice(0, b.max ?? els.length) : els.slice(0, 1);
          const riquadri = [];
          for (const el of scelti) riquadri.push(await riquadro(el));
          voce.boxes[b.key] = b.all ? riquadri : (riquadri[0] ?? null);
          log(`  boxes.${b.key}: ${riquadri.length}`);
        }

        // ---- 3. cutouts: PNG dell'elemento + riquadro ----
        voce.cutouts = [];
        for (const c of pg.cutouts ?? []) {
          let els = await page.$$(c.selector);
          if (c.parent) {
            // il contenitore dell'elemento (per esempio il guscio arrotondato di un campo di ricerca)
            const genitori = [];
            for (const el of els) {
              const g = (await el.evaluateHandle((e) => e.parentElement)).asElement();
              if (g) genitori.push(g);
            }
            els = genitori;
          }
          const scelti = c.all ? els.slice(0, c.max ?? els.length) : els.slice(0, 1);
          for (let i = 0; i < scelti.length; i++) {
            const file = c.all ? `${c.name}${i + 1}.png` : `${c.name}.png`;
            const r = await riquadro(scelti[i]);
            try {
              await scelti[i].screenshot({ path: path.join(dirScatti, file), omitBackground: !!c.omitBackground });
            } catch (e) {
              log(`  ritaglio non riuscito ${file}: ${e.message}`);
              continue;
            }
            prodotti.push(file);
            voce.cutouts.push({ file, ...r });
            log(`  ritaglio ${file}`);
          }
          if (scelti.length === 0) log(`  ritaglio mancante ${c.name} (nessun elemento per ${c.selector})`);
        }

        // ---- 4. schermata dopo un'interazione nella pagina (facoltativa) ----
        if (pg.interact) {
          const fatto = await page.evaluate(`(${pg.interact})()`);
          if (fatto) {
            await pausa(pg.interactWaitMs ?? 800);
            await sostituisci(page, regole);
            await controllaTesto(pg.name, `${pg.name}-after.png`);
            await scatta(`${pg.name}-after.png`, { fullPage: true });
            voce.afterPageH = await page.evaluate(() => document.documentElement.scrollHeight);
            log(`scattata ${pg.name}-after`);
          }
        }

        // ---- 5. fondo vuoto (facoltativo): elementi nascosti, per le inquadrature in cui volano dentro ----
        if (pg.hideForEmptyPlate) {
          await page.evaluate((sel) => document.querySelectorAll(sel).forEach((el) => { el.style.visibility = 'hidden'; }), pg.hideForEmptyPlate);
          await scatta(`${pg.name}-empty.png`, { fullPage: true });
          log(`scattata ${pg.name}-empty`);
          await page.evaluate((sel) => document.querySelectorAll(sel).forEach((el) => { el.style.visibility = ''; }), pg.hideForEmptyPlate);
        }
      }
    } finally {
      await browser.close().catch(() => {});
    }

    // Tutte le pagine riuscite: si spostano gli scatti al loro posto.
    const live = path.join(dir, 'public', 'textures', 'live');
    fs.mkdirSync(live, { recursive: true });
    for (const file of new Set(prodotti)) fs.renameSync(path.join(dirScatti, file), path.join(live, file));
    const fileLayout = path.join(dir, 'src', 'live-layout.json');
    fs.mkdirSync(path.dirname(fileLayout), { recursive: true });
    fs.writeFileSync(fileLayout, JSON.stringify(layout, null, 1) + '\n');
    const fileRapporto = path.join(dir, 'out', 'qa', 'cattura.md');
    fs.mkdirSync(path.dirname(fileRapporto), { recursive: true });
    fs.writeFileSync(fileRapporto, rapporto({ nome, config, prodotti: [...new Set(prodotti)], daControllare, sostituzioni }));

    log(`Fatto: ${new Set(prodotti).size} immagini in ${relativo(cartella, live)}/, coordinate in ${relativo(cartella, fileLayout)}.`);
    if (daControllare.length) {
      const tipi = [...new Set(daControllare.map((d) => d.tipo))].join(', ');
      log(`ATTENZIONE: ${daControllare.length} dati personali da controllare (${tipi}): vedi ${relativo(cartella, fileRapporto)}.`);
    } else {
      log(`Nessun dato personale riconosciuto. Rapporto: ${relativo(cartella, fileRapporto)}.`);
    }
    return { prodotti: [...new Set(prodotti)], daControllare, layout };
  } finally {
    fs.rmSync(provvisoria, { recursive: true, force: true });
  }
}

function rapporto({ nome, config, prodotti, daControllare, sostituzioni = [] }) {
  const righe = [
    `# Cattura delle schermate: ${nome}`,
    '',
    `Modo: ${config.modo}. Pagine: ${config.PAGES.map((p) => p.name).join(', ')}.`,
    '',
    '## Dati personali da controllare',
    '',
    'Cercati nel testo visibile di ogni pagina, dopo le sostituzioni: email, telefoni italiani, IBAN, codici fiscali.',
    'Nomi, indirizzi e cifre non si riconoscono da soli: vanno guardati nelle schermate.',
    '',
  ];
  if (daControllare.length) {
    righe.push('| Pagina | Schermata | Tipo di dato | Dato (in parte) | Stato |', '|---|---|---|---|---|');
    for (const d of daControllare) righe.push(`| ${d.pagina} | ${d.schermata} | ${d.tipo} | ${mascherato(d.valore)} | da controllare |`);
    righe.push('', 'Se il dato è vero (di un cliente o di una persona), aggiungi una regola in «sostituisci» di cattura.json e rifai la cattura; se è inventato, va bene così.');
  } else {
    righe.push('Nessun dato riconosciuto.');
  }
  righe.push('', '## Sostituzioni', '');
  if (sostituzioni.length) {
    righe.push('| Pagina | Selettore | Testo inventato | Elementi cambiati |', '|---|---|---|---|');
    for (const r of sostituzioni) righe.push(`| ${r.pagina} | \`${r.selettore}\` | ${r.testo} | ${r.quanti} |`);
    righe.push('', 'Le regole generali valgono su ogni pagina: controlla che cambino solo gli elementi giusti (0 = la regola lì non trova nulla).');
  } else {
    righe.push('Nessuna regola in «sostituisci».');
  }
  righe.push('', '## Immagini', '', ...prodotti.map((f) => `- ${f}`), '');
  return righe.join('\n');
}

// ───────────── Login (modo online) ─────────────

// Chrome con finestra scaricato dalla preparazione.
async function lanciaFinestra(opzioni) {
  if (!opzioni.executablePath || !fs.existsSync(opzioni.executablePath)) {
    throw new ErroreCattura('Chrome con finestra non trovato: rifai la preparazione (node prepara.mjs) e riprova. Senza, la cattura online non è disponibile.');
  }
  return puppeteer.launch(opzioni);
}

// Apre Chrome con finestra sul profilo della cartella di lavoro, sulla pagina di accesso. Il login lo fa l'utente:
// qui non si scrive niente nella pagina. Quando compare il selettore «pronto» (fino a 10 minuti) si salvano i cookie
// di sessione, si chiude e si stampa «Accesso fatto».
export async function login({ cartella = RADICE, nome, lancia = lanciaFinestra, log = console.log, attesaMs = ATTESA_LOGIN_MS, profilo = cartellaProfilo() }) {
  const { config } = leggiConfig(cartella, nome, { soloLogin: true });
  if (config.modo !== 'online') throw new ErroreCattura('il login serve solo nel modo online: in cattura.json «modo» è "locale"');
  avvisaVecchioProfilo(cartella, log, profilo);
  // solo il proprietario entra nella cartella del profilo (mode vale per le cartelle nuove)
  fs.mkdirSync(profilo, { recursive: true, mode: 0o700 });
  cancellaSessione(profilo); // i cookie di un login precedente non valgono per questo
  const browser = await lancia({
    executablePath: percorsoChromeFinestra(cartella),
    headless: false,
    userDataDir: profilo,
    defaultViewport: null,
    args: ['--window-size=1280,900', '--no-first-run', '--no-default-browser-check'],
  });
  let finito = false;
  try {
    const page = (await browser.pages())[0] ?? (await browser.newPage());
    log('Si apre Chrome sulla pagina di accesso: fai il login nella finestra (la password non passa da Claude).');
    log(`Aspetto fino a ${Math.round(attesaMs / 60000)} minuti.`);
    const chiusa = new Promise((_, ko) => {
      browser.once('disconnected', () => {
        if (!finito) ko(new ErroreCattura(`finestra di Chrome chiusa prima della fine del login: rilancia \`cattura.mjs ${nome} --login\``));
      });
    });
    chiusa.catch(() => {});
    await page.goto(indirizzo(config.BASE, config.login.url));
    try {
      await Promise.race([page.waitForSelector(config.login.pronto, { timeout: attesaMs }), chiusa]);
    } catch (e) {
      if (e instanceof ErroreCattura) throw e;
      throw new ErroreCattura(`login non completato entro ${Math.round(attesaMs / 60000)} minuti: rilancia \`cattura.mjs ${nome} --login\``);
    }
    // cookie senza scadenza (di sessione): Chrome li perde alla chiusura, la cattura li rimette
    const sessione = (await browser.cookies()).filter((c) => c.session || c.expires === -1);
    scriviSessione(profilo, sessione);
    finito = true;
    log('Accesso fatto');
  } finally {
    finito = true;
    await browser.close().catch(() => {});
  }
}

// ───────────── Riga di comando ─────────────

// Solo se lanciato da riga di comando (i test importano le funzioni). realpath: Node risolve i collegamenti del
// percorso (su Mac /var → /private/var), argv[1] no.
const lanciato = () => {
  try {
    return Boolean(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
};

if (lanciato()) {
  const [nome, ...resto] = process.argv.slice(2);
  const sconosciuti = resto.filter((a) => a !== '--login');
  try {
    if (sconosciuti.length) throw new ErroreCattura(`opzione sconosciuta: ${sconosciuti.join(' ')} (uso: cattura.mjs <nome> [--login])`);
    if (resto.includes('--login')) await login({ nome });
    else await cattura({ nome });
  } catch (e) {
    esci(e instanceof ErroreCattura ? e.message : (e?.message ?? String(e)));
  }
}
