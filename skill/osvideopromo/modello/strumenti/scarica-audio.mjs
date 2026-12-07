// Scarica l'audio di ogni scena generato da HeyGen (gli indirizzi possono scadere: lanciarlo subito dopo la voce).
// Uso: node scarica-audio.mjs <nome>
// Legge video/<nome>/audio/heygen.json, scritto dalla skill con le risposte di create_speech_without_player:
//   { "S01": { "audio_url": "…", "duration": 12.34, "request_id": "…", "tempiParole": true,
//              "tempi": [["Il", 0.05], ["nostro", 0.2], …] }, … }
// Scrive audio/S01.mp3 …, controlla che la durata reale corrisponda a quella dichiarata e annota in heygen.json «file»,
// «durataReale» e «scaricato» (impronta SHA-256 dell'indirizzo da cui viene il file). Un file già presente non si
// riscarica solo se «scaricato» è l'impronta dell'audio_url attuale: una scena rigenerata (risposta nuova, indirizzo
// nuovo) si riscarica sempre. Lo strumento non chiama mai HeyGen: scarica soltanto audio già generati.
// Gli indirizzi non si stampano mai. Ogni download ha un tempo massimo (scaricaConTempo, 120 s).
// Adattato da strumenti/scarica-audio.mjs di videocorsi.
import fs from 'node:fs';
import path from 'node:path';
import { cartellaVideo, durataAudio, esci, improntaIndirizzo, leggiJson, scaricaConTempo, scriviJson } from './_comune.mjs';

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
  const impronta = improntaIndirizzo(h.audio_url);
  if (!fs.existsSync(dest) || h.scaricato !== impronta) {
    let r;
    try {
      r = await scaricaConTempo(indirizzo);
    } catch (e) {
      esci(`${s.id}: download non riuscito (${e.message}). Controlla la connessione; non rigenerare la voce senza chiedere all'utente.`);
    }
    if (!r.ok) esci(`${s.id}: download non riuscito (HTTP ${r.status}). L'indirizzo potrebbe essere scaduto: chiedere all'utente prima di rigenerare.`);
    const provvisorio = `${dest}.parziale`;
    try {
      fs.writeFileSync(provvisorio, Buffer.from(await r.arrayBuffer()));
    } catch (e) {
      fs.rmSync(provvisorio, { force: true });
      esci(`${s.id}: download interrotto (${e.name === 'TimeoutError' ? 'nessuna risposta in tempo' : e.message}). Riprova; non rigenerare la voce senza chiedere all'utente.`);
    }
    fs.renameSync(provvisorio, dest);
    h.scaricato = impronta;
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
