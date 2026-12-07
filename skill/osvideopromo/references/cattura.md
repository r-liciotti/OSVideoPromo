# Cattura delle schermate

Le schermate vere dell'app sono il materiale di ogni promo: la pagina intera a 2x, i ritagli degli elementi e le
coordinate (`live-layout.json`). Le fa `strumenti/cattura.mjs`, in due modi:

- **locale**: l'utente dà la cartella del progetto. L'app gira sul computer, con dati inventati, e si cattura da
  `localhost`;
- **online**: l'utente dà un indirizzo. L'app è in rete e chiede il login: lo fa **l'utente** in una finestra di
  Chrome, poi la cattura usa lo stesso profilo senza finestra.

Il modo si sceglie all'inizio: cartella del progetto → locale; indirizzo → online.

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
- `cutouts`: PNG dell'elemento più coordinate. `all: true` → `card1.png`, `card2.png`…; `parent: true` prende il
  contenitore dell'elemento; `omitBackground: true` lo dà su fondo trasparente (elementi sospesi sopra la pagina).
- `hideForEmptyPlate`: altra schermata `<name>-empty.png` con quegli elementi nascosti (fondo per le inquadrature in
  cui volano dentro).
- `interact`: testo di una funzione eseguita nella pagina (per esempio apre una scheda); se restituisce `true`,
  dopo `interactWaitMs` si scatta `<name>-after.png`.
- `login` (solo online): `url` della pagina di accesso e `pronto`, un selettore che c'è **solo da collegati**
  (menu dell'utente, nome in alto). Deve esserci su ogni pagina catturata.
- `sostituisci`: vedi §4. Anche dentro una pagina, per le regole che valgono solo lì.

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
   profilo dedicato `<cartella di lavoro>/profilo-chrome/`. Si dice all'utente: «Fai il login nella finestra di
   Chrome che si è aperta; quando vedi l'app, ho finito io». Lo strumento aspetta fino a 10 minuti che compaia
   `pronto`, poi chiude la finestra e scrive «Accesso fatto».
3. `node strumenti/cattura.mjs <nome>`: la cattura usa lo stesso profilo, senza finestra.

**Password:** Claude non le vede, non le scrive nella pagina e **non le chiede in chat**. Se l'utente le scrive in
chat, non si usano: gli si chiede di scriverle lui nella finestra di Chrome. Lo stesso per codici di verifica e
domande di sicurezza. Il profilo (`profilo-chrome/`, compreso `sessione-osvideopromo.json` con i cookie di
sessione) contiene l'accesso dell'utente: Claude non lo apre, non lo legge e non lo copia altrove.
La cartella `profilo-chrome/` contiene l'accesso all'app: non va mai copiata, condivisa o consegnata (né nei video,
né negli archivi, né ad altre persone).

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
- Le sostituzioni si vedono nei fogli di controllo del video: si dice all'utente quali sono.

## 5. Il rapporto: `out/qa/cattura.md`

Dopo ogni cattura riuscita: le immagini prodotte e i **dati personali rimasti** nel testo visibile (dopo le
sostituzioni): email, telefoni italiani, IBAN, codici fiscali, con pagina, schermata e tipo, segnati
«da controllare». Il dato è scritto solo in parte. La cattura non si blocca: si legge il rapporto e

- se il dato è inventato (account dimostrativo), va bene, lo si dice all'utente;
- se è vero o non si sa, si aggiunge una regola in `sostituisci` e si rifà la cattura; nel dubbio si chiede
  all'utente prima di usare la schermata.

Nomi di persone, indirizzi e importi non si riconoscono da soli: si guardano le schermate, sempre.
