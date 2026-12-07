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

// Cartella di lavoro come quella del cliente (nome con spazi e accento): il modello della skill copiato da
// installaModello e node_modules collegato a quello del repository (os-engine 0.4.2 già installato).
// Gli strumenti si lanciano da lì: `node <cartella>/strumenti/<strumento>.mjs …`.
export async function cartellaDiLavoro(prefisso = 'lavoro ') {
  const { installaModello } = await import('../skill/osvideopromo/prepara.mjs');
  const cartella = path.join(tempDir(prefisso), 'Video promo à');
  installaModello(cartella, SKILL);
  fs.symlinkSync(path.join(RADICE_REPO, 'node_modules'), path.join(cartella, 'node_modules'), process.platform === 'win32' ? 'junction' : 'dir');
  return cartella;
}
