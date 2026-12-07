// Chrome con finestra (Chrome for Testing) scaricato da prepara.mjs in <cartella di lavoro>/.osvideopromo/chrome/.
// Gli strumenti girano nella cartella di lavoro, dove prepara.mjs non c'è: il calcolo del percorso è ripetuto qui,
// identico. Un test del repository (test/cattura.test.mjs) controlla che i due diano lo stesso risultato.
// Qui anche la cartella del profilo di Chrome della cattura online (cartellaProfilo).
// Solo moduli node:*.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Versione di Chrome del motore (la stessa di chrome-headless-shell), da node_modules/os-engine; null se manca il motore.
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
  const radice = path.join(cartella, '.osvideopromo', 'chrome');
  if (piattaforma === 'win32') return path.join(radice, 'chrome', `win64-${buildId}`, 'chrome-win64', 'chrome.exe');
  const mac = arch === 'arm64' ? { piattaforma: 'mac_arm', cartella: 'chrome-mac-arm64' } : { piattaforma: 'mac', cartella: 'chrome-mac-x64' };
  return path.join(radice, 'chrome', `${mac.piattaforma}-${buildId}`, mac.cartella, 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing');
}

// Profilo di Chrome della cattura online (cookie del login dell'utente e sessione-osvideopromo.json): nei dati delle app
// del sistema, mai in Documenti, che iCloud («Scrivania e Documenti») e OneDrive copiano spesso sul cloud e sugli altri
// computer dell'utente.
//   Mac:     ~/Library/Application Support/OSVideoPromo/profilo-chrome
//   Windows: %LOCALAPPDATA%\OSVideoPromo\profilo-chrome
//   Linux:   $XDG_DATA_HOME/OSVideoPromo/profilo-chrome (senza XDG_DATA_HOME: ~/.local/share/…)
// OSVIDEOPROMO_PROFILO lo sposta altrove (per i test, come OSVIDEOPROMO_CARTELLA).
export function cartellaProfilo({ piattaforma = process.platform, home = os.homedir(), env = process.env } = {}) {
  if (env.OSVIDEOPROMO_PROFILO) return env.OSVIDEOPROMO_PROFILO;
  if (piattaforma === 'win32') return path.win32.join(env.LOCALAPPDATA || path.win32.join(home, 'AppData', 'Local'), 'OSVideoPromo', 'profilo-chrome');
  if (piattaforma === 'darwin') return path.posix.join(home, 'Library', 'Application Support', 'OSVideoPromo', 'profilo-chrome');
  return path.posix.join(env.XDG_DATA_HOME || path.posix.join(home, '.local', 'share'), 'OSVideoPromo', 'profilo-chrome');
}

// Cartella del profilo delle versioni precedenti, dentro la cartella di lavoro (in Documenti).
export const VECCHIO_PROFILO = 'profilo-chrome';
