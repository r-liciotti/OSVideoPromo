#!/usr/bin/env node
// Preparazione della cartella di lavoro di OSVideoPromo: modello della skill, motore os-engine, strumenti, Chrome con
// finestra (cattura online), uv (analisi del ritmo), verifica.
// Gira PRIMA che esistano node_modules: importa solo moduli node:*.
// Uso: node prepara.mjs [--cartella <dir>] [--controlla]
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Dipendenze del modello, con le versioni con cui è provato (le stesse del package.json del repository: un test lo controlla).
// Il motore arriva dall'indirizzo di skill.json. puppeteer-core serve alla cattura online (Chrome con finestra).
// Niente typescript: il cliente non compila a mano, il controllo dei tipi è un test del repository.
const DIPENDENZE_MODELLO = {
  'puppeteer-core': '26.0.0',
  react: '19.2.7',
  'react-dom': '19.2.7',
};

// skill.json: versione della skill e motore (versione e indirizzo dell'archivio). OSVIDEOPROMO_MOTORE_URL sostituisce
// l'indirizzo (test e sviluppo: per esempio un archivio locale file:…).
export function leggiConfigurazione(dirSkill) {
  const config = JSON.parse(fs.readFileSync(path.join(dirSkill, 'skill.json'), 'utf8'));
  if (process.env.OSVIDEOPROMO_MOTORE_URL) config.motore = { ...config.motore, url: process.env.OSVIDEOPROMO_MOTORE_URL };
  return config;
}

// Cartella di lavoro predefinita: Documents/VideoPromo (su Mac e Windows la cartella si chiama Documents sul disco).
// OSVIDEOPROMO_CARTELLA la sostituisce.
export function cartellaLavoroPredefinita({ piattaforma = process.platform, casa = os.homedir() } = {}) {
  if (process.env.OSVIDEOPROMO_CARTELLA) return path.resolve(process.env.OSVIDEOPROMO_CARTELLA);
  const p = piattaforma === 'win32' ? path.win32 : path.posix;
  return p.join(casa, 'Documents', 'VideoPromo');
}

// package.json della cartella di lavoro: il motore dall'archivio HTTPS (mai github: o git+ssh, che sul PC del cliente
// chiederebbero git), le dipendenze del modello con le loro versioni.
export function packageCliente(config) {
  return {
    name: 'osvideopromo-lavoro',
    private: true,
    type: 'module',
    description: 'Cartella di lavoro della skill OSVideoPromo: generata da prepara.mjs, non modificare a mano.',
    dependencies: { 'os-engine': config.motore.url, ...DIPENDENZE_MODELLO },
  };
}

// ───────────── Stato della preparazione: <cartella>/.osvideopromo/stato.json ─────────────
// { versioneSkill, versioneMotore, passi: { <passo>: { ok: true, data, secondi } | { ok: false, data, errore } } }
// I passi facoltativi, se falliscono, non bloccano: restano da rifare (ok: false, con il loro avviso) e `prepara` li ritenta.
export const PASSI_FACOLTATIVI = ['chrome-finestra', 'ritmo'];
export const PASSI = ['modello', 'dipendenze', 'strumenti', 'chrome-finestra', 'ritmo', 'verifica'];
const cartellaStato = (cartella) => path.join(cartella, '.osvideopromo');
const fileStato = (cartella) => path.join(cartellaStato(cartella), 'stato.json');
export const fileLog = (cartella) => path.join(cartellaStato(cartella), 'preparazione.log');

export function leggiStato(cartella) {
  try {
    const stato = JSON.parse(fs.readFileSync(fileStato(cartella), 'utf8'));
    return { ...stato, passi: stato.passi ?? {} };
  } catch {
    return { passi: {} };
  }
}

// scrittura atomica: un'interruzione a metà non lascia uno stato illeggibile
function scriviStato(cartella, stato) {
  fs.mkdirSync(cartellaStato(cartella), { recursive: true });
  const provvisorio = `${fileStato(cartella)}.${process.pid}.tmp`;
  fs.writeFileSync(provvisorio, JSON.stringify(stato, null, 2) + '\n');
  fs.renameSync(provvisorio, fileStato(cartella));
}

// Passi da fare, in ordine. Nuova versione della skill: tutto; nuova versione del motore: dalle dipendenze in poi;
// altrimenti dal primo passo obbligatorio non riuscito o mancante in poi (ogni passo si appoggia su quelli prima),
// più i passi facoltativi non riusciti.
export function passiDaFare(stato, config) {
  const manca = (p) => stato.passi?.[p]?.ok !== true;
  let da = PASSI.findIndex((p) => !PASSI_FACOLTATIVI.includes(p) && manca(p));
  if (da < 0) da = PASSI.length;
  if (stato.versioneSkill !== config.versione) da = 0;
  else if (stato.versioneMotore !== config.motore.versione) da = Math.min(da, PASSI.indexOf('dipendenze'));
  // un passo facoltativo fallito si ritenta da solo, senza rifare quelli che lo seguono
  return PASSI.filter((p, i) => i >= da || (PASSI_FACOLTATIVI.includes(p) && manca(p)));
}

// ───────────── Modello: le parti gestite dalla skill ─────────────
// Sostituisce src/, strumenti/, tsconfig.json, prova/, suoni-extra.json, inkpress/ e galleria/ con quelli della skill
// e scrive package.json.
// Non tocca video/ (i video del cliente), .osvideopromo/ (stato, log, Chrome, uv) né node_modules/.
// prova/: il video di prova (passo verifica), che non sta in video/. inkpress/: il modello Ink Press, che
// `nuovo-video --modello inkpress` copia in video/<nome>/. galleria/: la pagina delle anteprime (`strumenti/galleria.mjs`);
// la sua sottocartella media/ (circa 320 MB di video scaricati) resta com'è, non si cancella e non si copia dalla skill.
// Le parti che il modello non ha non fanno errore.
export const PARTI_GESTITE = ['src', 'strumenti', 'tsconfig.json', 'prova', 'suoni-extra.json', 'inkpress', 'galleria'];
const PARTI_CONSERVATE = { galleria: 'media' };
export function installaModello(cartella, dirSkill) {
  const modello = path.join(dirSkill, 'modello');
  fs.mkdirSync(cartella, { recursive: true });
  for (const parte of PARTI_GESTITE) {
    const destinazione = path.join(cartella, parte);
    const conservata = PARTI_CONSERVATE[parte];
    if (conservata && fs.existsSync(destinazione)) {
      for (const voce of fs.readdirSync(destinazione)) if (voce !== conservata) fs.rmSync(path.join(destinazione, voce), { recursive: true, force: true });
    } else {
      fs.rmSync(destinazione, { recursive: true, force: true });
    }
    const sorgente = path.join(modello, parte);
    const filtro = conservata ? (origine) => path.relative(sorgente, origine).split(path.sep)[0] !== conservata : undefined;
    if (fs.existsSync(sorgente)) fs.cpSync(sorgente, destinazione, { recursive: true, filter: filtro });
  }
  fs.writeFileSync(path.join(cartella, 'package.json'), JSON.stringify(packageCliente(leggiConfigurazione(dirSkill)), null, 2) + '\n');
}

// ───────────── Esecuzione silenziosa ─────────────
// Esegue un comando accodando stdout e stderr al log; a schermo niente. ultimeRighe: le ultime 15, per l'errore.
export function eseguiQuieto(comando, argomenti, { cwd, log, env = process.env }) {
  fs.mkdirSync(path.dirname(log), { recursive: true });
  fs.appendFileSync(log, `\n$ ${path.basename(comando)} ${argomenti.join(' ')}\n`);
  return new Promise((risolvi) => {
    const ultime = [];
    let resto = '';
    const accoda = (pezzo) => {
      fs.appendFileSync(log, pezzo);
      const righe = (resto + pezzo.toString()).split(/\r?\n/);
      resto = righe.pop();
      for (const r of righe) if (r.trim()) ultime.push(r);
      if (ultime.length > 15) ultime.splice(0, ultime.length - 15);
    };
    let figlio;
    try {
      figlio = spawn(comando, argomenti, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    } catch (e) {
      fs.appendFileSync(log, `${e.message}\n`);
      return risolvi({ ok: false, codice: -1, ultimeRighe: [e.message] });
    }
    figlio.stdout.on('data', accoda);
    figlio.stderr.on('data', accoda);
    figlio.on('error', (e) => {
      fs.appendFileSync(log, `${e.message}\n`);
      risolvi({ ok: false, codice: -1, ultimeRighe: [...ultime, e.message].slice(-15) });
    });
    figlio.on('close', (codice, segnale) => {
      if (resto.trim()) ultime.push(resto);
      // come è finito, sempre nel log: un comando che fallisce senza scrivere nulla altrimenti non lascia tracce
      const fine = segnale ? `terminato dal segnale ${segnale}` : `uscito con codice ${codice}`;
      fs.appendFileSync(log, `\n[${fine}]\n`);
      if (codice !== 0 && !ultime.length) ultime.push(fine);
      risolvi({ ok: codice === 0, codice: codice ?? -1, segnale: segnale ?? null, ultimeRighe: ultime.slice(-15) });
    });
  });
}

// npm accanto al Node in uso, eseguito con quel Node: funziona anche con un Node privato fuori dal PATH.
// Mac e Linux: <prefisso>/bin/node e <prefisso>/lib/node_modules/npm; Windows: node.exe e node_modules\npm accanto.
export function npmDi(execPath, piattaforma = process.platform) {
  const p = piattaforma === 'win32' ? path.win32 : path.posix;
  const dir = p.dirname(execPath);
  if (piattaforma === 'win32') return { comando: execPath, argomenti: [p.join(dir, 'node_modules', 'npm', 'bin', 'npm-cli.js')] };
  const standard = p.join(dir, '..', 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js');
  // Homebrew tiene npm fuori dalla cartella di node: il collegamento bin/npm accanto a node porta al suo npm-cli.js
  let cli = standard;
  if (!fs.existsSync(standard)) {
    try {
      const vicino = fs.realpathSync(p.join(dir, 'npm'));
      if (vicino.endsWith('npm-cli.js')) cli = vicino;
    } catch { /* resta quello standard */ }
  }
  return { comando: execPath, argomenti: [cli] };
}

// ───────────── I passi ─────────────
const durata = (secondi) => (secondi < 60 ? `${Math.max(1, Math.round(secondi))} s` : `${Math.round(secondi / 60)} min`);

// Motivo semplice dalle ultime righe di npm: rete, archivio rovinato, altro.
function motivoDipendenze(righe) {
  const testo = righe.join('\n');
  if (/ECONNREFUSED|ENOTFOUND|ETIMEDOUT|EAI_AGAIN|ENETUNREACH|ECONNRESET|fetch failed|E404|E403|network|socket hang up|certificate/i.test(testo)) {
    return 'non riesco a scaricare il motore (controlla la connessione a internet)';
  }
  if (/TAR_|zlib|gzip|tarball|unexpected end|EINTEGRITY|invalid.*(tar|archive)/i.test(testo)) return "l'archivio del motore scaricato è rovinato";
  return "l'installazione del motore non è riuscita";
}

const DESCRIZIONI = {
  modello: () => 'Copio i file della skill',
  dipendenze: () => 'Scarico e installo il motore',
  // dal motore 0.4.0 FFmpeg per Mac arriva già pronto: niente più compilazione da 10 minuti sui Mac Intel
  strumenti: () => 'Preparo gli strumenti (Chrome, FFmpeg e suoni): circa 2 minuti',
  'chrome-finestra': () => 'Scarico Chrome per la cattura online',
  ritmo: () => "Preparo l'analisi del ritmo della musica",
  verifica: () => 'Provo a fare un video di prova',
};

// Avvisi dei passi che non bloccano (parole fisse: le ripetono SKILL.md e i test).
export const AVVISO_CHROME = 'Cattura online non disponibile';
export const AVVISO_RITMO = 'Analisi del ritmo non disponibile: si useranno i bpm del catalogo';

// ───────────── Chrome con finestra (cattura online) ─────────────
// Chrome for Testing nella versione di chrome-headless-shell del motore, in <cartella>/.osvideopromo/chrome/.
const cartellaChrome = (cartella) => path.join(cartellaStato(cartella), 'chrome');

function buildIdChrome(cartella) {
  try {
    const versioni = JSON.parse(fs.readFileSync(path.join(cartella, 'node_modules', 'os-engine', 'render', 'versioni-strumenti.json'), 'utf8'));
    return versioni.chrome.buildId ?? null;
  } catch {
    return null;
  }
}

// Eseguibile di Chrome con finestra (stesso percorso che calcola @puppeteer/browsers); null se manca il motore.
// Non controlla che il file esista: lo fa chi lo usa.
export function percorsoChromeFinestra(cartella, { piattaforma = process.platform, arch = process.arch } = {}) {
  const buildId = buildIdChrome(cartella);
  if (!buildId) return null;
  const radice = cartellaChrome(cartella);
  if (piattaforma === 'win32') return path.join(radice, 'chrome', `win64-${buildId}`, 'chrome-win64', 'chrome.exe');
  const mac = arch === 'arm64' ? { piattaforma: 'mac_arm', cartella: 'chrome-mac-arm64' } : { piattaforma: 'mac', cartella: 'chrome-mac-x64' };
  return path.join(radice, 'chrome', `${mac.piattaforma}-${buildId}`, mac.cartella, 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing');
}

// Gira nella cartella di lavoro (node -e risolve gli import da lì), dove è installato @puppeteer/browsers insieme al motore.
const CODICE_SCARICA_CHROME = `
import { Browser, detectBrowserPlatform, install } from '@puppeteer/browsers';
const [buildId, cacheDir] = process.argv.slice(1);
const platform = detectBrowserPlatform();
if (!platform) throw new Error('Sistema non supportato da Chrome for Testing: ' + process.platform + ' ' + process.arch);
await install({ browser: Browser.CHROME, buildId, platform, cacheDir });
`;

// ───────────── uv (analisi del ritmo con librosa) ─────────────
// Ultima versione stabile al 4/12/2026, fissata: la release di GitHub cambierebbe comportamento senza che i test lo vedano.
export const VERSIONE_UV = '0.13.13';
const ARCHIVI_UV = {
  'darwin-x64': 'uv-x86_64-apple-darwin.tar.gz',
  'darwin-arm64': 'uv-aarch64-apple-darwin.tar.gz',
  'win32-x64': 'uv-x86_64-pc-windows-msvc.zip',
};
const SISTEMA_PREDEFINITO = () => ({ piattaforma: process.platform, arch: process.arch });
const nomeUv = (piattaforma) => (piattaforma === 'win32' ? 'uv.exe' : 'uv');
const cartellaUv = (cartella) => path.join(cartellaStato(cartella), 'uv');

// uv scaricato in <cartella>/.osvideopromo/uv/; null se non c'è.
export function percorsoUv(cartella, { piattaforma = process.platform } = {}) {
  const exe = path.join(cartellaUv(cartella), nomeUv(piattaforma));
  return fs.existsSync(exe) ? exe : null;
}

// fetch con un tempo massimo (`secondi`, per tutta la risposta): una rete bloccata non lascia la preparazione appesa.
async function prendiConTempo(url, secondi) {
  try {
    const r = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(secondi * 1000) });
    return { ok: r.ok, status: r.status, dati: r.ok ? Buffer.from(await r.arrayBuffer()) : null };
  } catch (e) {
    if (e.name === 'TimeoutError' || e.name === 'AbortError') throw new Error(`download di uv non riuscito: nessuna risposta in ${secondi} s (${url})`);
    throw e;
  }
}

// Scarica `url` in `destinazione` e controlla lo SHA-256 pubblicato accanto (url + '.sha256').
// `secondi`: tempo massimo di ciascun download (predefinito 5 minuti).
export async function scaricaUv({ url, destinazione, secondi = 300 }) {
  const [archivio, somma] = await Promise.all([prendiConTempo(url, secondi), prendiConTempo(`${url}.sha256`, secondi)]);
  if (!archivio.ok) throw new Error(`download di uv non riuscito (${archivio.status}): ${url}`);
  if (!somma.ok) throw new Error(`somma di controllo di uv non trovata (${somma.status}): ${url}.sha256`);
  const dati = archivio.dati;
  const atteso = somma.dati.toString('utf8').trim().split(/\s+/)[0].toLowerCase();
  const ottenuto = createHash('sha256').update(dati).digest('hex');
  if (ottenuto !== atteso) throw new Error(`uv scaricato è corrotto (SHA-256 diverso da quello atteso): ${url}`);
  fs.mkdirSync(path.dirname(destinazione), { recursive: true });
  fs.writeFileSync(destinazione, dati);
}

// Scompatta con tar (su Mac e su Windows 10 o più: tar.exe di System32, non quello di Git Bash).
export async function estraiArchivio({ archivio, destinazione, log }) {
  fs.mkdirSync(destinazione, { recursive: true });
  const tar = process.platform === 'win32' ? path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe') : 'tar';
  const r = await eseguiQuieto(tar, ['-xf', archivio, '-C', destinazione], { cwd: path.dirname(archivio), log });
  if (!r.ok) throw new Error(`non riesco a scompattare ${path.basename(archivio)}`);
}

// Primo file con quel nome dentro `cartella`, anche in sottocartelle (l'archivio per Mac ha una cartella, quello per Windows no).
function trovaFile(cartella, nome) {
  for (const voce of fs.readdirSync(cartella, { withFileTypes: true })) {
    const percorso = path.join(cartella, voce.name);
    if (voce.isFile() && voce.name === nome) return percorso;
    if (voce.isDirectory()) {
      const dentro = trovaFile(percorso, nome);
      if (dentro) return dentro;
    }
  }
  return null;
}

async function procuraUv({ cartella, sistema, scarica, estrai, log }) {
  const esistente = percorsoUv(cartella, sistema);
  if (esistente) return esistente;
  const archivio = ARCHIVI_UV[`${sistema.piattaforma}-${sistema.arch}`];
  if (!archivio) throw new Error(`uv non è previsto per ${sistema.piattaforma} ${sistema.arch}`);
  const base = cartellaUv(cartella);
  const provvisoria = path.join(base, 'provvisoria');
  fs.rmSync(base, { recursive: true, force: true });
  try {
    fs.mkdirSync(provvisoria, { recursive: true });
    const file = path.join(provvisoria, archivio);
    const estratto = path.join(provvisoria, 'estratto');
    await scarica({ url: `https://github.com/astral-sh/uv/releases/download/${VERSIONE_UV}/${archivio}`, destinazione: file });
    await estrai({ archivio: file, destinazione: estratto, log });
    const trovato = trovaFile(estratto, nomeUv(sistema.piattaforma));
    if (!trovato) throw new Error('uv non c\'è nell\'archivio scaricato');
    const exe = path.join(base, nomeUv(sistema.piattaforma));
    fs.copyFileSync(trovato, exe);
    fs.chmodSync(exe, 0o755);
    return exe;
  } catch (e) {
    fs.rmSync(base, { recursive: true, force: true });
    throw e;
  } finally {
    fs.rmSync(provvisoria, { recursive: true, force: true });
  }
}

// ───────────── Video di prova ─────────────
// `node strumenti/render.mjs prova` scrive qui il video di prova del modello (cartella gestita dalla skill, ma fuori dalle parti sostituite).
export const VIDEO_PROVA = path.join('.osvideopromo', 'prova.mp4');

// Durata in secondi di un file video con ffprobe del motore; 0 se non si legge.
async function durataVideo({ cartella, file, esegui, log, env }) {
  const { percorsoFfprobe } = await import(pathToFileURL(path.join(cartella, 'node_modules', 'os-engine', 'render', 'ffmpeg.mjs')).href);
  const r = await esegui(percorsoFfprobe(), ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { cwd: cartella, log, env });
  if (!r.ok) return 0;
  const durata = Number.parseFloat(r.ultimeRighe.at(-1) ?? '');
  return Number.isFinite(durata) ? durata : 0;
}

// Un passo: { ok } oppure { ok: false, motivo } oppure { ok: true, avviso }.
async function eseguiPasso(passo, { cartella, dirSkill, config, esegui, sistema, scarica, estrai }) {
  const log = fileLog(cartella);
  // Node in uso per primo nel PATH: gli script di npm (per esempio quello di esbuild) chiamano `node`
  const env = { ...process.env, PATH: `${path.dirname(process.execPath)}${path.delimiter}${process.env.PATH ?? ''}` };
  if (passo === 'modello') {
    installaModello(cartella, dirSkill);
    return { ok: true };
  }
  if (passo === 'dipendenze') {
    const npm = npmDi(process.execPath);
    const r = await esegui(npm.comando, [...npm.argomenti, 'install', '--no-audit', '--no-fund', '--update-notifier=false'], { cwd: cartella, log, env });
    if (!r.ok) return { ok: false, motivo: motivoDipendenze(r.ultimeRighe) };
    let versione = null;
    try {
      versione = JSON.parse(fs.readFileSync(path.join(cartella, 'node_modules', 'os-engine', 'package.json'), 'utf8')).version;
    } catch { /* sotto */ }
    if (versione !== config.motore.versione) return { ok: false, motivo: `il motore installato (${versione ?? 'nessuno'}) non è la versione attesa ${config.motore.versione}` };
    return { ok: true };
  }
  if (passo === 'strumenti') {
    const r = await esegui(process.execPath, [path.join(cartella, 'node_modules', 'os-engine', 'render', 'scarica-strumenti.mjs')], { cwd: cartella, log, env });
    return r.ok ? { ok: true } : { ok: false, motivo: 'non sono riuscita a preparare gli strumenti (Chrome, FFmpeg o i suoni)' };
  }
  if (passo === 'chrome-finestra') {
    const buildId = buildIdChrome(cartella);
    if (!buildId) return { ok: true, avviso: AVVISO_CHROME };
    const r = await esegui(process.execPath, ['--input-type=module', '-e', CODICE_SCARICA_CHROME, buildId, cartellaChrome(cartella)], { cwd: cartella, log, env });
    return r.ok ? { ok: true } : { ok: true, avviso: AVVISO_CHROME };
  }
  if (passo === 'ritmo') {
    try {
      const uv = await procuraUv({ cartella, sistema, scarica, estrai, log });
      // --no-build come in strumenti/ritmo.mjs: sui Mac Intel numba e llvmlite recenti non hanno il pacchetto pronto
      const r = await esegui(uv, ['run', '--no-build', '--python', '3.11', '--with', 'librosa', '--with', 'scipy', 'python', '-c', 'import librosa'], { cwd: cartella, log, env });
      return r.ok ? { ok: true } : { ok: true, avviso: AVVISO_RITMO };
    } catch (e) {
      fs.appendFileSync(log, `uv: ${e.message}\n`);
      return { ok: true, avviso: AVVISO_RITMO };
    }
  }
  if (passo === 'verifica') {
    const video = path.join(cartella, VIDEO_PROVA);
    fs.rmSync(video, { force: true });
    const r = await esegui(process.execPath, [path.join(cartella, 'strumenti', 'render.mjs'), 'prova'], { cwd: cartella, log, env });
    // il motivo lo scrive render.mjs in una riga «ERRORE: …»; altre righe (pile di chiamate) non si mostrano
    const motivo = r.ultimeRighe.findLast((riga) => riga.startsWith('ERRORE:'))?.replace(/^ERRORE:\s*/, '');
    const fallito = (dettaglio) => ({ ok: false, motivo: `il video di prova non è riuscito${dettaglio ? ` (${dettaglio})` : ''}` });
    if (!r.ok) return fallito(motivo);
    if (!fs.existsSync(video)) return fallito('il file del video non c\'è');
    if (!((await durataVideo({ cartella, file: video, esegui, log, env })) > 0)) return fallito('il video è vuoto');
    return { ok: true };
  }
  throw new Error(`passo sconosciuto: ${passo}`);
}

// Avvisi segnati nello stato dai passi che non bloccano, nell'ordine dei passi.
const avvisiDelloStato = (stato) => PASSI.map((p) => stato.passi[p]?.avviso).filter(Boolean);

// Prepara la cartella di lavoro: fa i passi che mancano, salva lo stato dopo ognuno. → { pronta, avvisi, motivo?, fatti }
// avvisi: cosa non è disponibile senza bloccare (cattura online, analisi del ritmo); restano anche negli avvii successivi.
// esegui, scarica, estrai, sistema: per i test (al posto di eseguiQuieto, scaricaUv, estraiArchivio, piattaforma in uso).
// stampa: una riga a schermo (predefinito process.stdout).
export async function prepara({
  cartella, dirSkill, esegui = eseguiQuieto, stampa = (t) => process.stdout.write(t),
  sistema = SISTEMA_PREDEFINITO(), scarica = scaricaUv, estrai = estraiArchivio,
}) {
  const config = leggiConfigurazione(dirSkill);
  const stato = leggiStato(cartella);
  const daFare = passiDaFare(stato, config);
  if (!daFare.length) return { pronta: true, avvisi: avvisiDelloStato(stato), fatti: [] };

  // i passi rimessi in gioco perdono il loro «ok» PRIMA di cominciare: un'interruzione non lascia uno stato pronta falso
  for (const p of daFare) delete stato.passi[p];
  Object.assign(stato, { versioneSkill: config.versione, versioneMotore: config.motore.versione });
  scriviStato(cartella, stato);
  fs.appendFileSync(fileLog(cartella), `\n=== ${new Date().toISOString()} preparazione: skill ${config.versione}, motore ${config.motore.versione}, passi ${daFare.join(', ')}\n`);

  for (const passo of daFare) {
    stampa(`${DESCRIZIONI[passo]()}… `);
    const inizio = Date.now();
    let esito;
    try {
      esito = await eseguiPasso(passo, { cartella, dirSkill, config, esegui, sistema, scarica, estrai });
    } catch (e) {
      fs.appendFileSync(fileLog(cartella), `${e.stack ?? e.message}\n`);
      esito = { ok: false, motivo: `errore imprevisto (${e.message})` };
    }
    const secondi = Math.round((Date.now() - inizio) / 100) / 10;
    const data = new Date().toISOString();
    // un passo facoltativo fallito (avviso) resta da rifare: ok false, così il prossimo avvio lo ritenta
    stato.passi[passo] = esito.avviso
      ? { ok: false, data, errore: esito.avviso, avviso: esito.avviso }
      : esito.ok ? { ok: true, data, secondi } : { ok: false, data, errore: esito.motivo };
    scriviStato(cartella, stato);
    if (!esito.ok) {
      stampa('non riuscito\n');
      return { pronta: false, avvisi: avvisiDelloStato(stato), motivo: esito.motivo, fatti: daFare.slice(0, daFare.indexOf(passo)) };
    }
    stampa(esito.avviso ? 'non disponibile\n' : `fatto (${durata(secondi)})\n`);
  }
  return { pronta: true, avvisi: avvisiDelloStato(stato), fatti: daFare };
}

// ───────────── Riga di comando ─────────────
const NOMI = {
  modello: 'i file della skill',
  dipendenze: 'il motore',
  strumenti: 'gli strumenti (Chrome, FFmpeg, suoni)',
  'chrome-finestra': 'Chrome per la cattura online',
  ritmo: "l'analisi del ritmo",
  verifica: 'il video di prova',
};

async function principale(args) {
  const dirSkill = path.dirname(fileURLToPath(import.meta.url));
  const i = args.indexOf('--cartella');
  const cartella = i >= 0 && args[i + 1] ? path.resolve(args[i + 1]) : cartellaLavoroPredefinita();

  if (args.includes('--controlla')) {
    const daFare = passiDaFare(leggiStato(cartella), leggiConfigurazione(dirSkill));
    if (!daFare.length) {
      console.log('Pronta.');
      return 0;
    }
    // solo passi facoltativi da rifare: la cartella funziona comunque
    if (daFare.every((p) => PASSI_FACOLTATIVI.includes(p))) {
      console.log(`Pronta. Da completare: ${daFare.map((p) => NOMI[p]).join(', ')}.`);
      return 0;
    }
    console.log(`Da preparare: ${daFare.map((p) => NOMI[p]).join(', ')}.`);
    return 1;
  }

  const esito = await prepara({ cartella, dirSkill });
  if (esito.pronta) {
    console.log('Pronta.');
    for (const a of esito.avvisi) console.log(`Avviso: ${a}.`);
    return 0;
  }
  console.log(`Non pronta: ${esito.motivo}. Dettagli in ${fileLog(cartella)}`);
  return 1;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  principale(process.argv.slice(2)).then((codice) => { process.exitCode = codice; }, (e) => {
    console.log(`Non pronta: errore imprevisto (${e.message}).`);
    process.exitCode = 1;
  });
}
