# La voce HeyGen

La voce narrante è facoltativa: si decide nella fase 0. Se il video non ha la voce, questo file non serve.
Il modello Ink Press non prevede la voce (tempi fissi sul battito).

Tutto passa dal connettore MCP di HeyGen già autorizzato nell'account dell'utente. Nessuna chiave in chat o nei file.
Gli strumenti di OSVideoPromo non chiamano mai HeyGen: lavorano sui file scritti con le risposte del connettore.

## Regole sulla spesa (valgono sempre)

- **Prima di ogni spesa serve un ok esplicito dell'utente.** Si mostrano il saldo (`get_current_user`) e la stima
  dei crediti di `node strumenti/stima.mjs <nome>`. Anche nella creazione autonoma l'ok si chiede, una volta, prima
  della voce: è l'unica pausa.
- **Una chiamata per scena.** Dopo un errore o un tempo scaduto **non si ripete da soli**: si spiega cosa è successo
  e si chiede.
- **Niente provini di voce** né versioni alternative per scegliere.
- **`forceRegenerate` resta `false`.** La cache di HeyGen evita di ripagare un testo identico.
- **Niente indirizzi nei registri.** `audio_url` sta solo in `audio/heygen.json`: non si scrive in chat, nei
  registri o nei report. Gli strumenti non lo stampano mai.

## Costi, da spiegare in parole semplici

La voce (`create_speech_without_player`) costa circa 3,3 crediti al minuto (misura del 30/10/2026, in
`strumenti/tariffe.json`). `node strumenti/stima.mjs <nome>` controlla i copioni del piano e stampa parole, minuti di
voce stimati (140 parole al minuto più le pause scritte), crediti e numero di chiamate (una per scena). È una stima,
non il listino ufficiale: va presentata così. Con `--json` dà gli stessi dati in forma leggibile da uno script.

## Il copione nel piano

In `video/<nome>/piano.json`, dopo l'approvazione dello storyboard:

```json
{
  "voce": { "voiceId": "…", "nome": "…", "language": "it", "speed": 1 },
  "scene": [
    { "id": "S01", "testo": "Il nostro prodotto semplifica il lavoro.", "durataMinima": 3, "scheda": "camera/push-in" }
  ]
}
```

- `id`: S01, S02, … in ordine, senza buchi.
- `testo`: quello che dice la voce, identico a quello che si manda a HeyGen. Numeri e sigle scritti per esteso se la
  pronuncia è dubbia. Le pause si scrivono in secondi: `<break time="0.6s"/>`. Al massimo 5000 caratteri per scena.
- `durataMinima` (secondi, facoltativa): la scena dura almeno tanto; il tempo in più è silenzio.
- `scheda` (facoltativa): la scheda di movimento del catalogo usata dalla scena.

## Scelta della voce

- **Lingua:** quella del video, scelta nella fase 0. Predefinito l'italiano (`"it"`). Si usa sempre
  `piano.voce.language`, sia per scegliere la voce sia per generarla.
- **L'utente vuole ascoltare e scegliere:** `choose_voice` con `language` (e il genere, se indicato) apre un selettore
  con anteprime. Dire all'utente di usare **"Add to chat"**, non "Create speech": il selettore farebbe una sola
  sintesi, mentre qui ne serve una per scena.
- **L'utente delega la scelta:** `list_voices` con `language` e `limit` 10–20. Proporre 3–4 voci con nome, genere e
  `default_engine`. Scartare le voci senza un `default_engine` utilizzabile.
- **Cosa salvare** in `piano.voce`: `voiceId`, `nome`, `language`, `speed` (1 = normale; 0.95 per un tono più posato).

## Generare: una chiamata per scena

Dopo l'ok, per ogni scena, tutte nello stesso messaggio (in parallelo), una chiamata `create_speech_without_player`:

| Parametro | Valore |
|---|---|
| `text` | `scena.testo`, identico al piano (con gli eventuali `<break time="0.6s"/>`) |
| `voiceId` | `piano.voce.voiceId` |
| `language` | `piano.voce.language` |
| `speed` | `piano.voce.speed` |
| `engine` | **omesso**: motore predefinito della voce; si imposta solo se l'utente lo chiede |
| `inputType` | `"text"` (predefinito; i tag break funzionano anche così) |
| `forceRegenerate` | `false` (o omesso) |

La risposta contiene `audio_url`, `duration` (secondi) e, se ci sono, i tempi di **tutte** le parole in
`word_timestamps` (`[{"word": "Il", "start": 0.05, "end": 0.18}, …]`). Scrivere **subito**
`video/<nome>/audio/heygen.json`:

```json
{
  "S01": {
    "audio_url": "…",
    "duration": 2.61,
    "request_id": "…",
    "tempiParole": true,
    "tempi": [["Il", 0.05], ["nostro", 0.2], ["prodotto", 0.5], …]
  }
}
```

- `tempi`: **tutti** gli elementi di `word_timestamps`, nell'ordine della risposta, come coppie `[word, start]`.
  Parola e `start` si copiano così come sono: il montaggio li abbina da solo alle parole del copione. I marcatori come
  `<start>` e `<end>` si possono lasciare: il montaggio li scarta.
- Se la risposta non ha i tempi delle parole: `"tempiParole": false, "tempi": []`. Il montaggio li stima in
  proporzione alla lunghezza delle parole: meno preciso, ma utilizzabile.
- Se una scena fallisce, le altre restano valide: si chiede all'utente se rigenerare solo quella.

## Scaricare e montare

1. Subito, perché gli indirizzi scadono: `node strumenti/scarica-audio.mjs <nome>`. Scarica `audio/S01.mp3`, …,
   avvisa se la durata reale è diversa da quella dichiarata e annota `file`, `durataReale` e `scaricato` (impronta
   dell'indirizzo) in `heygen.json`. Una scena con un indirizzo nuovo (rigenerata) si riscarica da sola; le altre no.
   Lo strumento non chiama mai HeyGen: scarica solo audio già generati.
2. Poi `node strumenti/monta-audio.mjs <nome>`. Comanda la voce:
   - ogni scena dura pausa prima (0,7 s) + voce + pausa dopo (0,4 s), a fotogrammi interi, almeno `durataMinima`;
   - se in `piano.musica.battiti` (secondi) c'è un battito entro 4 fotogrammi dopo la fine della scena, il taglio va
     su quel battito; altrimenti resta dov'è. Il taglio non va mai prima della fine della voce più la pausa dopo;
   - il tempo in più è sempre silenzio: la voce non si stira mai;
   - scrive `audio/voce.wav` (la voce del video), `timeline.json` (tempi delle scene e delle parole; il render prende
     la durata del video da `totale`) e la traccia `public/audio/traccia.wav` con musica ed effetti;
   - la musica si abbassa da sola dove parla la voce. Se il brano finisce prima della voce, la musica sfuma nel suo
     ultimo secondo, la voce prosegue da sola e lo strumento stampa «La musica finisce prima della voce»: proporre un
     brano più lungo.
3. In attesa della voce (o per un video senza voce) `node strumenti/monta-audio.mjs <nome> --prova` monta silenzio
   della durata stimata, per provare scene e tempi. Su un video senza voce, senza `--prova`, lo strumento si ferma.

## Agganciare le animazioni alla voce

Ogni scena gira nella sua `ScenaVoce`; dentro, `useScena()` dà i tempi in fotogrammi **della scena**:

```tsx
import timeline from '../timeline.json';
import { ScenaVoce, useScena } from '../../../src/tempi';

const Apertura = () => {
  const f = useCurrentFrame();
  const { w, wDopo, sec, voceDa, durata } = useScena();
  const entra = interpolate(f, [w('prodotto'), w('prodotto') + sec(0.4)], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  …
};

export const Video = () => (
  <>
    <ScenaVoce timeline={timeline} id="S01"><Apertura /></ScenaVoce>
    <ScenaVoce timeline={timeline} id="S02"><Prova /></ScenaVoce>
  </>
);
```

- `w('parola', n?)`: fotogramma in cui inizia la parola (la n-esima volta che compare, da 0). Errore se non c'è.
- `wDopo('parola', fotogramma)`: la prima volta che la parola inizia da quel fotogramma in poi.
- `sec(secondi)`: secondi in fotogrammi.
- Mai numeri nudi per i tempi legati alla voce: se la voce cambia, basta rilanciare `monta-audio.mjs`.

## Se il copione cambia dopo la generazione

- Rigenerare solo la voce della scena cambiata (una chiamata, con l'ok dell'utente).
- Aggiornare `audio/heygen.json` per quella scena con la risposta nuova (il suo `audio_url` nuovo basta perché
  `scarica-audio.mjs` riscarichi la scena: non serve cancellare a mano il vecchio `audio/Sxx.*`).
- Rilanciare `scarica-audio.mjs`, poi `monta-audio.mjs`.
