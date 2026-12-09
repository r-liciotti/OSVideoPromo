---
name: osvideopromo
description: OSVideoPromo crea video promozionali di app e piattaforme Overside con schermate vere catturate dalle pagine, movimenti di camera 2.5D, tagli sul battito, effetti sonori e, a richiesta, la voce HeyGen, seguendo schede di movimento, un modello collaudato (Ink Press) e una revisione finale indipendente. Si prepara da sola sul computer (Mac o Windows) e rende MP4 1920×1080 con il motore os-engine. Usare quando l'utente chiede un "video promozionale", un "promo" o una presentazione video di un'app o di una piattaforma Overside, vuole trasformare un progetto o una pagina web in un video di prodotto, nomina OSVideoPromo o il modello Ink Press, o vuole il movimento di una singola scheda del catalogo.
---

# OSVideoPromo: video promozionali con effetto cinema

Una raccolta completa per fare video di prodotto: 124 schede di movimento (ognuna con il codice di una demo e
un'anteprima animata nella galleria), un promo completo già collaudato (il modello **Ink Press**), componenti di
montaggio, effetti sonori e musica, un metodo in fasi. Oggi serve soprattutto ai promo di app web e desktop, ma le
schede sono un vocabolario di movimento generale: si può prendere anche una sola scheda per un singolo movimento.

Il metodo è quello di video-shotcraft (vedi `NOTICE`), tradotto e adattato: il motore è **os-engine** (non
Remotion) e in più c'è la **voce narrante HeyGen**, facoltativa. Con l'utente si parla in italiano semplice, senza
gergo, e non si mostrano errori grezzi.

## Dove sono le cose

Ci sono due cartelle:

- **la cartella della skill** (quella di questo file, sotto: `<skill>`): istruzioni, `prepara.mjs` e il modello;
- **la cartella di lavoro**: `Documenti/VideoPromo` nella cartella personale (Mac: `$HOME/Documents/VideoPromo`;
  Windows: `%USERPROFILE%\Documents\VideoPromo`). La crea `prepara.mjs`, che ci copia il modello e ci installa
  os-engine. **Tutti i comandi `node strumenti/…` si lanciano da lì** (prima `cd` nella cartella di lavoro; percorsi
  tra virgolette, perché possono contenere spazi).

Nella cartella di lavoro:

| Cosa | Dove |
|---|---|
| Strumenti (solo Node, uguali su Mac e Windows, tranne `finestra.mjs` (solo Mac)) | `strumenti/` (elenco più sotto) |
| Un video | `video/<nome>/` (nome: minuscole, numeri e trattini) |
| Piano del video: durata, musica, effetti, voce e copione | `video/<nome>/piano.json` |
| Il video (componente `export const Video`) e le sue scene | `video/<nome>/src/Video.tsx` e gli altri file di `video/<nome>/src/` |
| Schermate catturate, audio | `video/<nome>/public/` (`textures/live/`, `audio/`) |
| Coordinate degli elementi catturati | `video/<nome>/src/live-layout.json` |
| Configurazione della cattura | `video/<nome>/cattura.json` |
| Specifica di progetto (brief, decisioni, direzione visiva, storyboard) | `video/<nome>/spec.md` |
| Fotogrammi di controllo, rapporti, video finiti | `video/<nome>/out/` (`out/qa/`, `<nome>.mp4`) |
| Componenti di montaggio comuni | `src/lib/` (`PageCam`, `ClipCard`, `DigitRoll`, `FlashCut`, `Caption`, `VerticalTicker`, `helpers/`) |
| Tempi agganciati alla voce | `src/tempi.tsx` (`ScenaVoce`, `useScena`) |
| Modello Ink Press | `inkpress/` (si copia in un video con `nuovo-video.mjs --modello inkpress`) |
| Galleria delle anteprime e suo indice | `galleria/` (`galleria/api/library.json`) |
| Schede di movimento | `node_modules/os-engine/catalogo/references/shots/<categoria>/<nome>.md` |
| Codice delle demo | `node_modules/os-engine/catalogo/demos/<categoria>/<nome>/` (comuni in `_fixtures/`) |
| Guide di estetica, suono, ritmo, revisione | `node_modules/os-engine/catalogo/references/` |
| Elenco di effetti e brani | `node_modules/os-engine/catalogo/suoni.json` e `suoni-extra.json` |

`src/`, `strumenti/`, `inkpress/` e `galleria/` li riscrive `prepara.mjs` a ogni aggiornamento: non si modificano.
Ciò che serve a un video si copia in `video/<nome>/src/` e lì si cambia.

Guide della skill:

- [references/preparazione.md](references/preparazione.md): Node.js privato se manca, e come leggere l'esito di
  `prepara.mjs`.
- [references/pipeline.md](references/pipeline.md): le otto fasi (creazione autonoma; dalla fase 4 anche la
  creazione insieme).
- [references/creazione-insieme.md](references/creazione-insieme.md): la creazione insieme, con i punti di conferma.
- [references/inkpress.md](references/inkpress.md): il modello Ink Press.
- [references/cattura.md](references/cattura.md): cattura delle schermate, in locale o online.
- [references/voce.md](references/voce.md): la voce HeyGen (costi, regole sulla spesa, copione, montaggio).

## Preparazione (sempre, per prima)

1. **Node.js.** `node --version`. Se non risponde o è sotto la 23.6: [references/preparazione.md](references/preparazione.md).
2. **Controllo.** `node "<skill>/prepara.mjs" --controlla`. Come leggere la risposta: «Pronta.», «Pronta. Da
   completare: …», «Da preparare: …» (allora `node "<skill>/prepara.mjs"` **in background**, e intanto si va avanti
   con il controllo del prodotto e le domande) e «Non pronta: …» sono spiegati in
   [references/preparazione.md](references/preparazione.md).
3. Si dice «Sono pronta» solo dopo «Pronta.». Niente cattura, fotogrammi o render prima di «Pronta.».

## All'avvio: prima il modo

Per un promo completo ci sono tre modi, che non si mescolano. Prima di catturare, fare lo storyboard o scrivere
codice, si guarda se l'utente ha già scelto: se sì, si procede in quel modo, senza richiederlo e senza cambiarlo.

1. **Modello Ink Press**: si tiene il percorso di sostituzione del modello. Si legge `references/inkpress.md` e,
   sulla struttura di inquadrature che c'è già, si sostituiscono schermate, testi e marchio del prodotto.
2. **Creazione autonoma**: si legge `references/pipeline.md`. Claude decide da solo, partendo dalle richieste
   dell'utente e dal progetto, direzione visiva, abbinamento funzioni-inquadrature, storyboard, materiali e audio,
   e va avanti fino al video finito. Non si ferma per far confermare brief, styleframe, abbinamento o storyboard.
3. **Creazione insieme**: si legge `references/creazione-insieme.md`. Claude propone giudizi e soluzioni motivate;
   l'utente conferma in ordine brief del prodotto, decisioni, direzione visiva, abbinamento funzioni-inquadrature e
   storyboard finale. Approvato lo storyboard, si continua da `references/pipeline.md`, fase 4.

Se l'utente ha dato la cartella del progetto, un indirizzo, una registrazione o delle schermate ma non ha scelto il
modo, prima si fa un **controllo minimo e in sola lettura del prodotto**: a cosa serve, funzioni principali,
aspetto delle pagine, stati che si possono mostrare, rischi sui dati. Senza modificare il progetto, senza raccogliere
dati sensibili, senza scrivere codice del video. (Con un indirizzo, prima del login si guarda solo quello che
l'utente racconta e le pagine pubbliche.) Poi si presentano i tre modi dicendo:

- se Ink Press è adatto al prodotto, con le ragioni concrete per cui lo è o non lo è;
- se la creazione autonoma e quella insieme sono adatte, e quali tratti visivi del prodotto conserverebbero;
- quale modo consiglia Claude, perché, e cosa si guadagna e cosa si perde.

Poi si chiede in modo esplicito: **«In base al controllo del prodotto ti consiglio il modo ××. Andiamo avanti
così?»** Nello stesso messaggio si dice che le anteprime animate di tutti i movimenti si guardano nella galleria
(`node strumenti/galleria.mjs`, vedi «Galleria»), dove si possono scegliere i movimenti da usare nel video.

Se l'utente non ha ancora dato un progetto o una pagina da guardare, si presentano in breve i tre modi e si chiede.
Non si consiglia Ink Press solo perché è già pronto.

- Modello scelto: si legge tutto `references/inkpress.md` e si segue quel percorso.
- Creazione autonoma: si legge tutto `references/pipeline.md`; Claude va avanti senza fermarsi a ogni fase.
- Creazione insieme: si legge tutto `references/creazione-insieme.md` e si seguono i suoi punti di conferma.
- L'utente non ha deciso: ci si ferma qui e si aspetta. Non si sceglie al suo posto e non si comincia.

**Eccezione 1: se l'utente nomina il modello Ink Press, il modo è deciso.** Per esempio «Fai il promo della mia app
con il modello Ink Press». Non si chiede: si legge tutto `references/inkpress.md` e si va.

**Eccezione 2: se l'utente indica le schede da usare o a cui ispirarsi, i movimenti sono decisi.** Per esempio
«Fai il video con `deck-deal-flyin` e `row-embed`» oppure «Ispirati a `spotlight-hero-card`». Allora non si
presenta il modello e non si chiede se usarlo: si controllano i nomi con le regole della galleria (in
`references/creazione-insieme.md`, §5), si legge ogni scheda per intero e si trova il codice esatto della demo dalla
sua «Implementazione di riferimento». Una scheda singola si fa appena il materiale è chiaro; per un promo completo,
se l'utente non ha detto se vuole la creazione autonoma o insieme, si chiede solo questo, e le schede indicate
diventano un vincolo del lavoro (non vogliono dire, da sole, creazione insieme).

### Decisioni della fase 0, insieme al modo

Nello stesso giro di domande del modo (1-3 domande per volta, mai ripetere ciò che l'utente ha già detto):

- **Modo della cattura.** Cartella del progetto → **locale** (l'app si avvia sul computer con dati inventati);
  indirizzo → **online** (il login lo fa l'utente in una finestra di Chrome). Si deduce da ciò che l'utente ha
  dato; si chiede solo se ha dato entrambi o nessuno. App dietro un login di terzi (admin di Shopify, Google…), che
  rifiuta i browser automatici → **browser dell'utente** (solo Mac): si scattano le finestre del suo Chrome già
  collegato con `node strumenti/finestra.mjs`, poi si puliscono e si mascherano (`references/cattura.md`, §6). Su
  Windows: schermate fatte dall'utente. Dettagli: `references/cattura.md`.
- **Voce narrante sì o no** (costa crediti HeyGen, quindi si chiede anche nella creazione autonoma, salvo che
  l'utente l'abbia già detto). **Non con Ink Press**: il modello ha tempi fissi sul battito e non prevede la voce;
  se l'utente vuole il modello e la voce, si spiega e si propone la creazione autonoma o insieme.
- **Lingua** del video e della voce: predefinito l'italiano.

Con la voce: appena deciso, `get_current_user` dal connettore HeyGen. Se il connettore manca o non risponde, si
spiega come collegarlo: in Claude, Impostazioni → Connettori → HeyGen → Collega, con l'account HeyGen dell'utente.

Poi si crea il video: `node strumenti/nuovo-video.mjs <nome>` (aggiungere `--voce` se c'è la voce, oppure
`--modello inkpress` per il modello).

**Cattura online, in quest'ordine** (dettagli in [references/cattura.md](references/cattura.md), §3):

1. `node strumenti/nuovo-video.mjs <nome>` (il video deve esistere prima del login);
2. `video/<nome>/cattura.json` con `"modo": "online"`, `BASE` e `login` (`url` della pagina di accesso e `pronto`,
   un selettore che c'è solo da collegati);
3. `node strumenti/cattura.mjs <nome> --login`: si apre Chrome con finestra e **il login lo fa l'utente**; Claude
   aspetta «Accesso fatto»;
4. solo dopo, le schermate: `node strumenti/cattura.mjs <nome>` (poche pagine per il controllo del prodotto e lo
   styleframe; tutte nella fase 4).

## Quattro usi

1. **Promo completo, modello Ink Press**: per un risultato molto simile al promo del modello →
   `references/inkpress.md`, sostituendo i materiali e adattando inquadratura per inquadratura.
2. **Promo completo, creazione autonoma**: stile nuovo, decide Claude → `references/pipeline.md`, dalla
   comprensione del prodotto alla revisione finale, senza fermarsi a ogni fase.
3. **Promo completo, creazione insieme**: l'utente partecipa alle decisioni chiave →
   `references/creazione-insieme.md` (brief, decisioni, direzione visiva, abbinamento, storyboard), poi
   `references/pipeline.md` dalla fase 4.
4. **Scheda singola (un solo movimento)**: si sceglie una scheda in
   `node_modules/os-engine/catalogo/references/shots/` (oppure la sceglie l'utente nella galleria), la si legge
   tutta, si trova il codice esatto della demo dalla sua «Implementazione di riferimento» e lo si adatta al
   materiale. Si crea un video (`nuovo-video.mjs <nome>`), si scrive `src/Video.tsx` con il movimento, `durataFrame`
   in `piano.json` (la durata della demo) e si rende come gli altri.

## Creazione autonoma e creazione insieme: il confine

**Creazione autonoma**: le decisioni creative e tecniche sono di Claude. Dal progetto ricava priorità del prodotto,
direzione visiva, abbinamento, storyboard, trattamento dei materiali e audio; annota le scelte chiave nella
specifica e procede. Non fa domande, non si ferma a ogni fase e non chiede conferme dei passaggi intermedi, salvo
che manchi qualcosa che non si può dedurre in modo sicuro. Le richieste esplicite dell'utente restano sempre vincoli.
Due sole cose dipendono comunque dall'utente: **l'ok alla spesa della voce** (l'unica pausa, vedi
`references/voce.md`) e, nella cattura online, **il login**, che solo l'utente può fare.

**Creazione insieme**: solo qui si conferma fase per fase. Si legge `references/creazione-insieme.md`; a ogni giro
1-3 domande, quelle che evitano più lavoro rifatto; ci si ferma per la conferma su brief, decisioni, direzione
visiva, abbinamento e storyboard finale. L'utente conferma la direzione di prodotto e creativa; Claude fa da solo
modo di cattura, parametri, effetti sonori sui fotogrammi, codice delle scene, render e controlli tecnici.

Se durante la creazione insieme l'utente dice «decidi tu» o «salta le conferme e fallo», si passa alla creazione
autonoma e lo si annota. Non si dice di procedere da soli continuando a chiedere conferme.

L'abbinamento funzioni-inquadrature dice solo «quale grammatica di movimento usare», non è lo storyboard. Nella
creazione insieme, dopo l'abbinamento Claude deve ancora proporre ordine, durate, immagini, stati delle pagine,
provenienza dei materiali, didascalie, transizioni ed effetti; la cattura finale comincia solo dopo l'ok allo
storyboard completo. Dalla galleria l'utente copia solo il nome della scheda («scheda» o «scheda · variante»): a
leggere scheda e codice della demo pensa Claude.

## Principi

1. **Le pagine esistenti si mostrano con schermate vere; l'interfaccia disegnata a mano solo dove non si copia una
   pagina, e solo se è di qualità e si capisce.** Per mostrare le pagine vere del prodotto il primo passo è la
   cattura (`strumenti/cattura.mjs`): pagina intera a 2x, ritagli degli elementi e coordinate in
   `live-layout.json`. Dove non si copia una pagina (aperture astratte, parti del marchio, componenti a sé)
   l'interfaccia si può disegnare, ma se non raggiunge una qualità da pubblicazione o non si capisce cosa dice, si
   torna alle schermate. Dati: quelli dimostrativi pubblici si tengono solo se il brief lo conferma; dati di
   clienti, personali, interni, chiavi, dati in tempo reale o comunque sensibili si sostituiscono con dati inventati
   o mascherati, e si fissano prima della cattura.

2. **Il linguaggio visivo nasce dal prodotto, non da una «pelle da promo» estranea.** Prima dello styleframe si
   ricavano dal sistema di design del prodotto, dal sorgente o dagli stili calcolati, e si scrivono nella specifica:
   famiglie e pesi dei caratteri, scala dei corpi, interlinea e spaziatura; griglia, spazi, allineamenti, densità,
   raggi degli angoli; colori di fondo, superfici, testo, accento e stati, sfumature e materiali. Titoli,
   didascalie, numeri, cartelli, transizioni, particelle, luci e ogni animazione usano questi valori o li estendono
   con misura, nel tono e nella qualità del prodotto. Con il modello o con una scheda si prendono struttura,
   grammatica di movimento, ritmo e parametri già tarati; caratteri, impaginazione, colori e materiali si rifanno
   sul prodotto. Se il racconto chiede di allontanarsi dall'aspetto del prodotto: nella creazione insieme si spiega
   e si fa confermare; nella creazione autonoma si scrivono ragione e compromesso nella specifica e si va avanti.

3. **L'effetto cinema viene da camera, luce, ritmo e suono insieme, non da animazioni vistose.** Funzionano: un
   solo protagonista con un arco d'azione completo (riflettore → avvicinamento → sospeso → torna al suo posto),
   accelerazioni guidate da una metafora fisica (distribuire le carte), orbite di camera di sbieco sui dettagli, la
   frase sonora riser → impatto → sparkle. Gli elementi in gruppo entrano con il movimento, non con un bagliore
   ciascuno: luccichii decorativi in serie sono dozzinali; un solo effetto di luce di qualità va bene.

4. **Ogni inquadratura racconta un solo movimento, e dopo l'informazione chiave si respira.** Una tecnica
   (volo, pila, pagina che gira) è protagonista una sola volta nel video; inquadrature e slogan ripetuti si
   tolgono. La preferenza di ritmo è a senso unico: le correzioni chiedono sempre «più lento, resta di più», mai
   «troppo lento». Marchio fermo ≥ 1 s, 0,5 s di fermo alla fine dei movimenti di gruppo, azione d'apertura ≥ 3 s.
   Nella timeline si riservano prima i fotogrammi delle pause.

5. **Con una musica ritmata, transizioni e movimenti cadono sul battito.** Se l'utente ha scelto il brano, prima di
   tutto l'analisi del ritmo (`node strumenti/ritmo.mjs <nome> <brano>`: bpm, fase, battiti, colpi di kick, snare e
   hihat); lo storyboard si fa solo dopo che la griglia è giusta; la timeline si scrive in battiti (`beatF(n)`), gli
   accenti rari vanno sui colpi veri e non sui punti interpolati della griglia. Il battito decide il momento, non la
   forza: gli urti sull'immagine intera o sulla camera valgono come grandi colpi, al massimo 3 in tutto il video
   (aesthetic-rules R4); gli altri battiti muovono solo gli elementi. Metodo:
   `node_modules/os-engine/catalogo/references/music-beat-sync.md`. Si consegna **un solo video**: se l'utente ha
   scelto la musica, `<nome>.mp4` con la musica, e basta. La versione senza musica (gli effetti restano) si fa solo
   se l'utente la chiede: `render.mjs <nome> --anche-senza-musica` aggiunge `<nome>-senza-musica.mp4`, dalla stessa
   timeline e con gli stessi pezzi. **Criterio di passaggio:
   ogni taglio cade entro 3 fotogrammi da un battito.** Prima della consegna si confronta ogni `from` della tabella
   delle inquadrature (con la voce, ogni `da` di `timeline.json`) con i battiti di `video/<nome>/audio/ritmo.json`
   (`round(battito in secondi × 30)`); se un taglio è fuori, si corregge prima di consegnare
   (`references/pipeline.md`, fase 7, punto 5).

6. **Per usare una scheda si controlla prima l'indice della galleria e si legge il codice esatto della demo.** Nome
   della scheda e variante si controllano in `galleria/api/library.json`; poi la «Implementazione di riferimento»
   della scheda porta al TSX preciso. La scheda dà il significato e la tabella dei parametri; il codice della demo è
   la verità dei parametri tarati (curve, proporzioni dei tempi, momento in cui si toglie la maschera, modi di
   evitare le insidie note). Si può adattare, ma i parametri segnati come «Insidie note» o decisivi non si
   abbassano: la qualità solo sale. Riscrivere dal nome della scheda e da come lo si è capito vuol dire buttare via
   tutta la taratura.

7. **La creazione insieme mette prima le conferme che costano poco; la creazione autonoma tiene le stesse scelte
   come registro.** L'ordine resta: brief del prodotto → tabella richieste-decisioni → direzione a parole →
   styleframe → abbinamento → storyboard. Nella creazione insieme lo conferma l'utente un passo alla volta; in
   quella autonoma lo decide Claude e va avanti. In nessuno dei due modi si passa alle scene con la direzione non
   decisa.

8. **Controlli per tutto il lavoro, e revisione indipendente prima della consegna.** Dalla fase 5 ogni
   inquadratura si controlla con i fotogrammi (`node strumenti/fotogrammi.mjs <nome> …`), dopo ogni giro di
   modifiche si rende tutto il video e si guardano i fotogrammi chiave. Prima della consegna un **agente nuovo**
   (strumento Agent, contesto pulito) fa la revisione indipendente. Riceve: video finito, fotogrammi chiave, brief,
   tabella richieste-decisioni, direzione visiva e styleframe confermati o registrati nel modo in uso, abbinamento,
   nomi e varianti delle schede, codice esatto delle demo, anteprime della galleria (o loro fotogrammi), storyboard
   finale, schede scelte, regole estetiche, e con la voce il copione e `timeline.json`. Con
   `node_modules/os-engine/catalogo/references/final-review.md` controlla coerenza con il progetto, funzioni
   complete, fedeltà alle schede, qualità tecnica di immagine e audio, sicurezza dei dati (e con la voce che voce e
   scene coincidano), e scrive un rapporto voce per voce con i numeri dei fotogrammi. Chi ha fatto il video ha un
   pregiudizio di conferma: il primo controllo non si lascia mai all'utente. Senza lo strumento Agent: regola
   vincolante 9 qui sotto.

9. **Render deterministico.** Niente `Date.now()` né `Math.random()`: ogni pseudo-casualità ha un seme fisso
   (mulberry32 o hash, seme ricavato dall'indice; `src/lib/helpers/rand.ts`), così ogni fotogramma si riproduce
   identico.

### Regole vincolanti (dalle prove complete)

Valgono in tutti i modi; la revisione le controlla. Dettagli nelle fasi di `references/pipeline.md`.

1. **Ogni frase a schermo è vera e si vede.** Ogni slogan e didascalia si verifica sull'app vera (codice o
   schermate) e il video deve mostrarlo. Non si promette ciò che il video non mostra («a un clic» senza il clic,
   «prodotti consigliati» senza la schermata dei risultati): si cambia la frase, non si inventa la funzione.
2. **Didascalie leggibili**: altezza delle maiuscole almeno **56 px** per le righe principali e **32 px** per quelle
   di supporto (a 1920×1080), tutte dentro l'area sicura dei titoli (x 192-1728, y 108-972) e sempre nella stessa
   posizione. Punto di partenza: 80 px in grassetto (maiuscole ≈ 57 px) a x 192 / y 112, in un componente comune.
3. **Si inquadra la parte piena della pagina**: niente strisce vuote o metà pagina bianca; si ritaglia sul contenuto.
4. **Il finale ha un riser che porta al colpo**, e sul fotogramma del colpo il titolo o il marchio si legge già (non
   entra dopo). Nessun cartello fermo oltre circa 2 s: il finale resta in movimento (richiamo delle funzioni, spinta
   lenta).
5. **Marchi con trasparenza vera**: SVG (cercarlo prima nel progetto) o PNG con canale alfa. Un PNG su fondo bianco
   con `mix-blend-mode` non basta: in os-engine dentro i contenuti trasformati il fondo bianco resta.
6. **Niente filtri CSS/SVG (`filter`, `blur()`, `feGaussianBlur`) su contenuti con trasformazioni 3D**: os-engine
   rende il fotogramma vuoto. Si tolgono (la scia resta a eco) e si controllano i fotogrammi veloci.
7. **Versione senza musica (solo se l'utente la chiede): nessuna inquadratura muta.** Ogni pressione visibile ha il
   suo suono d'interfaccia vero (interruttori, carta), nella stessa tabella degli effetti.
8. **Il controllo dei tagli sulla griglia prova poco** se i tagli sono costruiti da quella stessa griglia: la prova
   vera è la misura sull'audio del video reso (`references/pipeline.md`, fase 7, punto 5).
9. **Revisione indipendente senza agenti**: se lo strumento Agent non c'è (o è vietato), il revisore è una lettura
   da capo con `final-review.md` e `aesthetic-rules.md`, sui fotogrammi estratti dal video finito, voce per voce con i
   numeri dei fotogrammi; nel rapporto si dichiara che non è indipendente e quali voci non si sono potute verificare.

**Con la voce, comanda la voce.** Ogni scena dura pausa + voce + pausa, a fotogrammi interi; il tempo in più è
silenzio, la voce non si stira mai; le animazioni si agganciano alle parole (`w('parola')`), non a secondi fissi.
La voce si genera dopo l'ok allo storyboard e prima delle scene: `references/voce.md`.

## Lo svolgimento

La creazione autonoma segue `references/pipeline.md` dalla fase 0 alla 7 senza fermarsi. La creazione insieme fa
le fasi 0-3 con `references/creazione-insieme.md` (comprensione del prodotto, direzione visiva, abbinamento,
storyboard confermato), poi riprende da `references/pipeline.md` fase 4, senza rifare domande né riprogettare.
Nelle fasi 2-3 si scorrono le testate delle schede in `node_modules/os-engine/catalogo/references/shots/` per
scegliere secondo la curva di energia; nelle fasi 5-7 si controlla di continuo con
`node_modules/os-engine/catalogo/references/aesthetic-rules.md`; nella fase 6 si legge
`node_modules/os-engine/catalogo/references/sound-design.md`; con i tagli sul battito si tiene sempre presente
`node_modules/os-engine/catalogo/references/music-beat-sync.md`. Con la voce, tra la fase 3 e la fase 5 c'è la fase
della voce (`references/pipeline.md`, «Fase 3V»).

### Le guide del catalogo parlano di Remotion: come si traduce

Le guide e le schede del catalogo vengono da video-shotcraft e citano comandi e file di Remotion e della cartella
originale. In OSVideoPromo valgono così:

| Nelle guide e nelle schede | In OSVideoPromo |
|---|---|
| `remotion still … --frame=N` (fotogramma di controllo) | `node strumenti/fotogrammi.mjs <nome> --frame N … --singoli` |
| `remotion render …` (render del video) | `node strumenti/render.mjs <nome>` (in bozza a metà risoluzione: `--bozza`) |
| Remotion Studio (anteprima) | `node strumenti/render.mjs <nome> --studio` |
| due render con la prop `bgm` (`{"bgm":false}`) | non si fanno: un solo video; solo se l'utente vuole anche la versione senza musica, `render.mjs <nome> --anche-senza-musica` (`<nome>-senza-musica.mp4`) |
| composizione registrata in `src/index.ts` | una sola composizione, `Video`: il componente `export const Video` di `video/<nome>/src/Video.tsx` |
| durata della composizione | `timeline.json` (con la voce) > `durataFrame` in `piano.json` > `durata` (secondi) in `piano.json` |
| tabella degli effetti `<Sequence from><Audio volume>`, `durationInFrames` | `piano.json` «effetti»: `[{ "id", "frame", "volume", "durata" }]` (frame e durata in fotogrammi), premixati da `strumenti/suoni.mjs`: os-engine ignora `<Audio volume>` |
| `<Audio>` della musica con il suo volume | `piano.json` «musica»: `{ "id": "bgm/house-vibez", "volume": 0.34 }` (oppure `{ "file": "…" }`); `"inizio": 7.65` fa partire il brano da quel secondo (un battito scelto), e `ritmo.mjs` dà i battiti già nel tempo del video |
| `assets/audio/sfx/<categoria>/<file>.mp3`, `assets/audio/bgm/` | id del catalogo: `sfx/<categoria>/<nome>`, `bgm/<nome>`, `musica/<nome>` (`node_modules/os-engine/catalogo/suoni.json`) o di `suoni-extra.json` |
| script di analisi con librosa (`uv run …`) | `node strumenti/ritmo.mjs <nome> <brano>` → `video/<nome>/audio/ritmo.json` e `musica.battiti` nel piano |
| `assets/lib/<file>` | `src/lib/<file>` (`FlatPanel` e `helpers/camera` non ci sono: richiedono `three`) |
| `template/…` (Ink Press) | `inkpress/…` (per esempio `inkpress/src/aifl/Main.tsx`) |
| `capture-template.mjs` con la sua CONFIG | `video/<nome>/cattura.json` + `node strumenti/cattura.mjs <nome>` |
| `gallery/api/library.json`, galleria in rete | `galleria/api/library.json`, `node strumenti/galleria.mjs` |
| `public/`, `staticFile()`, `out/qa/` | `video/<nome>/public/`, `video/<nome>/out/qa/` |
| `npm i @remotion/motion-blur` | niente da installare: `CameraMotionBlur` da `@remotion/motion-blur` funziona già |
| `ffmpeg` da riga di comando | l'FFmpeg di os-engine da uno script Node: `import { ffmpeg } from 'os-engine/ffmpeg'`, una funzione: `ffmpeg(['-i', …])` (aggiunge `-hide_banner -v error -y`, restituisce lo stdout) |

Le scene possono importare da `remotion`, `@remotion/motion-blur` o `os-engine`: è lo stesso sottoinsieme. Esiste
**solo** questa API: `Composition`, `registerRoot`, `useCurrentFrame`, `useVideoConfig`, `Sequence`, `Freeze`,
`AbsoluteFill`, `Img`, `staticFile`, `OffthreadVideo` (e `Video`), `Audio`, `interpolate`, `interpolateColors`,
`spring`, `Easing`, `CameraMotionBlur`, `getRemotionEnvironment`, `delayRender`, `continueRender`. Il resto
(`Series`, `Loop`, `random`, `three`, `@react-three/…`) non c'è e fa fallire la compilazione.

## Consegna (tutti i modi)

1. Render finale: `node strumenti/render.mjs <nome>` → un solo video, `video/<nome>/out/<nome>.mp4` (con la musica
   se è stata scelta). Solo se l'utente chiede anche la versione senza musica: `--anche-senza-musica`, che aggiunge
   `video/<nome>/out/<nome>-senza-musica.mp4` (immagine ed effetti identici).
2. Si manda all'utente **il file MP4 con `SendUserFile`** (anche la versione senza musica, se l'ha chiesta), dicendo
   dove sta sul computer (percorso completo). Se lo strumento non c'è, si dà solo il percorso.
3. Con i file, in poche righe: cosa c'è nel video, l'esito della revisione indipendente (cosa è stato corretto) e,
   con la cattura, quali testi sono stati sostituiti con dati inventati.

Non si consegna nient'altro: niente cartella `profilo-chrome/` (contiene l'accesso dell'utente all'app: non si
copia, non si condivide, non si mette in archivi; sta nei dati delle app del sistema, fuori da Documenti, vedi
`references/cattura.md` §3), niente schermate con dati veri. Niente pubblicazione automatica.

## Quando leggere cosa

| Momento | Da leggere |
|---|---|
| Inizio, modo non deciso | controllo minimo in sola lettura, poi i tre modi con un consiglio |
| Preparazione | [references/preparazione.md](references/preparazione.md) |
| Creazione autonoma | `references/pipeline.md` (fasi 0-7 senza fermarsi) |
| Creazione insieme | `references/creazione-insieme.md` (fasi 0-3), poi `references/pipeline.md` dalla fase 4 |
| L'utente ha scelto la musica | `node_modules/os-engine/catalogo/references/music-beat-sync.md` (prima l'analisi, poi lo storyboard) |
| Modello Ink Press | `references/inkpress.md` tutto |
| Storyboard | `node_modules/os-engine/catalogo/references/sequences/` (prima lo scheletro del video); le testate di tutte le schede; le schede scelte per intero |
| Cattura delle schermate | `references/cattura.md` |
| Voce | `references/voce.md` |
| Scene, una per una | la scheda per intero + il codice esatto della demo per intero + il componente di `src/lib/` che serve |
| Suono | `node_modules/os-engine/catalogo/references/sound-design.md` + `node_modules/os-engine/catalogo/suoni.json` |
| Revisione | `node_modules/os-engine/catalogo/references/final-review.md` + `node_modules/os-engine/catalogo/references/aesthetic-rules.md` per intero (agente indipendente) |

## Materiali e strumenti

- **Componenti di `src/lib/`**: si importano dal video (`import { PageCam } from '../../../src/lib/PageCam'`) o, per
  cambiarli, si copiano in `video/<nome>/src/` e lì si modificano. `PageCam` (camera 2.5D sulle pagine: la base di
  ogni inquadratura di una pagina vera), `ClipCard` (un video esterno mp4 come «scheda protagonista» mossa dalla
  camera di una scheda, con dissolvenza in ciclo se il materiale è più corto dell'inquadratura), `DigitRoll`,
  `FlashCut`, `Caption`, `VerticalTicker` (muro che scorre all'infinito), `helpers/` (`rand`, `shake`, `motion`).
- **Demo** (`node_modules/os-engine/catalogo/demos/<categoria>/<nome>/`): codice completo da copiare in
  `video/<nome>/src/` insieme ai file comuni che importa (`demos/_fixtures/`: `Look.tsx`, `Polish.tsx`,
  `Brand.tsx`, …; sistemare i percorsi relativi). Il marchio e i testi delle demo («Jingke») si sostituiscono con
  quelli del prodotto. Le texture delle demo (`demos/_textures/`) si sostituiscono con le schermate catturate.
- **Caratteri**: le demo usano caratteri di sistema del Mac (SF Pro, Iowan), che non si possono ridistribuire e su
  Windows non ci sono: nel video si usano quelli del prodotto, caricati dai loro file (vedi
  `references/pipeline.md`, fase 5, «Caratteri»). Solo caratteri che si possono usare (licenza libera come OFL, o
  del marchio Overside); altrimenti un carattere di sistema simile come ripiego, scritto nella specifica.
- **Suoni**: effetti e brani si indicano con il loro id nel piano; li scarica e li mescola `render.mjs`. Licenze e
  indirizzi stanno in `node_modules/os-engine/catalogo/suoni.json` e `suoni-extra.json`.
- **Modello Ink Press**: `references/inkpress.md`.

Gli strumenti, in `strumenti/` della cartella di lavoro:

| Strumento | A cosa serve |
|---|---|
| `nuovo-video.mjs <nome> [--modello inkpress\|vuoto] [--voce]` | crea `video/<nome>/` (vuoto o dal modello Ink Press; `--voce` solo con il modello vuoto) |
| `cattura.mjs <nome> [--login]` | schermate, ritagli e `live-layout.json` da `cattura.json` (`references/cattura.md`); usa `chrome.mjs` per trovare il Chrome con finestra |
| `finestra.mjs <nome> --titolo "…" --file <nn-nome>.png` (`--id <n>`, `--elenco`) | solo Mac, modo «browser dell'utente»: scatta una finestra del Chrome dell'utente, anche a tutto schermo, in `out/grezze/` (fuori da `public/`: dati veri, da cancellare dopo la pulizia), dice la scala e avvisa se non è 2x; `--titolo` con una parte fissa (il nome del negozio), `--id` dall'elenco se due finestre si somigliano (`references/cattura.md`, §6) |
| `controlla-testo.mjs [file]` (testo da stdin) o `--immagine <png>` | modo «browser dell'utente», obbligatorio per ogni scatto: cerca email, telefoni, IBAN e codici fiscali nel testo della pagina letto con `get_page_text`, oppure (solo Mac) nella schermata grezza con il riconoscimento del testo di macOS quando `get_page_text` non vede la pagina (app incorporate nell'admin di Shopify); «DA CONTROLLARE: …» e codice 2 se ne trova (stesse ricerche di `cattura.mjs`, in `dati-personali.mjs`) |
| `fotogrammi.mjs <nome> [--scene S01,S03] [--frame 0 120 …] [--singoli] [--tag nome]` | fogli di controllo in `out/qa/<tag>/` (6 istanti per foglio) e, con `--singoli`, i fotogrammi a 1920×1080 |
| `render.mjs <nome> [--bozza] [--anche-senza-musica \| --senza-musica] [--senza-cache]` | un solo video, `<nome>.mp4`; la versione senza musica solo a richiesta (`--anche-senza-musica`: anche quella; `--senza-musica`: solo quella); render a pezzi con cache (`pezzi.mjs`); `--studio` per l'anteprima nel browser (si chiude con Ctrl+C) |
| `suoni.mjs` | non si lancia: mescola voce, musica ed effetti del piano in `public/audio/traccia.wav` (lo usano `render.mjs` e `monta-audio.mjs`) |
| `ritmo.mjs <nome> <brano>` | analisi del ritmo con librosa (`ritmo.py`, tramite `uv.mjs`); senza uv usa i bpm del catalogo, con un avviso |
| `stima.mjs <nome> [--json]` | controlla i copioni e stima minuti e crediti della voce (`tariffe.json`) |
| `scarica-audio.mjs <nome>` | scarica gli audio HeyGen di `audio/heygen.json` |
| `monta-audio.mjs <nome> [--prova]` | monta la voce e scrive `timeline.json` (con `--prova`, silenzio della durata stimata) |
| `galleria.mjs [--porta 4178] [--no-apri]` | apre la galleria delle anteprime nel browser |
| `_comune.mjs`, `chrome.mjs`, `dati-personali.mjs`, `pezzi.mjs`, `uv.mjs` | funzioni condivise degli strumenti: non si lanciano |

In errore ogni strumento scrive una riga «ERRORE: …» ed esce con codice 1: si legge il motivo, si corregge e si
rilancia. All'utente si dice cosa non va in una frase, senza l'errore grezzo.

### Galleria

`node strumenti/galleria.mjs` (in background: resta aperta finché non si ferma) apre su `http://localhost:4178` la
pagina con le anteprime animate di tutte le schede: si cerca, si filtra, si scelgono più movimenti e se ne copiano i
nomi. La prima volta scarica le anteprime (circa 300 MB): dirlo all'utente prima. Se stampa «Galleria non ancora
pubblicata», le anteprime non sono ancora disponibili: lo si dice all'utente e si sceglie dalle descrizioni, leggendo
`galleria/api/library.json` (nome, categoria, descrizione e varianti di ogni scheda) e le schede stesse; in quel caso
nessun movimento si può dire «confrontato con l'anteprima».
