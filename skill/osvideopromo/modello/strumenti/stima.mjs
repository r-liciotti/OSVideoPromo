// Controlla i copioni di piano.json e stima la voce HeyGen prima della spesa: parole, minuti di voce e crediti.
// Uso: node stima.mjs <nome> [--json]
// Minuti: parole del copione a 140 al minuto più le pause scritte (<break time="0.6s"/>). Crediti: minuti per la tariffa
// della voce in tariffe.json (circa 3,3 al minuto), arrotondati per eccesso al decimo. Una chiamata HeyGen per scena.
// Esce 1 se il piano ha errori (righe «ERRORE: …»).
// Adattato da strumenti/stima.mjs di videocorsi: solo la voce, niente corsi, lezioni né avatar.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MAX_CARATTERI_HEYGEN, RADICE, cartellaVideo, esci, leggiJson, paroleCopione, secondiVoceStimati } from './_comune.mjs';

const nome = process.argv[2];
const JSON_ = process.argv.includes('--json');
const dir = cartellaVideo(nome);
const piano = leggiJson(path.join(dir, 'piano.json'));
const tariffe = leggiJson(path.join(path.dirname(fileURLToPath(import.meta.url)), 'tariffe.json'));
if (typeof tariffe.crediti?.voce !== 'number') esci('tariffe.json: manca la tariffa della voce (crediti.voce)');

const mmss = (s) => {
  const t = Math.round(s);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};
const virgola = (n) => String(n).replace('.', ',');

// ───────────── controllo dei copioni ─────────────
const errori = [];
const avvisi = [];
const scene = Array.isArray(piano.scene) ? piano.scene : [];
if (!scene.length) errori.push('nessuna scena in piano.json');
if (!piano.voce) avvisi.push('il piano non ha la voce ("voce": false): la stima vale solo se si decide di aggiungerla');
const ids = new Set();
scene.forEach((s, i) => {
  const atteso = `S${String(i + 1).padStart(2, '0')}`;
  if (s.id !== atteso) errori.push(`scena ${i + 1}: id "${s.id ?? ''}", atteso "${atteso}" (numerazione continua)`);
  if (ids.has(s.id)) errori.push(`id ripetuto ${s.id}`);
  ids.add(s.id);
  const id = s.id ?? `scena ${i + 1}`;
  if (!s.testo || !String(s.testo).trim()) return errori.push(`${id}: manca il testo (il copione detto dalla voce)`);
  if (s.testo.length > MAX_CARATTERI_HEYGEN) errori.push(`${id}: ${s.testo.length} caratteri, HeyGen ne accetta al massimo ${MAX_CARATTERI_HEYGEN}: dividi la scena`);
  if (/<break\s+time="\d+ms"/.test(s.testo)) errori.push(`${id}: le pause vanno in secondi (<break time="0.5s"/>), non in millisecondi`);
  if (/\d/.test(s.testo.replace(/<break[^>]*\/>/g, ''))) avvisi.push(`${id}: il copione contiene cifre: scriverle in lettere se la pronuncia è dubbia`);
  if (s.durataMinima !== undefined && !(typeof s.durataMinima === 'number' && s.durataMinima > 0)) errori.push(`${id}: durataMinima deve essere un numero di secondi maggiore di zero`);
});

// ───────────── stima ─────────────
const righe = scene.map((s) => ({ id: s.id, parole: paroleCopione(s.testo ?? '').length, caratteri: (s.testo ?? '').length, secondi: secondiVoceStimati(s.testo ?? '') }));
const parole = righe.reduce((a, r) => a + r.parole, 0);
const secondi = righe.reduce((a, r) => a + r.secondi, 0);
const minuti = Math.round((secondi / 60) * 100) / 100;
// per eccesso al decimo (una stima di costo non deve stare sotto), senza far salire 6,6000000001 a 6,7
const crediti = Math.ceil(Math.round((secondi / 60) * tariffe.crediti.voce * 1000) / 100) / 10;
const risultato = { nome, scene: righe, parole, minuti, crediti, tariffa: tariffe.crediti.voce, chiamate: righe.length, errori, avvisi };

if (JSON_) {
  console.log(JSON.stringify(risultato, null, 2));
} else {
  console.log(`Video: ${nome} (${path.relative(RADICE, dir).split(path.sep).join('/')})`);
  console.log('scena  parole  caratteri  voce');
  for (const r of righe) console.log(`${String(r.id).padEnd(6)} ${String(r.parole).padStart(6)}  ${String(r.caratteri).padStart(9)}  ${mmss(r.secondi).padStart(5)}`);
  console.log(`\nParole: ${parole} · voce stimata: ${mmss(secondi)} (${virgola(minuti)} minuti)`);
  console.log(`Crediti HeyGen stimati: ${virgola(crediti)} crediti (${virgola(tariffe.crediti.voce)} al minuto di voce; stima, non listino)`);
  console.log(`Chiamate di sintesi vocale HeyGen: ${righe.length} (una per scena)`);
  for (const a of avvisi) console.log(`AVVISO: ${a}`);
  for (const e of errori) console.log(`ERRORE: ${e}`);
}
if (errori.length) process.exit(1);
