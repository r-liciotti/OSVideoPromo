// Scarica l'audio di ogni scena generato da HeyGen (gli indirizzi possono scadere: lanciarlo subito dopo la voce).
// Uso: node scarica-audio.mjs <nome>
// Legge video/<nome>/audio/heygen.json, scritto dalla skill con le risposte di create_speech_without_player:
//   { "S01": { "audio_url": "…", "duration": 12.34, "request_id": "…", "tempiParole": true,
//              "tempi": [["Il", 0.05], ["nostro", 0.2], …] }, … }
// Scrive audio/S01.mp3 … (un file già presente non si riscarica), controlla che la durata reale corrisponda a quella
// dichiarata e annota in heygen.json «file» e «durataReale». Gli indirizzi non si stampano mai.
// Adattato da strumenti/scarica-audio.mjs di videocorsi.
import fs from 'node:fs';
import path from 'node:path';
import { cartellaVideo, durataAudio, esci, leggiJson, scriviJson } from './_comune.mjs';

const nome = process.argv[2];
const dir = cartellaVideo(nome);
if (!fs.existsSync(dir)) esci(`il video ${nome} non esiste: crealo con nuovo-video.mjs ${nome} --voce`);
const piano = leggiJson(path.join(dir, 'piano.json'));
if (!Array.isArray(piano.scene) || !piano.scene.length) esci('nessuna scena in piano.json');
const fileHeygen = path.join(dir, 'audio', 'heygen.json');
const heygen = leggiJson(fileHeygen);

let mancanti = 0;
for (const s of piano.scene) {
  const h = heygen[s.id];
  if (!h?.audio_url) {
    console.log(`MANCA  ${s.id}: nessun audio in heygen.json`);
    mancanti++;
    continue;
  }
  let indirizzo;
  try {
    indirizzo = new URL(h.audio_url);
  } catch {
    esci(`${s.id}: indirizzo dell'audio non valido in heygen.json`);
  }
  const ext = (indirizzo.pathname.match(/\.(mp3|wav|m4a|aac|ogg)$/i)?.[1] ?? 'mp3').toLowerCase();
  const dest = path.join(dir, 'audio', `${s.id}.${ext}`);
  if (!fs.existsSync(dest)) {
    let r;
    try {
      r = await fetch(indirizzo);
    } catch (e) {
      esci(`${s.id}: download non riuscito (${e.cause?.code ?? e.message}). Controlla la connessione; non rigenerare la voce senza chiedere all'utente.`);
    }
    if (!r.ok) esci(`${s.id}: download non riuscito (HTTP ${r.status}). L'indirizzo potrebbe essere scaduto: chiedere all'utente prima di rigenerare.`);
    const provvisorio = `${dest}.parziale`;
    fs.writeFileSync(provvisorio, Buffer.from(await r.arrayBuffer()));
    fs.renameSync(provvisorio, dest);
  }
  let reale;
  try {
    reale = durataAudio(dest);
  } catch (e) {
    esci(`${s.id}: ${e.message}`);
  }
  const scarto = Math.abs(reale - (h.duration ?? reale));
  console.log(`${scarto > 0.3 ? 'AVVISO' : 'OK    '} ${s.id}: ${reale.toFixed(2)} s${scarto > 0.3 ? ` (HeyGen dichiarava ${h.duration} s)` : ''}`);
  h.file = path.basename(dest);
  h.durataReale = reale;
}
scriviJson(fileHeygen, heygen);
if (mancanti) esci(`${mancanti} scene senza audio in heygen.json`);
console.log(`Audio scaricato. Prossimo passo: node strumenti/monta-audio.mjs ${nome}`);
