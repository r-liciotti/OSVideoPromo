# Cattura delle schermate

Le schermate vere dell'app sono il materiale di ogni promo: la pagina intera a 2x, i ritagli degli elementi e le
coordinate (`live-layout.json`). Le fa `strumenti/cattura.mjs`, in due modi, più un terzo modo di ripiego:

- **locale**: l'utente dà la cartella del progetto. L'app gira sul computer, con dati inventati, e si cattura da
  `localhost`;
- **online**: l'utente dà un indirizzo. L'app è in rete e chiede il login: lo fa **l'utente** in una finestra di
  Chrome, poi la cattura usa lo stesso profilo senza finestra.

- **browser dell'utente** (solo Mac): l'app sta dietro un login di terzi (admin di Shopify, Google…) che rifiuta i
  browser automatici. Si scattano le finestre del Chrome vero dell'utente, già collegato (§6).

Il modo si sceglie all'inizio: cartella del progetto → locale; indirizzo → online. Se il login online viene
rifiutato (Shopify e Google rifiutano sia la finestra di `cattura.mjs --login` sia il Chrome degli strumenti di
sviluppo), si passa al browser dell'utente.

**Regola di sempre: mai dati reali di clienti nelle schermate.** Dati inventati, account dimostrativo, meglio su un
ambiente di prova. Nel dubbio, si chiede all'utente prima di usare una schermata.

## 1. La configurazione: `video/<nome>/cattura.json`

È la `CONFIG` dello script di cattura di video-shotcraft (stessi nomi) più `modo`, `login` e `sostituisci`:

```json
{
  "modo": "locale",
  "BASE": "http://localhost:3000",
  "VIEWPORT": { "width": 1920, "height": 1080, "deviceScaleFactor": 2 },
  "SETTLE_MS": 600,
  "PAGES": [
    {
      "name": "projects",
      "path": "/",
      "boxes": [{ "key": "sections", "selector": "main h2", "all": true }],
      "cutouts": [
        { "name": "nav", "selector": "header" },
        { "name": "card", "selector": "article", "all": true, "max": 12 },
        { "name": "float-search", "selector": "input", "parent": true, "omitBackground": true }
      ],
      "hideForEmptyPlate": "article"
    },
    {
      "name": "detail",
      "path": "/clienti/demo-0001",
      "boxes": [{ "key": "rows", "selector": "table tbody tr", "all": true, "max": 8 }],
      "cutouts": [],
      "interact": "() => { const t = [...document.querySelectorAll('[role=tab]')].find((e) => /Ordini/.test(e.textContent)); if (t) { t.click(); return true; } return false; }",
      "interactWaitMs": 800
    }
  ],
  "login": { "url": "/login", "pronto": "#menu-utente" },
  "sostituisci": [{ "selettore": ".nome-cliente", "testo": "Rossi Arredamenti" }]
}
```

- `BASE` + `path` di ogni pagina = indirizzo della pagina (un `path` completo `https://…` resta com'è).
- `VIEWPORT` (predefinito 1920×1080 a 2x) e `SETTLE_MS` (pausa dopo il caricamento, predefinita 600 ms) si
  possono omettere. `waitMs` di una pagina aggiunge un'attesa (dati che arrivano tardi).
- `name` della pagina: chiave in `live-layout.json` e inizio dei nomi dei file (`<name>-full.png`).
- `boxes`: solo coordinate (in `live-layout.json` → `<name>.boxes.<key>`); con `all: true` tutte quelle trovate
  (fino a `max`), altrimenti la prima.
- `cutouts`: PNG dell'elemento più coordinate (in `live-layout.json` `<name>.cutouts` è un **elenco** di
  `{ file, x, y, w, h }`, non un oggetto per nome). `all: true` → `card1.png`, `card2.png`…; `parent: true` prende il
  contenitore dell'elemento; `omitBackground: true` lo dà su fondo trasparente (elementi sospesi sopra la pagina).
- `hideForEmptyPlate`: altra schermata `<name>-empty.png` con quegli elementi nascosti (fondo per le inquadrature in
  cui volano dentro).
- `interact`: testo di una funzione eseguita nella pagina (per esempio apre una scheda); se restituisce `true`,
  dopo `interactWaitMs` si scatta `<name>-after.png`.
- `login` (solo online): `url` della pagina di accesso e `pronto`, un selettore che c'è **solo da collegati**
  (menu dell'utente, nome in alto). Deve esserci su ogni pagina catturata.
- `sostituisci`: vedi §4. Anche dentro una pagina, per le regole che valgono solo lì.
- Per il solo `--login` `PAGES` può essere vuoto: le pagine servono solo alla cattura.

Per il modello Ink Press i nomi (`projects-full`, `detail-full`, `card1`…) sono quelli di `references/inkpress.md`;
il file delle coordinate esce in `src/live-layout.json`: copiarlo in `src/aifl/live-layout.json` del modello.

## 2. Modo locale

1. Nella cartella del progetto si legge come si avvia l'app (`package.json`, README, `docker-compose`…) e la si
   avvia **con il comando del progetto**, in un terminale a parte. Gli strumenti non avviano l'app.
2. Dati: si usano quelli finti del progetto (seed, fixture, ambiente dimostrativo). Se non ci sono, se ne preparano
   di inventati ma credibili: nomi, cifre e date plausibili, mai «lorem ipsum» e mai un database vuoto. Una pagina
   vuota o con dati veri non va nel video.
3. `BASE` = indirizzo locale (`http://localhost:<porta>`); `"modo": "locale"`, niente `login`.
4. Si controlla a occhio che le pagine siano piene e in ordine, poi `node strumenti/cattura.mjs <nome>`.
5. Finito, si ferma l'app avviata.

Colori e font si leggono anche dal sorgente del progetto.

## 3. Modo online

1. `cattura.json` con `"modo": "online"`, `BASE` dell'app e `login` (`url` e `pronto`). Meglio un account
   dimostrativo con dati inventati, su un ambiente di prova.
2. `node strumenti/cattura.mjs <nome> --login`: si apre Chrome **con finestra** sulla pagina di accesso, con il
   profilo dedicato `profilo-chrome/`, fuori dalla cartella di lavoro e da Documenti (che iCloud e OneDrive
   copiano sul cloud): Mac `~/Library/Application Support/OSVideoPromo/profilo-chrome`, Windows
   `%LOCALAPPDATA%\OSVideoPromo\profilo-chrome`, Linux `$XDG_DATA_HOME/OSVideoPromo/profilo-chrome` (o
   `~/.local/share/…`). Si dice all'utente: «Fai il login nella finestra di
   Chrome che si è aperta; quando vedi l'app, ho finito io». Lo strumento aspetta fino a 10 minuti che compaia
   `pronto`, poi chiude la finestra e scrive «Accesso fatto».
3. `node strumenti/cattura.mjs <nome>`: la cattura usa lo stesso profilo, senza finestra.

**Password:** Claude non le vede, non le scrive nella pagina e **non le chiede in chat**. Se l'utente le scrive in
chat, non si usano: gli si chiede di scriverle lui nella finestra di Chrome. Lo stesso per codici di verifica e
domande di sicurezza. Il profilo (`profilo-chrome/`, compreso `sessione-osvideopromo.json` con i cookie di
sessione) contiene l'accesso dell'utente: Claude non lo apre, non lo legge e non lo copia altrove.
La cartella `profilo-chrome/` contiene l'accesso all'app: non va mai copiata, condivisa o consegnata (né nei video,
né negli archivi, né ad altre persone). Il file della sessione è leggibile solo dall'utente (0600) e si cancella quando
la sessione scade e a ogni `--login`.
Se nella cartella di lavoro c'è ancora un `profilo-chrome/` delle versioni precedenti, lo strumento lo dice in una
riga («si può cancellare»): non si usa più, e la cancella l'utente, non Claude.

Se la finestra non si apre («Chrome con finestra non trovato»), la preparazione non l'ha scaricato: si rifà
`node prepara.mjs`; se non si scarica, la cattura online non è disponibile e lo si dice all'utente.

Colori e font, nel modo online, si leggono dagli stili calcolati della pagina.

### «Accesso scaduto»

Se una pagina rimanda alla pagina di accesso, o `pronto` non compare, la cattura si ferma con
«Accesso scaduto: rifai il login con `cattura.mjs <nome> --login`» e **non salva niente** (le schermate di prima
restano com'erano). Si rifà il passo 2 (l'utente rifà il login) e poi la cattura. Se succede subito dopo un login
riuscito, `pronto` è probabilmente sbagliato (non c'è in tutte le pagine): si sceglie un selettore presente in
ogni pagina da collegati.

## 4. Sostituzioni (`sostituisci`)

Se una pagina mostra nomi, email, cifre o altri dati veri, prima dello scatto si sostituiscono nella pagina con
testi inventati: `{ "selettore": "<CSS>", "testo": "<testo inventato>" }`. Ogni elemento trovato prende il testo
nuovo (i campi di input il valore). Le regole generali valgono per tutte le pagine, quelle dentro una pagina solo lì.

- Selettori precisi (la cella del nome, non la riga intera): sostituire un contenitore cancella anche il resto.
- Testi coerenti tra le pagine (lo stesso cliente inventato ha lo stesso nome ovunque) e della stessa lunghezza
  circa, per non rompere l'impaginazione.
- **Le regole generali valgono su tutte le pagine**: una regola di posizione (`main p:nth-of-type(1)`) cambia anche
  l'elemento sbagliato di un'altra pagina. Le regole che servono a una pagina sola si mettono dentro quella pagina.
  Il rapporto (§5) conta gli elementi cambiati da ogni regola in ogni pagina: si controlla quel conteggio.
- Le sostituzioni si vedono nei fogli di controllo del video: si dice all'utente quali sono.

## 5. Il rapporto: `out/qa/cattura.md`

Dopo ogni cattura riuscita: le immagini prodotte, le **sostituzioni** (pagina, regola, elementi cambiati) e i
**dati personali rimasti** nel testo visibile (dopo le
sostituzioni): email, telefoni italiani, IBAN, codici fiscali, con pagina, schermata e tipo, segnati
«da controllare». Il dato è scritto solo in parte. La cattura non si blocca: si legge il rapporto e

- se il dato è inventato (account dimostrativo), va bene, lo si dice all'utente;
- se è vero o non si sa, si aggiunge una regola in `sostituisci` e si rifà la cattura; nel dubbio si chiede
  all'utente prima di usare la schermata.

Nomi di persone, indirizzi e importi non si riconoscono da soli: si guardano le schermate, sempre.

## 6. Browser dell'utente (app dietro un login di terzi, solo Mac)

Per le app che si aprono solo dopo un login di terzi (admin di Shopify, account Google…): questi servizi rifiutano
l'accesso dai browser automatici, cioè sia Chrome for Testing di `cattura.mjs --login` sia il Chrome degli strumenti
di sviluppo. Allora si usa il Chrome vero dell'utente, dove è già collegato, e si scattano le sue finestre.

**Solo Mac, per ora.** Su Windows lo si dice all'utente e si usano le schermate fatte da lui (a finestra intera, su
uno schermo ad alta risoluzione), con il controllo dei dati personali del punto 4 e la pulizia e il mascheramento dei punti 7-8.

1. **Chrome dell'utente con Claude in Chrome.** Claude guida il Chrome dell'utente con l'estensione Claude in Chrome
   (strumenti `mcp__claude-in-chrome__*`): apre le pagine, sceglie le schede dell'app. Il login lo ha già fatto
   l'utente; Claude non vede e non chiede password.
2. **Schermo Retina.** L'utente sposta la finestra di Chrome sullo schermo Retina del Mac. Si controlla con
   JavaScript nella pagina: `devicePixelRatio === 2`. Con 1 le schermate escono a metà risoluzione.
3. **Lo scatto.** `node strumenti/finestra.mjs <nome> --titolo "<parte del titolo della scheda>" --file
   <nn-nome>.png`: trova la finestra di Chrome con quel titolo (script Swift con `CGWindowListCopyWindowInfo`),
   la scatta con `screencapture -x -o -l <id>` in `video/<nome>/out/grezze/` (fuori da `public/`, che entra nel
   video: le grezze hanno i dati veri), stampa le misure e avvisa
   «schermo non Retina» se la scala non è 2x. Su un MacBook 1792×1120 la finestra intera esce a 3584×2240 anche se
   Chrome non è davanti, e anche a tutto schermo (in un suo Spazio di macOS). `node strumenti/finestra.mjs --elenco`
   mostra le finestre di Chrome con id e titolo. Il terminale deve avere il permesso «Registrazione schermo» (senza,
   i titoli sono vuoti). **Il titolo della scheda cambia con la pagina** («Negozio · Suggestio · Shopify» →
   «Negozio · Personalizzazione · Shopify»): per `--titolo` si usa una parte fissa, come il nome del negozio. Se due
   finestre la contengono (lo stesso negozio aperto in un'altra finestra), lo strumento si ferma e le elenca: si
   scatta con `--id <numero>` preso dall'elenco al posto di `--titolo`.
4. **Controllo dei dati personali, obbligatorio prima di ogni scatto.** Qui le schermate non passano da
   `cattura.mjs`, che cerca da sola i dati personali: lo si fa a mano, ogni volta. Si legge il testo della pagina
   con Claude in Chrome (`get_page_text`) e lo si passa, senza salvarlo in un file, a
   `node strumenti/controlla-testo.mjs <<'FINE_TESTO'` … `FINE_TESTO` (stesse ricerche di `cattura.mjs`: email,
   telefoni, IBAN, codici fiscali). Con «Nessun dato personale trovato.» si scatta; con righe «DA CONTROLLARE: …»
   (codice 2) si cambia pagina o stato, oppure si toglie quella zona con il ritaglio o il mascheramento del punto 8.
   **Se `get_page_text` non vede la pagina** («No text content found»: succede con le app incorporate nell'admin di
   Shopify, che stanno in un riquadro di un altro dominio), si scatta e si controlla la schermata grezza appena fatta
   con `node strumenti/controlla-testo.mjs --immagine video/<nome>/out/grezze/<file>.png` (riconoscimento del testo
   di macOS, sul computer): stesse ricerche, stessa uscita; con «DA CONTROLLARE» la zona si toglie con il ritaglio o
   il mascheramento.
   L'esito di ogni pagina (pulita, oppure cosa è stato trovato e come è stato tolto) si annota in `spec.md`.
   Il controllo legge solo il testo: nomi di persone, indirizzi e immagini restano da guardare a occhio.
5. **Mouse fuori dalla pagina** prima di ogni scatto: si porta il puntatore in una zona vuota (fuori dalla finestra
   o su un margine), altrimenti il cursore resta nella schermata.
   Il puntatore di Claude in Chrome (una freccia arancione disegnata nella pagina) resta dove si è fermato: con
   l'azione `hover` lo si porta su una zona che il ritaglio toglierà (per esempio la barra laterale di Shopify).
6. **Una pagina, uno stato, uno scatto.** Si nomina il file con un numero e ciò che mostra davvero
   (`03-domande.png`). Prima di scrivere le didascalie si guarda ogni schermata: un nome può essere sbagliato (una
   cattura chiamata «Retrò» mostrava il template Bold).
7. **Pulizia degli elementi dell'estensione.** Ogni schermata porta:
   - il **bordo arancione** intorno alla pagina, con un alone che entra di circa 85 px CSS;
   - il riquadro **«Claude sta lavorando qui»** in alto al centro;
   - la barra **«"Claude" ha iniziato il debug del browser»** sotto la barra degli indirizzi (con la finestra a tutto
     schermo, in alto). Compare al primo comando che usa il debug, spesso **dopo** il primo scatto, e sposta in basso
     tutta la pagina: prima di ritagliare si controlla che ci sia (o non ci sia) in tutte le schermate, e quelle
     diverse si rifanno, così il ritaglio resta uno solo.

   Si tolgono con **un ritaglio uguale per tutte le schermate** (per esempio x 220-1720, y 120-1020 in px CSS, cioè
   il doppio in pixel), che toglie anche le barre di Shopify e il titolo della finestra; oppure si copre la zona con
   il colore del fondo. Lo stesso ritaglio per tutte tiene coerenti le inquadrature. Le schermate pulite vanno in
   `public/textures/live/`; quelle grezze (in `out/grezze/`) non si consegnano e si cancellano appena le pulite
   sono pronte e controllate. Il ritaglio lo fa uno script
   Node del video con l'FFmpeg di os-engine (`crop`, `drawbox`; non c'è `boxblur`, c'è `gblur`), da poter rifare.
8. **Mascheramento dei dati.** Nome del negozio, etichette di prova («TEST…», «Proviamo»), ordini, dati personali:
   si **taglia fuori** la zona con il ritaglio o si inquadra una parte della pagina che non li contiene. La sfocatura
   è l'ultima scelta: nel video si legge come una macchia, cioè come censura. Si annota in `spec.md` ogni dato
   tolto e come.
9. **Mai salvare modifiche nell'app.** Per mostrare uno stato (un tema, un'anteprima) si usa l'anteprima e poi si
   annulla: niente «Salva», niente pubblicazioni, niente dati nuovi nel negozio dell'utente.
10. **Niente `live-layout.json`.** Le coordinate degli elementi (riquadri, punti d'arrivo, ritagli) si misurano sulle
   PNG pulite (in pixel, poi diviso 2 per le coordinate CSS) e si scrivono in `spec.md` o in un file del video.
