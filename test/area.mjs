// Banco di prova: percorsi del repository e cartelle temporanee per i test.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const RADICE_REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SKILL = path.join(RADICE_REPO, 'skill', 'osvideopromo');

const create = [];
process.on('exit', () => {
  for (const d of create) fs.rmSync(d, { recursive: true, force: true });
});

// Cartella temporanea nuova, cancellata alla fine del processo di test.
export function tempDir(prefisso = 'osvideopromo-') {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), prefisso));
  create.push(d);
  return d;
}
