// uv (analisi del ritmo con librosa) scaricato da prepara.mjs in <cartella di lavoro>/.osvideopromo/uv/.
// Gli strumenti girano nella cartella di lavoro, dove prepara.mjs non c'è: il calcolo del percorso è ripetuto qui,
// identico. Un test del repository (test/ritmo.test.mjs) controlla che i due diano lo stesso risultato.
// Solo moduli node:*.
import fs from 'node:fs';
import path from 'node:path';

// uv della cartella di lavoro; null se non è stato scaricato.
export function percorsoUv(cartella, { piattaforma = process.platform } = {}) {
  const exe = path.join(cartella, '.osvideopromo', 'uv', piattaforma === 'win32' ? 'uv.exe' : 'uv');
  return fs.existsSync(exe) ? exe : null;
}
