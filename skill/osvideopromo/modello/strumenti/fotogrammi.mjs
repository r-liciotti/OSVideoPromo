// Fotogrammi di controllo: fogli con più istanti affiancati (e, a richiesta, immagini singole a piena risoluzione).
// Sostituisce `npx remotion still`. Le immagini le produce os-engine (renderFotogrammi).
// Uso: node fotogrammi.mjs <nome> [--scene S01,S03] [--frame 0 120 450 …] [--singoli] [--tag nome]
//   predefinito: con timeline.json (video con voce) 3 istanti per scena (1 s dopo l'inizio della voce, al 60%, fine
//                scena); senza, 6 istanti distribuiti su tutto il video
//   --scene:  solo le scene indicate (serve timeline.json)
//   --frame:  fotogrammi scelti a mano (del video intero)
//   --singoli: anche le immagini singole fNNNNN.png a 1920×1080
// Risultato: video/<nome>/out/qa/<tag>/foglio-01.png … (6 istanti per foglio) e, con --singoli, fNNNNN.png.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { renderFotogrammi } from 'os-engine/render';
import { RADICE, cartellaDaNome, esci, leggiJson, preparaIngresso } from './_comune.mjs';

const args = process.argv.slice(2);
const nome = args[0];
const val = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const filtro = val('--scene')?.split(',');
const relativo = (f) => path.relative(RADICE, f).split(path.sep).join('/');

const dir = cartellaDaNome(nome);
if (!fs.existsSync(dir)) esci(`il video ${nome} non esiste: crealo con nuovo-video.mjs ${nome}`);
const { ingresso, durata, publicDir } = preparaIngresso(dir);
const fileTimeline = path.join(dir, 'timeline.json');
const timeline = fs.existsSync(fileTimeline) ? leggiJson(fileTimeline) : null;

let scelti = [];
const iFrame = args.indexOf('--frame');
if (iFrame >= 0) {
  scelti = args.slice(iFrame + 1).filter((a) => /^\d+$/.test(a)).map((n) => ({ fr: Number(n), et: `f${n}` }));
} else if (timeline?.scene?.length) {
  for (const s of timeline.scene) {
    if (filtro && !filtro.includes(s.id)) continue;
    const fine = s.da + s.durata - 4;
    const a = s.da + Math.min(s.durata - 1, (s.voceDa ?? 0) + 30);
    const b = s.da + Math.round(s.durata * 0.6);
    scelti.push({ fr: a, et: `${s.id} inizio · f${a}` }, { fr: b, et: `${s.id} 60% · f${b}` }, { fr: fine, et: `${s.id} fine · f${fine}` });
  }
} else if (filtro) {
  esci('--scene vuole timeline.json (i tempi delle scene): senza, usa --frame');
} else {
  for (let k = 0; k < 6; k++) {
    const fr = Math.round(((k + 0.5) / 6) * durata);
    scelti.push({ fr, et: `f${fr}` });
  }
}
scelti = scelti.filter((s) => s.fr >= 0 && s.fr < durata);
if (!scelti.length) esci(`nessun fotogramma da controllare (il video ha ${durata} fotogrammi, da 0 a ${durata - 1})`);

const tag = val('--tag') ?? new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
if (!/^[\w.-]+$/.test(tag)) esci(`tag non valido: "${tag}" (lettere, numeri, punti e trattini)`);
const out = path.join(dir, 'out', 'qa', tag);
fs.mkdirSync(out, { recursive: true });

console.log('Preparo la pagina…');
const PER_FOGLIO = 6;
const temporanea = fs.mkdtempSync(path.join(os.tmpdir(), 'osvideopromo-fogli-'));
try {
  for (let i = 0; i < scelti.length; i += PER_FOGLIO) {
    const gruppo = scelti.slice(i, i + PER_FOGLIO);
    const props = { frames: gruppo.map((g) => g.fr), etichette: gruppo.map((g) => g.et) };
    const cartella = path.join(temporanea, String(i / PER_FOGLIO + 1));
    // il foglio è un'immagine sola: Foglio blocca ogni riquadro sul suo istante (Freeze), si scatta il fotogramma 0
    const [png] = await renderFotogrammi({ ingresso, publicDir, composizione: 'Foglio', props, fotogrammi: [0], cartella, schede: 1 });
    const file = path.join(out, `foglio-${String(i / PER_FOGLIO + 1).padStart(2, '0')}.png`);
    fs.copyFileSync(png, file);
    console.log(`foglio ${relativo(file)}: ${gruppo.map((g) => g.et).join(' | ')}`);
  }
  if (args.includes('--singoli')) {
    const fotogrammi = [...new Set(scelti.map((s) => s.fr))];
    const file = await renderFotogrammi({ ingresso, publicDir, composizione: 'Video', fotogrammi, cartella: out, schede: Math.min(4, fotogrammi.length) });
    for (const f of file) console.log(`singolo ${relativo(f)}`);
  }
} catch (e) {
  fs.rmSync(temporanea, { recursive: true, force: true }); // esci termina il processo: il finally non girerebbe
  esci(`fotogrammi non riusciti: ${String(e.message).split('\n')[0]}`);
} finally {
  fs.rmSync(temporanea, { recursive: true, force: true });
}
