# creazione insieme: il percorso con le conferme

La creazione insieme serve quando l'utente vuole partecipare alle decisioni chiave di prodotto e creative del video.
Brief del prodotto, decisioni, direzione visiva, abbinamento funzioni-inquadrature e storyboard finale li conferma
l'utente; i dettagli tecnici del video li fa Claude. La creazione autonoma non legge questo file e non usa i suoi
punti di conferma.

## Indice

- 1. Brief del prodotto
- 2. Tabella richieste-decisioni
- 3. Direzione visiva
- 4. Abbinamento funzioni-inquadrature
- 5. Nomi delle schede della galleria
- 6. Conferma dello storyboard
- Valori predefiniti e salti
- Forma di ogni risposta

## 1. Brief del prodotto

Prima si guarda il progetto in sola lettura: niente codice del video, nessuna modifica al progetto, niente raccolta o
esportazione di contenuti sensibili. Si guardano tecnologie, punto d'ingresso, comando di avvio, pagine e percorsi,
componenti principali, stati delle interazioni, API, testi delle pagine, valori visivi CSS, dipendenze esterne e
rischi sui dati, e si valuta quali funzioni si possono mostrare con chiarezza da stati veri delle pagine. Nel modo
online si guarda dopo il login dell'utente (`references/cattura.md`, §3).

Si presenta una tabella del brief **già compilata da Claude**. Ogni riga dà prima un giudizio o un consiglio, poi la
sua base; non si lasciano i campi vuoti da riempire all'utente.

```text
Fase: comprensione del prodotto

| Voce | Giudizio o consiglio di Claude | Base |
|---|---|---|
| A cosa serve il progetto |  |  |
| Utenti a cui si rivolge |  |  |
| Uso del video |  |  |
| Punti di forza |  |  |
| Funzioni da mostrare |  |  |
| Pagine e stati disponibili |  |  |
| Messaggio d'apertura |  |  |
| Durata, formato, lingua |  |  |
| Musica e voce narrante |  |  |
| Cattura (locale o online) |  |  |
| Regole sui dati |  |  |
| Tratti visivi |  |  |

Da confermare:
1. Solo ciò che non si ricava dal progetto o da quello che l'utente ha già detto.
2. Per le cose che si possono consigliare ma che decide l'utente, prima «consiglio + base», poi la domanda qui.
```

Come si compila:

- ciò che si ricava da README, sorgente, percorsi, stati delle pagine, testi o stili calcolati si scrive con giudizio
  e prova, senza chiedere;
- ciò che non è certo ma si può consigliare dal progetto si scrive con il consiglio, la sua base e le opzioni su cui
  l'utente deve decidere;
- ciò che non si può giudicare si scrive «non si ricava dal materiale attuale» e va solo fra le domande;
- a ogni giro si chiedono solo 1-3 cose, quelle che pesano di più sul risultato; niente campo «grado di certezza»;
- i consigli vengono dal progetto o dalle pagine di questo prodotto, mai da risposte fisse.

Nella riga «Musica e voce narrante» stanno le decisioni della fase 0: voce sì o no (mai con Ink Press) e lingua
(predefinito l'italiano). Nella riga «Cattura»: cartella del progetto → locale, indirizzo → online.

Confermato il brief, secondo le regole sui dati si fa una **prova sicura e provvisoria dei materiali**: si prendono
solo le poche schermate o i valori che servono allo styleframe (con `cattura.mjs` e poche pagine in `cattura.json`),
niente ritagli completi, niente esportazione completa, niente materiali finali. Dati dimostrativi pubblici solo se il
brief li ha confermati; dati di clienti, personali, interni, chiavi, in tempo reale o comunque sensibili si
sostituiscono, si mascherano o si fissano prima. Ciò che l'utente ha già detto non si richiede.

## 2. Tabella richieste-decisioni

Le richieste confermate, i fatti del progetto e le scelte di esecuzione di Claude stanno in un'unica tabella che si
può seguire a ritroso. Non è una regola fissa «pubblico → stile»: ogni riga dice la base che viene da questo progetto
e dal materiale dell'utente, e Claude può consigliare scelte diverse dalle abitudini.

```text
Fase: dalle richieste alle decisioni di produzione

| Richiesta confermata | Base nel progetto o dall'utente | Cosa cambia nel lavoro | Consiglio di Claude | Da confermare |
|---|---|---|---|---|
| Uso del video |  | struttura del racconto, quantità di informazioni, invito finale |  |  |
| Pubblico e contesto |  | scene, lingua, ritmo, priorità delle funzioni |  |  |
| Punti di forza e funzioni da mostrare |  | stati delle pagine, inquadrature, testi |  |  |
| Durata, formato, lingua |  | numero di inquadrature, densità delle didascalie, composizione |  |  |
| Musica e voce |  | ritmo, pause, spazio per gli effetti, copione |  |  |
| Regole sui dati |  | cattura, dati inventati, mascherature, revisione |  |  |
| Direzione visiva |  | valori, materiali, tono delle transizioni |  |  |
```

La tabella tiene solo ciò che cambia davvero questo video. Le voci incerte restano in «Da confermare»: al massimo
1-3 domande per giro; ciò che è confermato non si richiede. Direzione visiva, abbinamento, storyboard, cattura,
suono e revisione devono poter risalire a questa tabella, che si salva nella specifica (`video/<nome>/spec.md`).

## 3. Direzione visiva

Da pagine, sorgente o stili calcolati si ricavano caratteri, colori, raggi degli angoli, densità, luce e carattere del
movimento. La direzione visiva si conferma in due giri:

1. Prima al massimo 3 direzioni scritte, ricavate da questo progetto. Per ognuna: nome, una frase di intento
   visivo, 3-5 parole chiave, caratteri, colori e materiali, carattere della camera, perché è adatta e cosa si
   perde. Ink Press va fra le candidate solo se il prodotto è davvero adatto a un aspetto di carta, di redazione o
   di racconto; non lo si mette solo perché c'è.
2. L'utente sceglie 1-2 direzioni, o lascia scegliere a Claude. Per le direzioni scelte si fa una pagina HTML/CSS
   di confronto degli styleframe: per ognuna 2-3 immagini fisse 1920×1080 (per esempio apertura del marchio,
   funzione chiave, chiusura del marchio), con le schermate vere del prodotto o i valori già ricavati, senza codice
   delle scene e senza rendere video.
3. Si fotografano gli styleframe con Chrome (script in `references/pipeline.md`, fase 1) e si mostrano affiancati:
   caratteri, colori, materiali, composizione, luce e densità. Solo dopo la conferma della direzione si passa
   all'abbinamento.

Lo styleframe conferma il linguaggio visivo fermo; non prova andature, velocità della camera o ritmo, che si giudicano
con i valori di movimento e le anteprime della galleria; se le differenze di movimento non si capiscono dalle parole
e dalle anteprime, si fa una breve prova di movimento. Se l'utente ha dato regole rigide del marchio, un video di
riferimento preciso, ha scelto Ink Press, o ha detto di lasciar scegliere a Claude e saltare la conferma visiva, lo
styleframe si salta scrivendo il motivo.

## 4. Abbinamento funzioni-inquadrature

Prima l'elenco delle funzioni, poi si scorrono le testate delle schede in
`node_modules/os-engine/catalogo/references/shots/` (uso, energia, durata consigliata, limiti). Per ogni funzione da
mostrare si consiglia una scheda principale e una di riserva:

| Funzione | Scheda principale | Riserva | Cosa deve dire l'immagine | Stato della pagina che serve |
|---|---|---|---|---|

L'utente può accettare, cambiare, togliere o lasciar decidere a Claude. Deciso l'abbinamento, si leggono per intero
le schede scelte e, dalla loro «Implementazione di riferimento», il codice esatto della demo; se nessuna scheda va
bene si può scrivere da zero, dicendo estensione e rischio di verifica. Una variante che la scheda dice «solo di
riferimento, da realizzare a mano» non si consiglia; se l'utente la chiede, la si realizza a mano e il rischio va
nella specifica.

Questa tabella non è lo storyboard e dopo la sua conferma non si comincia a produrre. Dice solo «quale funzione usa
quale grammatica di movimento»; poi si passa al §6, con ordine, durate, stati delle pagine, azioni, materiali,
didascalie, transizioni e suono.

## 5. Nomi delle schede della galleria

La galleria (`node strumenti/galleria.mjs`, vedi `SKILL.md`) è solo il posto dove l'utente guarda le anteprime
animate e sceglie: definizioni e codice delle schede sono già nella cartella di lavoro. L'utente non deve descrivere
l'animazione, basta che copi il nome.

Ricevuto un nome, nell'ordine:

1. Si legge `galleria/api/library.json`: il nome della scheda si controlla con `cards[].name`, la variante con
   `styles[].key` di quella scheda. Non si indovina per somiglianza al posto del controllo sull'indice.
2. Con la `category` della scheda si apre e si legge per intero
   `node_modules/os-engine/catalogo/references/shots/<category>/<name>.md`.
3. Dall'«Implementazione di riferimento» della scheda si arriva al TSX esatto della variante in
   `node_modules/os-engine/catalogo/demos/`; se la scheda indica solo la cartella della demo, si leggono i file
   della cartella e si sceglie dal nome esportato, dai commenti e dal significato della variante.
4. L'anteprima della variante è `styles[].media.url` (`./media/<file>.mp4`), cioè `galleria/media/<file>.mp4` dopo
   che `galleria.mjs` ha scaricato le anteprime. Nella specifica si annotano: scheda, variante, file della scheda,
   TSX esatto della demo, anteprima. Se `node strumenti/galleria.mjs` stampa «Galleria non ancora pubblicata», l'anteprima non c'è: lo si
   annota e non si dice di aver confrontato con l'anteprima.
5. Se la scheda usa componenti comuni, si prendono da `src/lib/` (o si copiano nel video per cambiarli).
6. Si tengono curve, proporzioni dei tempi, momento in cui si toglie la maschera e parametri delle «Insidie note»
   già tarati nella demo.
7. Si sostituiscono solo schermate, coordinate, testi, valori del marchio e i parametri di composizione necessari.

Dalla galleria si copiano due forme:

```text
spotlight-hero-card
shot-transitions · whip-pan
```

- Solo il nome della scheda: la variante predefinita (la prima). Se le varianti della scheda sono molto diverse,
  Claude consiglia una variante secondo le inquadrature vicine e il carattere del prodotto, dice perché e, se
  serve, la fa confermare.
- `scheda · variante`: prima di tutto la variante indicata, con il suo codice; non la si cambia di testa propria.
- Nome che non esiste: si dice che non corrisponde e si danno i nomi veri più vicini; non si inventa dal nome.
- Variante «solo di riferimento, da realizzare a mano» (lo dice la scheda): non si propone; se l'utente la chiede,
  si spiega che non c'è un codice completo da riusare, si fa secondo i parametri della scheda e l'anteprima, e il
  rischio va nella specifica.
- Variante senza anteprima: si può usare il suo codice, ma non si dice di averla confrontata con l'anteprima.

Vietato riscrivere un'animazione simile partendo solo dal significato del nome. La scheda dà il significato, il
codice della demo è la verità dei parametri. Quando l'utente sceglie più inquadrature, le si abbina alle funzioni e
si continua fino allo storyboard completo.

## 6. Conferma dello storyboard

Funzioni e inquadrature confermate diventano lo storyboard, con almeno:

```text
| # | tempo/fotogrammi | informazione | scheda | azione principale | materiale | didascalia/effetti |
```

Con la voce si aggiunge la colonna del copione e le inquadrature si raggruppano in scene S01, S02, … (vedi
`references/voce.md`): il copione si conferma insieme allo storyboard.

Si controlla che ogni inquadratura racconti un solo movimento principale, il marchio resti fermo almeno 1 s, i
movimenti di gruppo finiscano con almeno 0,5 s di fermo, non ci siano slogan ripetuti né la stessa animazione
protagonista più volte. Confermati dall'utente lo storyboard e la specifica finale, insieme sono il **via libera
alla produzione**: non si riaprono questioni di prodotto o creative già confermate, si completa solo ciò che manca
per realizzare. Allora si passa a `references/pipeline.md`: con la voce prima la fase 3V (con l'ok alla spesa), poi
la fase 4 (cattura finale: pagine intere a 2x, ritagli, `live-layout.json`), la traduzione dello storyboard in una
timeline a fotogrammi, la fase 5 (scene), la fase 6 (suono) e la fase 7 (revisione).

Brief, tabella richieste-decisioni, direzione visiva e valori, styleframe o il motivo per cui è saltato,
abbinamento, nomi e varianti delle schede, storyboard finale e regole sui dati confermati si salvano nella specifica
`video/<nome>/spec.md` (o si danno completi nella revisione finale), come base di `final-review.md`. L'agente della
revisione non deve indovinare da pezzi di chat che cosa l'utente ha confermato.

## Valori predefiniti e salti

Anche quando l'utente lascia decidere tutto a Claude, le scelte si ricavano dal prodotto: le direzioni dai valori
visivi, le inquadrature dalle funzioni chiave e dagli stati delle pagine, durata, formato e lingua dal canale, dal
numero di funzioni e dalla densità di lettura, la musica dall'energia del marchio. Solo se né il progetto né l'utente
danno indicazioni: 30-38 secondi, 1920×1080. I dati secondo il rischio del progetto: dimostrativi pubblici si
tengono, di clienti, personali o interni si inventano o si mascherano. Prima del primo render completo si mostra
comunque lo storyboard, salvo che l'utente abbia detto di non voler vedere i passaggi intermedi. La spesa della voce
vuole sempre il suo ok (`references/voce.md`).

## Forma di ogni risposta

```text
Fase:
Già confermato:
Da confermare in questo giro:
Dopo la conferma:
```
