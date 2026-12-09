# pipeline: le otto fasi della produzione

Otto fasi: le questioni di direzione non arrivano mai alla fase costosa delle scene, una per una. I dettagli vengono
dalle revisioni di diversi promo consegnati (il promo del modello è in `inkpress/`, vedi `references/inkpress.md`).

## Indice

- Fase 0: comprensione del prodotto e vincoli di esecuzione
- Fase 1: direzione visiva e styleframe
- Fase 2: abbinamento funzioni-inquadrature
- Fase 3: storyboard e via libera alla produzione
- Fase 3V: la voce (solo con la voce)
- Fase 4: cattura finale dei materiali
- Fase 5: le scene, una per una
- Fase 6: il suono
- Fase 7: revisione indipendente e consegna

Questo file è la produzione completa della **creazione autonoma**: le decisioni delle fasi 0-3 le prende Claude dal
contenuto del progetto e le annota, senza fermarsi a chiedere conferma a ogni fase, poi va avanti con le fasi 4-7.
Uso, pubblico, funzioni, formato, audio, voce e dati già indicati dall'utente sono vincoli fissi.

Il modello Ink Press non passa da qui: segue `references/inkpress.md`. Quando quella guida rimanda alla fase 4,
prende solo il metodo di cattura.

**La creazione insieme entra in questo file dalla fase 4, non da capo.** Con `references/creazione-insieme.md` le
fasi 0-3 sono già fatte e confermate: si riprende dalla cattura finale (o dalla fase 3V, con la voce), senza rifare
domande e senza riprogettare.

Due principi di esecuzione (dalle revisioni sul campo):

1. **Specifica finale e storyboard insieme sono il via libera alla produzione.** Lo storyboard sta nella specifica
   (`video/<nome>/spec.md`, tabella `| # | tempo | inquadratura | movimento chiave |`); il via libera non riapre
   questioni di prodotto o creative già decise, completa solo ciò che manca per realizzare.
2. **I controlli accompagnano tutto il lavoro, non sono l'ultima fase.** Ogni inquadratura si chiude con i
   fotogrammi di controllo guardati a occhio (`node strumenti/fotogrammi.mjs`, archiviati per versione in
   `video/<nome>/out/qa/<tag>/`), e dopo ogni giro di modifiche si rende di nuovo tutto il video. La fase 7 porta
   solo questo lavoro continuo a un rapporto formale secondo `aesthetic-rules.md`.

Sull'ordine c'è un margine: lo styleframe può usare HTML e poche schermate di prova sicure; ciò che conta è che
**prima delle scene la cattura finale segua lo storyboard deciso**. Se materiali sbagliati vengono fuori solo durante
le scene, si butta via l'intera scena.

La specifica di progetto si tiene in `video/<nome>/spec.md`: brief, tabella richieste-decisioni, valori visivi e di
movimento, scelte e compromessi, abbinamento, storyboard, timeline. È anche la base della revisione finale.

---

## Fase 0: comprensione del prodotto e vincoli di esecuzione

Prima di scrivere codice del video o di catturare i materiali finali, si guarda in sola lettura il progetto: a cosa
serve, funzioni principali, stati delle pagine, valori visivi, come si avvia, rischi sui dati. Dai fatti del progetto
e da ciò che ha detto l'utente nascono il brief del prodotto e la tabella richieste-decisioni: uso, pubblico, punti
di forza, funzioni da mostrare, durata, formato, lingua, audio, dati, e cosa cambiano per questo video.

Le decisioni della fase 0 di OSVideoPromo (vedi `SKILL.md`):

- **voce sì o no** (mai con Ink Press) e **lingua** (predefinito l'italiano). Con la voce, saldo HeyGen con
  `get_current_user`;
- **il video**: `node strumenti/nuovo-video.mjs <nome>` (con `--voce` se c'è la voce);
- **modo della cattura**: cartella del progetto → locale; indirizzo → online, con il login fatto dall'utente.
  Nel modo online il login si fa già qui, perché senza non si vedono le pagine, e in quest'ordine
  ([cattura.md](cattura.md), §3): ① `nuovo-video.mjs <nome>` (punto prima); ② `video/<nome>/cattura.json` con
  `"modo": "online"`, `BASE` e `login` (`url` e `pronto`); ③ `node strumenti/cattura.mjs <nome> --login`, e il
  login lo fa l'utente nella finestra di Chrome (Claude non vede, non scrive e non chiede password); ④ solo dopo le
  schermate, `node strumenti/cattura.mjs <nome>`. La sessione resta per le fasi successive; se scade, «Accesso
  scaduto» e si rifà il ③. Se il servizio rifiuta il login dalla finestra di Chrome (Shopify, Google: rifiutano i
  browser automatici) → modo **browser dell'utente** (solo Mac, [cattura.md](cattura.md) §6): Chrome vero
  dell'utente guidato con Claude in Chrome, finestra sullo schermo Retina, `node strumenti/finestra.mjs`, pulizia
  degli elementi dell'estensione con un ritaglio uguale per tutte, dati tagliati fuori, niente salvataggi nell'app,
  coordinate misurate sulle PNG. Su Windows: schermate fatte dall'utente.

Nella creazione autonoma Claude decide i punti non indicati e li scrive nella specifica, senza chiedere conferma
(la voce sì o no però si chiede, se l'utente non l'ha detto: costa crediti). Se l'utente ha scelto la musica, prima
si analizza il ritmo come in `node_modules/os-engine/catalogo/references/music-beat-sync.md`, con
`node strumenti/ritmo.mjs <nome> <brano>`; altrimenti la musica la sceglie Claude nella fase 6, secondo prodotto e
uso. Dati dimostrativi pubblici si usano dopo averne verificato la natura pubblica; dati di clienti, personali,
interni, chiavi, in tempo reale o comunque sensibili si inventano, si mascherano o si fissano prima.

**Risultato**: brief del prodotto; tabella richieste-decisioni; vincoli chiari su dati, audio, voce e cattura.

---

## Fase 1: direzione visiva e styleframe

**Obiettivo**: con il materiale più economico possibile, fissare colori, caratteri, luce e carattere della camera di
tutto il video, così che ogni discussione sulla direzione avvenga prima della prima riga di codice delle scene.

**Come**:

1. Dal progetto si ricavano al massimo 3 direzioni scritte. Ognuna con un gruppo di **valori di carattere del
   movimento** (vedi la tabella «dal marchio ai parametri» sotto). Ink Press non è un'opzione fissa.
2. Claude sceglie la direzione più adatta per aspetto del prodotto, uso e pubblico, e scrive scelta e compromessi
   nella specifica, senza aspettare l'utente.
3. Per la direzione scelta **non si rende video e non si scrive codice delle scene**: si scrive una pagina
   HTML/CSS di styleframe con 2-3 immagini fisse 1920×1080, in `video/<nome>/styleframe/`.
4. Si fotografano con Chrome (lo stesso del motore) per controllare caratteri, colori, materiali, composizione, luce
   e densità. Uno script come questo, salvato in `video/<nome>/styleframe/scatta.mjs` e lanciato dalla cartella di
   lavoro con `node video/<nome>/styleframe/scatta.mjs`:

   ```js
   import fs from 'node:fs';
   import path from 'node:path';
   import { fileURLToPath, pathToFileURL } from 'node:url';
   import puppeteer from 'puppeteer-core';
   import { percorsoChrome } from 'os-engine/chrome';

   const qui = path.dirname(fileURLToPath(import.meta.url));
   const browser = await puppeteer.launch({ executablePath: percorsoChrome(), headless: 'shell' });
   const page = await browser.newPage();
   await page.setViewport({ width: 1920, height: 1080 });
   for (const f of fs.readdirSync(qui).filter((n) => n.endsWith('.html'))) {
     await page.goto(pathToFileURL(path.join(qui, f)).href);
     await page.evaluate(() => document.fonts.ready);
     await page.screenshot({ path: path.join(qui, f.replace(/\.html$/, '.png')) });
   }
   await browser.close();
   ```

   Andature e velocità della camera non si giudicano da immagini ferme: si giudicano dai valori di movimento, dalle
   anteprime della galleria o da brevi prove di movimento. Con un marchio dalle regole rigide o un video di
   riferimento preciso, lo styleframe si può saltare scrivendo il motivo.
5. Se l'utente dà un video di riferimento: si estraggono circa 100 fotogrammi e si montano in fogli di miniature
   (4×5), con l'FFmpeg di os-engine da uno script Node (`import { ffmpeg } from 'os-engine/ffmpeg'`: è una **funzione**,
   non il percorso del programma; `ffmpeg(['-i', 'rif.mp4', '-vf', 'select=…,tile=4x5', 'foglio-%02d.png'])` aggiunge
   da sé `-hide_banner -v error -y`, restituisce lo stdout e lancia un errore se FFmpeg fallisce; con i filtri
   `select=eq(n,…)` e `tile=4x5`); si scompone ogni animazione, transizione ed effetto in una tabella «tecnica |
   come la fa il riferimento | cosa si prende» nella specifica. **Si adatta con criterio, non si copia per forza.**
   Lo stesso per le immagini di riferimento: descrivono la sensazione di «un tipo di inquadratura», non l'ordine di
   stile di tutto il video.

**Dal marchio ai parametri di movimento.** Andature e durate non si scelgono a sensazione: si mette il marchio su due
assi e si parte dal modello più vicino.

- **Asse dell'energia**: bassa (posato, di alta gamma, istituzionale) ↔ alta (sport, startup, intrattenimento):
  decide durate, rimbalzo oltre l'arrivo, schiacciamento.
- **Asse del tono**: serio (finanza, sanità, aziende) ↔ giocoso (consumo, social, bambini): decide quanto sono
  curvi i percorsi e quante azioni secondarie ci sono. L'aspetto del prodotto è una prova (forme spigolose → tono
  tecnico, angoli tondi e colori vivi → morbido e vivace); le parole che l'utente usa per il marchio vincono su
  quello che si deduce dall'aspetto.

| Modello (settore) | Durata principale a 30 fps | Andatura d'entrata | Oltre l'arrivo | Schiacciamento |
|---|---|---|---|---|
| Affidabile (fintech, aziende, B2B) | ~21f | bezier(0,0,0.2,1) | 1.0, non rimbalza | 0 |
| Raffinato di alta gamma (lusso, moda) | ~48f | bezier(0.4,0,0.6,1) | ≤1.02 | 0 |
| Energico e audace (sport, giochi, startup) | ~18f | bezier(0.16,1,0.3,1) | 1.12 | 0.25 |
| Vivace e allegro (consumo, social) | ~27f | bezier(0.34,1.56,0.64,1) | 1.08 | 0.18 |
| Calmo e premuroso (salute, formazione) | ~42f | ease-in-out simmetrica | 1.0 | ≤0.04 |
| Cordiale e vicino (piccole imprese, comunità) | ~26f | bezier(0.25,0.46,0.45,0.94) | 1.04 | 0.08 |

Uso: si sceglie il modello → si regola sui due assi → i valori vanno nella specifica. Due controlli: ① tre parole
che descrivono il movimento del video corrispondono alle parole del marchio? ② lo stesso gruppo di valori governa
entrate, transizioni e pause: un marchio, una voce di movimento; due gruppi mescolati sembrano un collage. Se i valori
del modello contrastano con un caso già deciso nelle regole, vince il caso: dove l'atterraggio deve rimbalzare, y1
deve essere > 1; «affidabile non rimbalza» vale per dissolvenze e spinte senza metafora di atterraggio.

**Risultato**: lo styleframe della direzione scelta; valori di colore, caratteri e luce + valori di carattere del
movimento; (con un video di riferimento) la tabella di scomposizione.

**Errori comuni**:

- Proporre lo stile con un video reso: costa troppo, e cambiare direzione pesa di più. Le immagini fisse bastano.
- Applicare a tutto il video, con un solo taglio, una mossa di stile presa dal riferimento: la camera stilizzata si
  decide inquadratura per inquadratura (liste e pile fitte di informazioni si leggono meglio di fronte).

---

## Fase 2: abbinamento funzioni-inquadrature

**Obiettivo**: per ogni funzione da mostrare scegliere la grammatica di movimento adatta, senza scrivere ancora lo
storyboard completo.

**Come**:

1. **Prima l'elenco delle funzioni del prodotto, poi un'inquadratura per ciascuna.** Una funzione chiave senza
   inquadratura vuol dire lavoro da rifare; una tecnica (volo, pila, pagina che gira) è protagonista una volta sola
   in tutto il video, e la ripetizione è un segnale di lavoro da rifare.
2. Si scorrono le testate di tutte le schede in `node_modules/os-engine/catalogo/references/shots/` (`in breve`,
   `quando usarla`, `durata`, `energia`): secondo uso, energia, durata consigliata, limiti e stati di pagina
   richiesti, per ogni funzione si sceglie una scheda principale e una di riserva. Claude decide e annota il perché.
3. Si leggono per intero le schede scelte e, dalla loro «Implementazione di riferimento», il codice esatto della
   demo (`node_modules/os-engine/catalogo/demos/…`). **Prima di confermare una scheda si confrontano le sue «Insidie
   note» con i materiali che ci sono**: una scheda che chiede, per esempio, tre ritagli della stessa immagine non si
   sceglie per quattro schermate diverse (prova di Suggestio: `beat-cut-moves` scelta contro la sua insidia). Se il
   codice della demo usa `filter`, `blur()` o filtri SVG dentro contenuti 3D, va adattato (regola vincolante 6):
   succede già nel catalogo, per esempio in `spotlight-hero-card` (bagliori e colonna di luce). Se nessuna scheda va bene si può scrivere da zero, ma nella
   specifica si dicono l'estensione del nuovo lavoro e il rischio di verifica.

4. **Ogni promessa si dimostra.** La tabella funzioni-inquadrature ha una colonna «come lo dimostra il video»:
   per ogni funzione e ogni slogan, la schermata o il passaggio reale che lo fa vedere, verificato sull'app vera
   (codice o cattura). Se non c'è, la frase cambia; non si inventano funzioni né schermate. Con le schermate
   dell'utente si controlla che ognuna mostri davvero ciò che dice il suo nome.

5. **Promo «di marketing» (poche schermate).** Quando l'utente chiede una promo che venda più che mostrare l'app
   (prova 3, Suggestio), la tabella non parte dall'elenco delle funzioni ma da un racconto in cinque tempi, una o due
   inquadrature ciascuno: **problema** del cliente finale (una domanda o una situazione, mai un dato) → **risposta**
   (il nome del prodotto e cosa fa, in una frase) → **come funziona** (uno o due passaggi veri) → **beneficio**
   (una funzione vista nelle schermate, detta come vantaggio) → **marchio**. Regole:
   - le schermate vere restano per il «come funziona» (2 inquadrature su 7 bastano); il resto sono schede
     tipografiche o di interfaccia disegnata: la maggior parte delle 124 schede non chiede schermate (soprattutto
     le cartelle `typography`, `ui-entrance`, `interaction`, `effects`, `transition`, `outro` di `shots/`);
   - **la regola vincolante 1 vale uguale**: niente numeri, percentuali o risultati di vendita inventati. Il
     problema è una domanda («Quale scelgo?»), il beneficio è una funzione vera («9 template»), i nomi e le frasi
     dell'interfaccia disegnata si leggono dalle schermate pulite (`controlla-testo.mjs --immagine`). Ogni contesto
     detto a parole si vede: «nel tuo negozio» senza un negozio a schermo è una promessa non dimostrata (rilievo
     della revisione della prova 3);
   - l'interfaccia disegnata (domanda e risposte del prodotto rifatte in grafica) è un compromesso: si scrive nella
     tabella richieste→decisioni di `spec.md`, con i testi veri e la schermata da cui vengono;
   - una sola tecnica «parola che cambia» per video (rullo verticale, pillola che scorre, colonna di parole): sono
     tutte la stessa idea, due nello stesso video sono una ripetizione;
   - con la sola musica il ritmo tiene il racconto: un grande colpo sulla risposta, uno a metà, uno sul marchio.

**Risultato**: tabella funzioni-inquadrature (con «come lo dimostra il video»); nomi delle schede, varianti, codice
delle demo e anteprime di riferimento (`galleria/api/library.json`, vedi `references/creazione-insieme.md` §5).

---

## Fase 3: storyboard e via libera alla produzione

**Obiettivo**: mettere le funzioni e le inquadrature decise in una sequenza completa con una curva di energia, e
tradurla in un piano a fotogrammi. Nella creazione autonoma il via libera lo dà Claude, senza aspettare.

**Come**:

1. Prima si guarda in `node_modules/os-engine/catalogo/references/sequences/` se c'è uno schema adatto: se sì, si
   segue il suo procedimento per assegnare parti e fotogrammi, poi si mettono le inquadrature in fila: apertura a
   bassa energia → parti di funzioni alternate a respiri → chiusura ad alta energia.
2. **Con una musica scelta**: prima la tabella della struttura del brano (inizio della piena energia, battiti dei
   momenti di pausa, vedi `music-beat-sync.md` §2); tutti i confini delle inquadrature si agganciano ai battiti,
   i colpi più forti vanno ai 2-3 grandi colpi del video; le pause del brano sono i respiri naturali del marchio.
3. Si scrive lo storyboard completo: ordine, durata, informazione sulla funzione, stato preciso della pagina, scheda
   e variante, azione principale, provenienza dei materiali, didascalie, transizione ed effetti. Ogni inquadratura
   racconta un solo movimento principale.
   **Con la voce**: le inquadrature si raggruppano in scene S01, S02, … (una o due frasi ciascuna), e per ogni scena
   si scrive il copione (il testo detto). Ciò che si vede compare quando viene detto; ciò che viene detto ha qualcosa
   da guardare.
4. **Il finale**: un riser che porta al colpo forte; sul fotogramma del colpo il titolo o il marchio è già intero e
   leggibile (le schede di testo che lo fanno entrare 10 fotogrammi dopo si adattano); dopo, nessun cartello fermo
   oltre circa 2 s: richiamo delle funzioni mostrate o una spinta lenta.
5. Nella timeline **si riservano i fotogrammi delle pause**: marchio fermo ≥ 1 s (30f), 0,5 s di fermo alla fine dei
   movimenti di gruppo, azione d'apertura ≥ 3 s. Le correzioni di ritmo vanno in un verso solo: troppo veloce si
   rifà sempre, rallentare non è mai stato bocciato.
6. Claude controlla che lo storyboard sia coerente con brief, decisioni, direzione visiva e abbinamento, si dà il
   via libera e lo traduce in una timeline a fotogrammi nel piano di lavoro:
   `| inquadratura | da | durata | contenuto |` (con i tagli sul battito da/a si scrivono tutti con `beatF(n)`),
   con per ogni inquadratura il file sorgente e i fotogrammi di controllo.

Come si scrive la timeline nel codice:

- **senza voce**: una sola tabella delle inquadrature (per esempio `SHOTS` in `video/<nome>/src/Video.tsx`), unica
  fonte dei tempi; con la musica i suoi `from` sono `beatF(n)`, con i battiti di `video/<nome>/audio/ritmo.json`
  (`bpm`, `fase` in secondi, `battiti` in secondi): `beatF = (n) => Math.round((fase + n * 60 / bpm) * 30)`; gli
  accenti rari si agganciano ai colpi veri di `colpi`. **Se `ritmo.json` ha `battitiCassa`** (c'è quando librosa
  trova i kick), i tagli si fanno su quelli: `beatF = (n) => Math.round(battitiCassa[n] * 30)`. La griglia è
  regolare, la cassa no: in cat-walk i colpi forti di inizio frase (ogni 8 battiti) cadono ~3 fotogrammi dopo la
  griglia, gli altri sopra; spostare `musica.inizio` sposta insieme griglia e cassa e non serve (prova 3).
  `ritmo.mjs` avvisa quando qualche battito si sposta di 2 fotogrammi o più. La conversione in fotogrammi si fa solo qui, alla fine. La
  prima inquadratura parte sempre da 0 (con `fase` > 0, `beatF(0)` non vale 0: il primo battito cade qualche
  fotogramma dopo l'inizio). La somma delle durate va in `piano.json` come `durataFrame`;
- **con la voce**: i tempi li decide la voce (fase 3V): ogni scena è una `ScenaVoce` e i movimenti si agganciano alle
  parole con `w('parola')` (`references/voce.md`).

**Risultato**: specifica (valori di stile + scomposizione del riferimento + storyboard); timeline a fotogrammi;
con la voce, il copione di ogni scena in `piano.json` «scene».

**Errori comuni**:

- Mettere in fila le inquadrature a sensazione, senza l'elenco delle funzioni: funzioni chiave mancanti e tecniche
  ripetute, entrambe da rifare.
- Apertura troppo carica: meglio poche informazioni e a fuoco, un protagonista, un arco d'azione completo.
- Durate senza pause: se i movimenti riempiono ogni fotogramma, aggiungere pause dopo vuol dire spostare tutto.

---

## Fase 3V: la voce (solo con la voce)

La voce si genera **dopo il via libera allo storyboard e prima delle scene**, perché le sue durate fissano i tempi.
Tutto il dettaglio è in `references/voce.md`; in breve:

1. Copione nel piano: `piano.json` «scene» (`id`, `testo`, eventualmente `durataMinima` e `scheda`) e la voce
   scelta in «voce» (`voiceId`, `nome`, `language`, `speed`). Nella creazione autonoma la voce la sceglie Claude con
   `list_voices` nella lingua decisa nella fase 0.
2. `node strumenti/stima.mjs <nome>`: controlla i copioni e stima minuti e crediti.
3. **Ok alla spesa**: nello stesso messaggio il copione di ogni scena (S01, S02, … con il loro testo), il saldo
   (`get_current_user`) e la stima, la voce scelta, il numero di chiamate (una per scena). È l'unica
   pausa anche nella creazione autonoma: senza un sì esplicito non si chiama HeyGen. Mentre si aspetta si può fare la
   fase 4 (la cattura non dipende dalla voce) e provare i tempi con `node strumenti/monta-audio.mjs <nome> --prova`.
4. Dopo l'ok: una `create_speech_without_player` per scena, in parallelo; subito `audio/heygen.json`, poi
   `node strumenti/scarica-audio.mjs <nome>` e `node strumenti/monta-audio.mjs <nome>` (scrive `timeline.json`, che
   da qui decide i tempi e la durata del video).

---

## Fase 4: cattura finale dei materiali

**Prima**: specifica finale e storyboard hanno il via libera. Nella creazione insieme il via libera è la conferma
dell'utente; in quella autonoma è il controllo di coerenza di Claude, annotato. Le poche schermate prese prima per lo
styleframe servono solo a verificare la direzione e non sostituiscono i materiali finali.

**Obiettivo**: avere, esattamente secondo lo storyboard finale, tutti i materiali delle pagine vere che servono:
pagine intere, ritagli degli elementi e coordinate, la base della camera 2.5D e delle animazioni nello spazio della
pagina.

**Come** (tutto il dettaglio in `references/cattura.md`):

1. Modo locale: si avvia l'app del progetto con il suo comando (le app desktop: strumento di cattura delle finestre,
   stessi tre prodotti). Modo online: la sessione del login fatto dall'utente. Modo browser dell'utente: uno
   scatto per stato con `node strumenti/finestra.mjs`, poi pulizia e mascheramento (`references/cattura.md`, §6);
   qui il punto 2 non vale e le coordinate si misurano sulle PNG pulite.
2. Si scrive `video/<nome>/cattura.json` (indirizzo, pagine, selettori, sostituzioni dei dati) e si lancia
   `node strumenti/cattura.mjs <nome>`, che produce i tre pezzi:
   - **schermata intera a 2x**: finestra 1920×1080, `deviceScaleFactor: 2`; prima dello scatto si aspettano i
     caratteri (`document.fonts.ready`) + 600 ms (`SETTLE_MS`); per le pagine che si aggiornano in tempo reale altri
     1,5-2 s (`waitMs`);
   - **ritagli degli elementi**: un PNG per selettore; gli elementi sospesi su fondo trasparente; per le
     inquadrature in cui le schede volano in un pannello vuoto, anche il pannello vuoto (`hideForEmptyPlate`);
   - **`live-layout.json`**: il riquadro `{x,y,w,h}` di ogni elemento nelle coordinate della pagina intera e la
     `pageH` di ogni pagina, per le posizioni d'arrivo dei voli, le maschere e le zone d'entrata.
3. Si può ricatturare una pagina o un elemento alla volta. Le fonti di dati in tempo reale prima si fissano,
   inventano o mascherano come deciso nella fase 0, poi si cattura. Si legge sempre il rapporto
   `video/<nome>/out/qa/cattura.md` (dati personali rimasti).

**Risultato**: in `video/<nome>/public/textures/live/` pagine intere, ritagli e pannelli vuoti;
`video/<nome>/src/live-layout.json`; `cattura.json`, che si può rilanciare.

**Errori comuni**:

- Catturare tutto prima del via libera allo storyboard: stati e materiali non sono ancora decisi, si cattura due
  volte.
- Ricostruire a mano in HTML una pagina che esiste: le pagine si copiano con schermate vere; l'interfaccia a mano
  solo dove non si copia.
- Non fissare i dati che cambiano, o catturare solo la pagina intera senza coordinate.

---

## Fase 5: le scene, una per una

**Prima**: il video esiste (`node strumenti/nuovo-video.mjs <nome>`, 30 fps, 1920×1080, una sola composizione
`Video`); il componente è `video/<nome>/src/Video.tsx` (`export const Video`); la durata viene da `timeline.json`
(con la voce) o da `durataFrame` in `piano.json`. I componenti comuni si importano da `src/lib/` della cartella di
lavoro (`../../../src/lib/PageCam`) o si copiano in `video/<nome>/src/` per cambiarli. Con il modello si parte da
`inkpress/`.

**Obiettivo**: realizzare le inquadrature una per una secondo la timeline, e dimostrare la qualità di ognuna appena
finita: i controlli cominciano qui, non alla fine.

**Come**:

1. **Per ogni inquadratura: prima si risolve, poi si legge tre volte** (regola fissa, non si salta): si controllano
   nome della scheda e variante in `galleria/api/library.json` → si legge tutta la scheda → dalla sua
   «Implementazione di riferimento» si trova e si legge per intero il TSX esatto della demo → si prende il
   componente di `src/lib/` che serve. Si annota anche l'anteprima della galleria di quella variante, per il
   confronto e per la revisione. Una variante che la scheda dice «solo di riferimento, da realizzare a mano» non si
   consiglia: solo se l'utente la chiede, segnando il rischio; una variante senza anteprima non si dice «copiata
   dall'anteprima». Il codice delle demo è la verità dei parametri tarati (curve, proporzioni dei tempi, momento in
   cui si toglie la maschera, modi di evitare le insidie note): si può adattare al prodotto, ma i parametri delle
   «Insidie note» o decisivi non si abbassano, la qualità solo sale. Riscrivere dal nome e da come lo si è capito
   vuol dire buttare via la taratura: la resa è di un gradino peggiore. **Durata della scena**: dentro la `Sequence`
   di `Video.tsx`, `useVideoConfig().durationInFrames` è la durata del **video intero**, non della scena (in os-engine
   la `Sequence` sposta solo il tempo). Le demo che ricavano i tempi da lì (uscite, «ultimi N fotogrammi») vanno
   adattate fissando la durata nella scena (`const DURATA = 114`), la stessa della tabella delle inquadrature.
2. **`PageCam` è la base di ogni inquadratura di una pagina vera**: texture della pagina intera + camera 2.5D a
   fotogrammi chiave + elementi sopra nello spazio della pagina; i figli si posizionano in px CSS della pagina, nello
   stesso sistema di `live-layout.json`. Per le schermate che non escono da `cattura.mjs` (modo «browser
   dell'utente», ritagliate) si passa `pageW` = larghezza della PNG / 2, e `bg` con il colore di fondo del prodotto
   (da `stile.ts`) al posto della carta chiara predefinita. `blur` e `saturate` di `PageCam` valgono solo senza 3D.
3. **Fotogrammi di controllo (l'azione più frequente)**: per ogni inquadratura il piano fissa 2 fotogrammi di
   controllo; finita l'inquadratura, `node strumenti/fotogrammi.mjs <nome> --frame <N> <M> --singoli --tag <versione>`
   (con la voce, anche il foglio della scena: `node strumenti/fotogrammi.mjs <nome> --scene S03`), e si guarda a occhio composizione, sbavature, nitidezza del testo prima di
   dirla finita. I fotogrammi restano archiviati per versione in `out/qa/<tag>/`: se l'utente risponde con un
   fotogramma, si ritrova subito.
4. **Dopo ogni giro di modifiche si rende tutto**: `node strumenti/render.mjs <nome>` (sul Mac a 4 Mbit/s: il
   predefinito di os-engine, 1 Mbit/s, è per slide e avatar e impasta le parti in movimento; `--mbit N` solo se
   l'utente vuole un file più leggero o più pesante. O `--bozza` per i giri
   intermedi; con la voce il render a pezzi rifà solo le scene cambiate, senza voce ogni modifica alle scene rifà
   tutti i pezzi, che hanno la stessa impronta), poi i fotogrammi chiave. In pratica:
   «si cambia un'inquadratura, si controllano i suoi fotogrammi, poi si rende tutto»: costa poco ed evita sorprese
   nei raccordi.
5. Piccoli controlli al pixel: ritaglio ingrandito per la nitidezza del testo, differenza fra due fotogrammi,
   misura dei riquadri degli elementi per la composizione (script Node con l'FFmpeg di os-engine o con i PNG di
   `--singoli`).
6. **Render deterministico**: niente `Date.now()`, `Math.random()` né `new Date()` senza argomenti. Ogni
   pseudo-casualità con un seme fisso (mulberry32 o hash, seme dall'indice; `src/lib/helpers/rand.ts`).
7. Si controlla durante il lavoro con `node_modules/os-engine/catalogo/references/aesthetic-rules.md` (non si
   aspetta la fase 7): dove l'atterraggio deve rimbalzare y1 > 1, le luci si tagliano dentro gli angoli arrotondati,
   se il testo in 3D è sfocato si guarda prima il percorso di rasterizzazione (`zoom` CSS sul layout, non scala di
   transform) e non la profondità di campo. Si usa solo l'API di Remotion disponibile in os-engine (elenco in
   `SKILL.md`).
8. Un commento dell'utente ambiguo («il primo titolo») si chiarisce prima di toccare qualcosa. Un cambiamento alla
   volta, e se era sbagliato si torna alla versione di prima invece di aggiustare sopra l'errore. Come si conserva
   la versione precedente: prima di ogni modifica si copia `video/<nome>/src/` e `video/<nome>/piano.json` in
   `video/<nome>/out/versioni/<tag>/` (lo stesso tag dei fotogrammi di controllo, così immagini e codice di una
   versione stanno insieme); per tornare indietro si ricopiano al loro posto. Se git c'è, in alternativa
   `video/<nome>/` può essere un repository con un commit per modifica e `git revert` per tornare indietro.
9. **Caratteri del prodotto.** os-engine include nella pagina di render i file `.woff2` e `.woff` importati dalle
   scene (niente rete durante il render). Si copiano i file del carattere in `video/<nome>/src/fonts/`, si
   caricano con `FontFace` (o una regola `@font-face`) e si tiene fermo il render con `delayRender` finché
   `document.fonts.ready` non è risolto, poi `continueRender`:

   ```tsx
   // video/<nome>/src/caratteri.ts
   import inter from './fonts/Inter-Variable.woff2';
   import { continueRender, delayRender } from 'remotion';

   const attesa = delayRender('caratteri del prodotto');
   const carattere = new FontFace('Inter', `url(${inter}) format('woff2')`, { weight: '100 900' });
   carattere.load().then((f) => { document.fonts.add(f); return document.fonts.ready; }).then(() => continueRender(attesa));
   export const FONT = "'Inter', 'Helvetica Neue', Arial, sans-serif";
   ```

   Le scene importano `FONT` da `./caratteri` e lo usano in `fontFamily`. Per TypeScript basta un file
   `video/<nome>/src/woff.d.ts` con `declare module '*.woff2' { const url: string; export default url; }`. Si usano
   solo caratteri con licenza adatta (OFL e simili, o forniti dal marchio): nel modo locale i file stanno spesso nel
   progetto, nel modo online si vede il nome negli stili calcolati e si cerca il file con la sua licenza. Se non si
   può usare, si sceglie un carattere di sistema simile come ripiego (sempre con un elenco di riserva in
   `fontFamily`) e lo si scrive nella specifica. SF Pro e Iowan delle demo non si ridistribuiscono e su Windows
   mancano: vanno sempre sostituiti. Nei fotogrammi di controllo si guarda che il carattere sia quello giusto.

10. **Didascalie**: altezza delle maiuscole ≥ 56 px per le righe principali, ≥ 32 px per quelle di supporto,
    dentro l'area sicura dei titoli (x 192-1728, y 108-972), sempre nella stessa posizione. Un componente comune
    (per esempio `video/<nome>/src/Didascalia.tsx`, 80 px in grassetto a x 192 / y 112) e una misura sui fotogrammi
    (righe di pixel della maiuscola). Il testo delle pagine che deve leggersi non resta a metà («vorrei che si
    leggesse ma non si legge»): o si avvicina, o è solo fondo e dura poco.
11. **Parte piena della pagina**: si inquadra solo il contenuto (intestazione, titolo, elementi), con un ritaglio
    o uno zoom sul suo riquadro (misurato su `live-layout.json` o sulla PNG), non la pagina intera con le zone vuote.
12. **Marchio**: SVG del progetto (si cerca prima nel codice: componenti, `brand/`, `public/`) o PNG con canale
    alfa. Mai un PNG su fondo bianco con `mix-blend-mode`: nei contenuti trasformati di os-engine il riquadro bianco
    resta.
13. **Niente filtri su contenuti 3D**: `filter`, `blur()` e filtri SVG su un contenitore con trasformazioni 3D (lo
    `SpeedBlur` di tilt-reveal, il blur per strato del motion blur di crash-zoom, il filtro di row-embed) in os-engine
    rendono il fotogramma vuoto. Si tolgono e si guardano proprio i fotogrammi più veloci: due fotogrammi «a metà
    entrata» possono non prenderlo.
14. **Valori del prodotto in un file solo**: caratteri, colori e misure in `video/<nome>/src/stile.ts`, importato
    da tutte le scene copiate dalle demo (al posto di `Polish.FONT`, `Look.SERIF` e simili).

**Risultato**: scene finite una per una; fotogrammi di controllo in `out/qa/`; un video reso per ogni giro.

**Uscita della fase**: il video intero reso (uno per giro) + i fotogrammi chiave. Nella creazione autonoma non ci si
ferma per una conferma; i commenti che l'utente manda da sé entrano nel giro successivo. L'utente può commentare
mandando fotogrammi presi dal video: si ragiona insieme sui fotogrammi.

**Errori comuni**:

- Lasciare il primo controllo all'utente: prima della consegna si guardano i fotogrammi da sé; problemi come «la
  camera è brutta e trema un po'» non deve scoprirli l'utente.
- Scrivere senza il codice della demo: i parametri vengono da molte decisioni vere, una versione nuova ricade quasi
  sempre nelle insidie note.
- Nei promo di prodotto niente tremolio a mano: il rumore di camera solo se si vuole un effetto documentario.
- Luccichii e bagliori decorativi in serie: i gruppi entrano con il movimento. Un solo effetto di luce di qualità va
  bene, in serie è dozzinale.
- Testo sfocato nell'avvicinamento 3D: la causa è la risoluzione della texture o il percorso di rasterizzazione;
  prima si controlla la catena dei materiali (texture a 2x + `zoom` CSS + elementi chiave catturati a parte a 4x),
  non la camera o la profondità di campo.
- Un volo che finisce nel vuoto: l'elemento deve atterrare in un posto vero della pagina (inserito, al suo posto,
  nella lista che scorre); sospeso sopra la pagina sembra finto.

---

## Fase 6: il suono

**Obiettivo**: la musica fa lo scheletro di energia del video, gli effetti si fissano battito per battito ai
fotogrammi chiave dei movimenti, con timbri da «video di prodotto», non da eventi di interfaccia.

**Prima (la lezione più cara sull'ordine)**: **si comincia solo con la timeline dell'immagine bloccata.** Ogni
movimento dell'immagine obbliga a riallineare tutta la tabella degli effetti. Se l'immagine cambia ancora, la
chiusura comprende sempre «riallineare i fotogrammi di tutta la tabella degli effetti»: il disallineamento fra suono
e immagine è un controllo obbligatorio.

**Come** (dettagli e casi in `node_modules/os-engine/catalogo/references/sound-design.md`):

1. Effetti e brani si scelgono per id da `node_modules/os-engine/catalogo/suoni.json` (licenza Mixkit, indirizzo e
   SHA-256 per ciascuno) e da `suoni-extra.json`. Gli effetti sono divisi per categoria (`sfx/<categoria>/<nome>`):
   prima si sceglie la categoria dall'azione (camera → transition, atterraggio → impact, scrittura → text, pagina →
   paper, luce → light…), poi il timbro nella categoria. Lo «sparkle» del vocabolario sta nella categoria `light`.
   `sound-design.md` cita `keyboard.mp3` (`sfx/text/keyboard`), che nel catalogo non c'è: per la digitazione si usano
   `sfx/text/typewriter-digital` o `sfx/text/write-fast`.
2. **Musica**: scelta dall'utente → l'analisi del ritmo è già fatta nella fase 0, qui si mescola soltanto. Non
   scelta → per un promo di prodotto un'elettronica con cassa e ritmo forti (tipo tech-house: `bgm/…` del catalogo),
   scelta per il carattere di «tipico video di prodotto», non perché «è bella»; i brani candidati si provano sotto il
   video, ascoltarli da soli non basta. Nel piano: `"musica": { "id": "bgm/<nome>", "volume": 0.34 }` (volume basso
   per lasciare spazio agli effetti). La musica sfuma da sola nel suo ultimo secondo, o alla fine del video; con la
   voce si abbassa da sola di 12 dB dove si parla. Per far partire il brano da un battito scelto (per esempio
   l'entrata della batteria) si mette `"inizio"` (secondi del brano) nella musica del piano **prima** di
   `ritmo.mjs`: la musica parte da lì e `ritmo.json` ha già i battiti nel tempo del video; il file del brano non si
   taglia a mano. Se si cambia `inizio` o il brano dopo `ritmo.mjs`, si rilancia `ritmo.mjs`: `render.mjs` avvisa e
   `monta-audio.mjs` si ferma finché i battiti non sono della musica del piano. `ritmo.mjs` con un brano diverso da
   quello del piano porta il piano al brano analizzato e toglie `inizio` (lo dice con un AVVISO). Il video si consegna in una sola versione; quella senza musica si fa solo se l'utente la chiede
   (`render.mjs <nome> --anche-senza-musica`, stessa timeline, stessi pezzi).
3. **Effetti con il vocabolario del cinema, secondo il linguaggio dell'inquadratura**: camera = whoosh, atterraggio
   = impact, preparazione = riser, luce = sparkle (`light`), transizione = transition. Vietati i **timbri** da
   videogioco (pluck di sintetizzatore, bloop, rimbalzi da cartone: tolgono dal video). Il divieto riguarda il timbro,
   non l'azione: se nell'immagine c'è davvero un clic, un interruttore, una rottura, va il suo suono reale (domanda di
   controllo in aesthetic-rules S1). Ma **la categoria `ui` si ascolta file per file**: solo pochi (`switch-*` e
   simili) sono interruttori veri, più della metà sono suoni sintetici di risposta (tone, bleep, notification), cioè
   proprio ciò che S1 esclude (tabella in sound-design §3.3). `glass` sono rotture vere, non vietate.
4. **Una sola tabella degli effetti, agganci relativi**: in `piano.json` «effetti», una voce per effetto:
   `{ "id": "sfx/impact/impact-deep-whoosh", "frame": 412, "volume": 0.5, "durata": 45, "nota": "S06.da + 12: il marchio atterra" }`.
   Il JSON vuole numeri, quindi l'aggancio relativo (inizio dell'inquadratura + scarto, oppure `beatF(n)`) si scrive
   in `nota` e da lì si calcola `frame`: mai numeri scritti a sentimento. Quando la timeline si sposta, si ricalcola
   tutta la tabella dalle note. **I campioni lunghi (> 5 s, 21 nella raccolta) vogliono sempre `durata`** (in
   fotogrammi): li taglia il mix, il file non si tocca; senza, continuano a suonare dopo la fine dell'azione.
   Elenco e criteri in sound-design §4.1.
5. Raffiche senza effetto mitragliatrice: due campioni alternati, volume a scalini decrescenti (per esempio sei pop
   da 0,40 a 0,25), intervalli che accelerano con la curva dell'animazione (quando sono troppo fitti si lasciano
   sfumare in uno swoosh).
6. Oltre ai suoni generici, posti per suoni «su misura»: un'azione riconoscibile ha il suo suono (scrittura sullo
   schermo → tastiera, elementi che cadono uno per uno → un pop ciascuno); uno swoosh generico non basta.
7. Con una musica dal ritmo forte gli effetti si trattengono: la cassa è già il battito; gli effetti solo sulle
   azioni proprie dell'immagine, i grandi colpi solo 2-3 al picco.
8. Chiusura fissa: riser (inizio dell'assemblaggio) → impact (il marchio atterra, il picco di volume del video) →
   sparkle (la coda, dalla categoria `light`). Il catalogo non ha una categoria `riser`: va bene
   `sfx/transition/swoosh-slow` tagliato sul suo picco (misurato), che sale fino al colpo.
9. **Il volume si dà sul picco misurato del file, non copiando un intervallo**: `volume` moltiplica, non è un
   volume d'arrivo; l'abituale 0,2-0,6 vale se il file ha il picco vicino a 0 dB. I 7 file registrati piano della
   raccolta (picco < -12 dB, il più basso -24,6 dB) anche a 1,0 restano più di 10 dB sotto la musica e la cassa li
   copre: **prima scelta un file della stessa categoria registrato bene**; se serve, un guadagno > 1 (il mix lo
   applica davvero; c'è un limitatore finale a 0,95, quindi il picco si controlla sul video reso). Elenco e tre
   soluzioni in sound-design §4.1.
10. **Versione senza musica (solo se l'utente la chiede)**: nessuna inquadratura resta muta. Si ascolta la traccia
    senza musica: ogni pressione o clic visibile ha il suo suono vero (`switch-*`, carta), le entrate un fruscio
    leggero. Gli effetti sono gli stessi nelle due versioni.

**Risultato**: video intero con il suono; tabella degli effetti (aggancio relativo in `nota` + id + volume); i
suoni restano quelli del catalogo, con la loro licenza.

**Uscita della fase**: il video reso con il suono. Nella creazione autonoma si passa alla revisione senza fermarsi.

**Errori comuni**:

- Effetti prima che l'immagine sia bloccata: tutta la tabella da riallineare (vedi «Prima»).
- Timbri scelti per il significato di interfaccia (suoni sintetici di conferma o di riduzione): genere sbagliato, si
  rifà tutto. Ma senza esagerare al contrario fino a non dare suono alle interazioni: S4 chiede prima i suoni reali.
- Campioni lunghi senza `durata`: coprono le inquadrature dopo.
- Copiare 0,2-0,6 senza guardare il picco del file: un file registrato piano è come non averlo messo.
- Effetti sparsi a sensazione senza tabella: se i fotogrammi slittano non si possono spostare tutti insieme né
  confrontare con lo storyboard.

---

## Fase 7: revisione indipendente e consegna

**Obiettivo**: portare i controlli fatti durante il lavoro a una revisione formale di tutto il video, verificare che
il video segua fedelmente brief, tabella richieste-decisioni, direzione visiva, abbinamento e storyboard confermati o
registrati nel modo in uso, fare un rapporto voce per voce con la revisione finale e le regole estetiche, poi il
render finale e la consegna.

**Come**:

1. Render dell'ultima versione (`node strumenti/render.mjs <nome>`) e fotogrammi chiave di tutto il video
   (`node strumenti/fotogrammi.mjs <nome> --frame … --singoli --tag revisione`: per ogni inquadratura almeno a metà
   dell'entrata, al picco dell'azione e dopo l'assestamento; con la voce anche i fogli per scena, senza `--frame`).
   Esce un solo video, `<nome>.mp4`, con la musica se è stata scelta. Se l'utente ha chiesto anche la versione senza
   musica: `--anche-senza-musica` (immagine ed effetti identici, dalla stessa timeline); non si fa un altro progetto
   e non si toglie la musica dopo.
2. **Revisione indipendente (obbligatoria)**: un agente nuovo (strumento Agent), con contesto pulito, fa da terzo.
   Non gli si danno le giustificazioni del lavoro, la storia delle modifiche o il suggerimento che «dovrebbe
   passare»; gli si danno solo: l'ultimo video (e la versione senza musica, se l'utente l'ha chiesta, per il controllo A8; senza, A8 è «non applicabile»: le due versioni non sono più obbligatorie), i fotogrammi
   chiave, il modo di creazione, il brief, la tabella richieste-decisioni, direzione visiva e valori confermati o
   registrati, lo styleframe o il motivo per cui è stato saltato, l'abbinamento, nomi e varianti delle schede, la
   loro voce in `galleria/api/library.json`, il codice esatto delle demo, le anteprime della galleria o fotogrammi
   presi da esse (se la galleria non è disponibile, lo si dice), lo storyboard finale, le schede scelte,
   `node_modules/os-engine/catalogo/references/final-review.md` e
   `node_modules/os-engine/catalogo/references/aesthetic-rules.md`; con la voce anche il copione (`piano.json`) e
   `timeline.json`. Gli si dice che i comandi di Remotion citati nelle guide valgono come nella tabella di
   `SKILL.md` e che può rendere altri fotogrammi con `node strumenti/fotogrammi.mjs`.
   **Se lo strumento Agent non c'è** (o in quel contesto è vietato): il passo del revisore si fa comunque, come
   lettura da capo. Si estraggono dal video finito i fotogrammi (un foglio ogni 15 fotogrammi, ogni taglio ±2, inizio
   e fine di ogni inquadratura), si rilegge `final-review.md` voce per voce senza riaprire le giustificazioni del
   lavoro, si misurano didascalie e audio, e si scrive lo stesso rapporto. In testa al rapporto: «revisione non
   indipendente (nessun agente disponibile)» e le voci che non si sono potute verificare.
3. L'agente controlla con `final-review.md` obiettivo di prodotto, funzioni complete, coerenza con la direzione
   visiva, fedeltà a schede e varianti, coerenza con lo storyboard, sicurezza dei dati, suono e immagine allineati,
   qualità tecnica; con la voce, che ciò che si vede coincida con ciò che si dice. Inquadratura per inquadratura,
   guardando fotogrammi e video, scrive conclusioni come «F2 ✗ (fotogramma 340: manca la funzione del grafo già
   confermata)» o «Q2 ✗ (fotogramma 615: testo sfocato)», ognuna con il fotogramma da ricontrollare. L'adattamento di
   una scheda non deve essere identico al pixel all'anteprima, ma deve tenere grammatica del movimento, tempi chiave,
   parametri delle insidie note e la variante chiesta.
4. Controllo del contenuto: per ogni inquadratura «che informazione nuova dà?»; inquadrature e slogan ripetuti si
   tolgono; i testi si riscrivono sull'immagine finale; anche le parti solo animate hanno una didascalia, nessun
   tratto muto.
5. Allineamento finale di suono e immagine: ogni effetto si controlla sul suo fotogramma (se la timeline è cambiata
   dopo la fase 6, prima si riallinea e poi si controlla). **Con i tagli sul battito, ogni taglio deve cadere entro
   3 fotogrammi da un battito: è un criterio di passaggio** (`music-beat-sync.md` §5). Si controlla con i numeri,
   senza strumenti nuovi: per ogni taglio (i `from` della tabella delle inquadrature; con la voce anche i `da` delle
   scene in `timeline.json`, che sono fotogrammi del video) si calcola la distanza dal battito più vicino fra
   `beatF = round(battito × 30)`, con i `battiti` (secondi) di `video/<nome>/audio/ritmo.json`. Per esempio con
   questo script, salvato in `video/<nome>/controlla-battiti.mjs` e lanciato dalla cartella di lavoro:

   ```js
   // node video/<nome>/controlla-battiti.mjs <nome> <from> <from> …   (senza fotogrammi: i «da» di timeline.json)
   import fs from 'node:fs';
   const [nome, ...arg] = process.argv.slice(2);
   const dir = `video/${nome}`;
   const ritmo = JSON.parse(fs.readFileSync(`${dir}/audio/ritmo.json`, 'utf8'));
   const battiti = (ritmo.battitiCassa ?? ritmo.battiti).map((s) => Math.round(s * 30)); // la cassa vera, se c'è
   const tagli = arg.length ? arg.map(Number) : JSON.parse(fs.readFileSync(`${dir}/timeline.json`, 'utf8')).scene.map((s) => s.da).filter((f) => f > 0);
   for (const t of tagli) {
     const scarto = Math.min(...battiti.map((b) => Math.abs(b - t)));
     console.log(`${t}: ${scarto} fotogrammi dal battito ${scarto <= 3 ? 'ok' : 'FUORI'}`);
   }
   ```

   **Questo controllo prova poco** quando i `from` sono costruiti con `beatF(n)` dalla stessa griglia: dà 0 per
   costruzione e non vede una griglia sbagliata (un bpm del catalogo sbagliato sposta i tagli di 4-7 fotogrammi).
   La prova vera è la **misura sull'audio del video reso**: con uno script (librosa via uv, o l'FFmpeg di os-engine
   per l'inviluppo) si trovano gli attacchi della cassa vicino a ogni taglio e si registra lo scarto in `spec.md`
   (metodo, data, valori). Gli accenti forti di molti brani cadono sul mezzo battito: si agganciano ai `colpi`, non
   alla griglia. Uno scarto di ~3 fotogrammi solo su alcuni tagli, sempre nello stesso verso, è la cassa forte di
   inizio frase più tarda della griglia: il taglio va su `battitiCassa`, non si sposta `inizio`.

   Un taglio «FUORI» si corregge prima della consegna: senza voce si riporta il suo `from` a `beatF(n)`; con la
   voce, se `monta-audio.mjs` non ha trovato un battito entro 4 fotogrammi, si allunga la scena con `durataMinima`
   fino al battito successivo (silenzio in più, mai la voce stirata) e si rilancia `monta-audio.mjs`. Il mix mette i
   suoni al campione esatto; se dopo il render i tagli sembrano comunque in ritardo all'ascolto, è lo scarto della
   catena di codifica (sound-design §4.6), da misurare con uno script Node sull'audio del video reso (FFmpeg di
   os-engine). `ritmo.mjs` non si lancia sul video finito: riscriverebbe `ritmo.json` e i battiti del piano.
6. Le correzioni del rapporto tornano al piccolo ciclo: scostamenti dal progetto o dallo storyboard → fase 3;
   problemi di immagine → fase 5; problemi di suono → fase 6; voce → fase 3V (con un nuovo ok alla spesa). Finché la
   lista non passa; poi il render finale, come al punto 1.

**Risultato**: rapporto della revisione indipendente (final-review + aesthetic-rules, con i fotogrammi) + video
finale (uno solo; anche senza musica solo se l'utente l'ha chiesta).

**Consegna**: i file MP4 con `SendUserFile`, dicendo dove sono, e un riassunto del rapporto (vedi `SKILL.md`,
«Consegna»). Non si consegna altro: mai la cartella `profilo-chrome/` (nei dati delle app del sistema, vedi `cattura.md` §3).

**Errori comuni**:

- Trattare i controlli come «l'ultima cosa da fare»: questa fase chiude soltanto. Se nelle fasi prima non si sono
  guardati i fotogrammi, qui i problemi sono così tanti che la lista perde senso.
- Un rapporto tutto «✓»: l'utente legge ogni parola sullo schermo e prende i fotogrammi da sé; ogni conclusione deve
  avere un fotogramma o un'immagine da ricontrollare.
- Far fare il rapporto all'agente che ha fatto il video: il pregiudizio di conferma c'è sempre, l'agente
  indipendente non si salta.
- Guardare solo «se è bello» e non «se segue il progetto del modo in uso»: funzioni mancanti, direzione visiva che
  scivola, varianti sbagliate e dati non confermati sono tutti revisione non superata.
