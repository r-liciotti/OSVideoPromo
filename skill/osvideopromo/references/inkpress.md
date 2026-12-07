# Modello Ink Press: promo carta e inchiostro (36,2 s)

Derivato dal template «Ink Press» di video-shotcraft (`TEMPLATE.md` e `THEMES.md`, tradotti e adattati a os-engine;
vedi `NOTICE`). È un promo completo e già collaudato da usare come modello «quasi identico»: si sostituiscono le
schermate con quelle dell'app Overside e si adatta inquadratura per inquadratura seguendo questa guida, per avere un
video della stessa qualità.

- Formato: 1920×1080 a 30 fps, 1085 fotogrammi (36,2 s) come il template originale: `piano.json` «durataFrame»:
  1085 (fotogrammi esatti; vale più di «durata» in secondi).
- Solo effetti sonori, niente musica e niente voce. Il modello **non prevede la voce**: `nuovo-video --modello
  inkpress --voce` rifiuta e propone la creazione autonoma o insieme.
- Stile: carta e inchiostro ambra (fondo carta `#f2eee6`, testo inchiostro, grandi titoli con grazie, accento ambra).
- Creazione: `node strumenti/nuovo-video.mjs <nome> --modello inkpress` copia il modello in `video/<nome>/`.
- Anteprima: `node strumenti/render.mjs <nome> --studio`; render: `node strumenti/render.mjs <nome>` (in bozza a
  metà risoluzione con `--bozza`).
- Fotogrammi di controllo: `node strumenti/fotogrammi.mjs <nome> --frame 150 --singoli`.

## Cosa c'è in `video/<nome>/`

| File | A cosa serve |
|------|--------------|
| `piano.json` | durata (`durataFrame`: 1085) ed `effetti`: i 32 effetti sonori fissati ai fotogrammi (`id`, `frame`, `volume`, `durata` in fotogrammi) |
| `src/Video.tsx` | il video intero (`export const Video`): tema e colori (`TEMA`, `COLORI`), poi `aifl/Main.tsx` |
| `src/aifl/Main.tsx` | la sequenza delle inquadrature (`AIFL_SHOTS`), i testi dei cartelli, le didascalie, i lampi |
| `src/aifl/live/Scene*.tsx`, `PaperTitleCard.tsx`, `Caption.tsx`, `FlashCut.tsx`, `DigitRoll.tsx` | le scene e i componenti |
| `src/aifl/live/PageCam.tsx` | la camera 2.5D sulle pagine |
| `src/aifl/live-layout.json` | le coordinate degli elementi nelle pagine |
| `src/themes/` | i temi di colore (`palettes.json`) e le pagine dimostrative ridisegnabili (`palette-assets.json`) |
| `public/textures/live/*.png` | schermate della pagina intera a 2x, ritagli degli elementi, scheda in alta risoluzione a 4x |

Gli effetti sonori non stanno in `public/`: `render.mjs` li prende dal catalogo di os-engine o da
`suoni-extra.json` (scaricati al primo uso) e li mescola nella traccia `public/audio/traccia.wav` (`montaTraccia`
di `strumenti/suoni.mjs`). I volumi stanno solo nel piano: `<Audio volume>` con os-engine non ha effetto.

## 1. Struttura del video (`AIFL_SHOTS` in `src/aifl/Main.tsx`)

Andamento dell'energia: apertura del marchio (bassa) → tre parti di funzioni alternate a cartelli di respiro
(medio-alta / bassa) → chiusura con l'assemblaggio, il picco di tutto il video. I due momenti del marchio (apertura e
chiusura), una volta completi, restano fermi un secondo intero.

| # | Fotogrammi | Durata | File della scena | Contenuto | Scheda di movimento |
|---|-----------|--------|------------------|-----------|---------------------|
| 1 | 0–220 | 7,3 s | `live/SceneOpen.tsx` | linea d'inchiostro + marchio impresso → pannello intero → riflettore sulla scheda protagonista (si solleva, fascio di luce, torna al suo posto) | brand-ink-open / spotlight-hero-card |
| 2 | 220–275 | 1,8 s | `PaperTitleCard.tsx` | cartello ① «All your team's research, one place to go.» | paper-title-card |
| 3 | 275–465 | 6,3 s | `live/SceneFlyIn.tsx` | primo piano del mazzo in orbita → schede distribuite nella griglia → scorrimento → ricerca digitata → filtro → clic e avvicinamento | deck-deal-flyin / type-and-filter |
| 4 | 465–565 | 3,3 s | `live/SceneDetail.tsx` | macro sulla pagina di dettaglio, le righe si incastrano una per una | row-embed |
| 5 | 565–620 | 1,8 s | `PaperTitleCard.tsx` | cartello ② «Paper Radar…» (con numero che rotola, `DigitRoll`) | paper-title-card |
| 6 | 620–725 | 3,5 s | `live/ScenePapers.tsx` | radar degli articoli: le schede si impilano + contatore che si ferma | list-stack-press |
| 7 | 725–775 | 1,7 s | `PaperTitleCard.tsx` | cartello ③ «Every project, linked to your weekly report.» | paper-title-card |
| 8 | 775–885 | 3,7 s | `live/SceneWbr.tsx` | il rapporto settimanale «si scrive da solo» + le settimane passate entrano nella colonna | document-typewriter-reveal |
| 9 | 885–940 | 1,8 s | `PaperTitleCard.tsx` | cartello ④ «The whole team, on the same page.» | paper-title-card |
| 10 | 940–1085 | 4,8 s | `live/SceneOutroLive.tsx` | sfocatura → foto di gruppo degli elementi → marchio impresso (riser → impatto → sparkle) → pausa | outro-group-photo-launch |

Le schede di movimento citate stanno nel catalogo di os-engine (`node_modules/os-engine/catalogo/`).

Livelli sovrapposti, tutti dichiarati in `Main.tsx`:

- **`TITLE_CARDS`**: i testi dei quattro cartelli (`*parola*` = parola d'accento in corsivo ambra, letta da
  `parseWords`); il cartello 2 ha un sottotitolo con un numero che rotola.
- **`CAPTIONS`**: 6 didascalie di narrazione nella striscia in basso (fotogrammi assoluti), solo sopra le parti di
  funzioni, non sui cartelli né sulla chiusura.
- **`FLASH_CUTS` / `FlashCut`**: 4 lampi bianco caldo, `from = taglio − 5`, 5 fotogrammi per lato del taglio.
- **Effetti sonori**: in `piano.json`, 32 voci `{ id, frame, volume, durata }`. La tastiera, un campione lungo, si
  taglia secondo il contesto (`durata` 24 fotogrammi per la ricerca, 44 sotto il rapporto); gli altri a 90
  fotogrammi (3 s), come nel template.

## 2. Componenti di base

| File | A cosa serve | Punti chiave |
|------|--------------|--------------|
| `live/Scene*.tsx` · `PaperTitleCard` · `Caption` | ogni scena esporta i suoi `*_DEFAULTS` (testi, dimensioni, colori) e li legge come props con valori predefiniti | per cambiare prodotto si cambiano prima i DEFAULTS, non i valori sparsi nel codice; i colori sono la resa sRGB dei colori oklch originali (inchiostro `#13110f` · ambra `#955905` · grigio inchiostro `#65635f` · ambra scuro `#ae6700`) |
| `live/PageCam.tsx` | camera 2.5D sulle pagine: la base di ogni inquadratura di una pagina vera | schermata della pagina intera + chiavi `{frame,cx,cy,zoom,rotX/Y/Z,persp}` interpolate; i figli si posizionano in px CSS della pagina (stesso sistema di `live-layout.json`); **il 3D ingrandisce con `zoom` CSS sul layout** (una scala di transform rimpicciolirebbe prima e poi ingrandirebbe, con testo sfocato); fascia facoltativa di sfocatura in alto (profondità di campo) |
| `PaperTitleCard.tsx` | cartello di respiro | grandi parole con grazie che entrano una alla volta, la parola d'accento in ambra; può avere un numero `DigitRoll` |
| `FlashCut.tsx` | lampo bianco caldo | copre solo i 10 fotogrammi a cavallo di un taglio netto, non è una luce decorativa |
| `Caption.tsx` | narrazione nella striscia in basso | testo piccolo a spaziatura fissa con lettere distanziate, entra e esce con una leggera spinta |
| `DigitRoll.tsx` | cifre che rotolano come un contachilometri | si fermano cifra per cifra |
| `live-layout.json` | coordinate degli elementi | ogni elemento `{x,y,w,h}` (px CSS della pagina intera) + `pageH` di ogni pagina; le scene lo leggono per decidere dove atterrano i voli, dove stanno le maschere |

## 3. Materiali (`public/`)

- `textures/live/*.png` (in italiano, rigenerate dalle pagine dimostrative: vedi §6 «Lingua»): schermate a 2x della pagina intera (`projects-full`, `detail-full`, `papers-full`,
  `wbr-full`), ritagli degli elementi (`card1`–`card10`, `paper1`–`paper5`, `float-*`, `nav`), pannello vuoto
  (`projects-empty`), scheda in primo piano ad alta risoluzione (`card4-hires`, catturata a parte a 4x).
- Gli effetti sonori non stanno qui (vedi sopra e §7).

> Le schermate del modello vengono da uno strumento di gestione della ricerca **fittizio** (dati dimostrativi
> inventati: «AI Foundation Lab»). Prima di consegnare un video vanno sostituite tutte con le schermate dell'app
> Overside.

## 4. Come adattarlo a un'app (la strada più breve che tiene la qualità)

1. **Cattura dei materiali** (vedi `references/cattura.md`): dall'app si ottengono i tre pezzi, cioè le
   schermate a 2x della pagina intera, i ritagli degli elementi su fondo trasparente e il file delle coordinate.
   Con gli stessi nomi del modello (`projects-full`, `detail-full`, …) si sovrascrive `public/textures/live/`.
2. **Coordinate**: il nuovo file sostituisce `src/aifl/live-layout.json`. Tutte le posizioni di arrivo dei voli,
   delle maschere e degli elementi sospesi si leggono da lì: cambiate le coordinate, l'animazione le segue.
3. **Adattare inquadratura per inquadratura** (nell'ordine della tabella del §1):
   - per ogni inquadratura **prima si legge la scheda di movimento e il codice della scena**, poi si cambia;
   - da cambiare: le chiavi di `PageCam` (`cx`/`cy`/`zoom` secondo la composizione delle pagine nuove), i nomi
     dei ritagli, il numero di schede e il giro dei posti, i testi;
   - da **non** toccare: le curve di andatura, le proporzioni delle durate, le pause, la struttura degli effetti
     fissati ai fotogrammi. Lì sta la qualità: cambiarli vuol dire rifare la taratura.
4. **Testi**: `TITLE_CARDS` (cartelli, `*parola*` per l'accento), `CAPTIONS`, nome e motto della chiusura
   (`SCENE_OUTRO_DEFAULTS`) e dell'apertura (`SCENE_OPEN_DEFAULTS`).
5. **Controllo**: dopo ogni inquadratura `node strumenti/fotogrammi.mjs <nome> --frame …` (per ogni inquadratura
   almeno tre istanti: entrata, picco dell'azione, dopo l'assestamento); alla fine il render intero e una
   rivista dei fotogrammi.
6. **Cambiare la durata**: aggiungendo o togliendo inquadrature si spostano tutti i `from` di `AIFL_SHOTS` (è
   l'unica fonte dei tempi) e insieme i fotogrammi assoluti di `CAPTIONS`, dei lampi e degli `effetti` del piano,
   poi si aggiorna `durataFrame` in `piano.json` (somma delle durate di `AIFL_SHOTS`, cioè `AIFL_TOTAL`). Meglio fissare prima la nuova sequenza e solo dopo gli effetti (ogni
   spostamento dell'immagine sposta tutta la tabella degli effetti).

## 5. Qualità (requisiti per un video «quasi identico»)

- Il testo in 3D o ingrandito deve restare nitido: texture a 2x della pagina intera + `zoom` di `PageCam` sul
  layout + gli elementi in primo piano catturati a parte a 4x. Tutti e tre.
- Dopo l'assestamento si respira: marchio fermo ≥ 30 fotogrammi, movimenti a gruppi con ≥ 15 fotogrammi fermi alla
  fine.
- Un tipo di animazione è protagonista una volta sola in tutto il video.
- Gli elementi in volo atterrano nei posti veri della pagina (coordinate di `live-layout.json`), non nel vuoto.
- Effetti sonori dal vocabolario del cinema (whoosh, impatto, riser, sparkle, transizione), niente suoni da
  videogioco; la chiusura è sempre riser → impatto → sparkle.
- Se si aggiunge una musica (`piano.json` «musica»), `render.mjs` fa un solo video, con la musica. La versione
  senza musica (con gli effetti) solo se l'utente la chiede: `render.mjs <nome> --anche-senza-musica`.
- Render deterministico: niente `Math.random` né `Date.now`, ogni pseudo-casualità con un seme fisso.

## 6. Temi di colore

In `src/Video.tsx`:

- `TEMA`: `'ink-press'` (predefinito: le schermate PNG, senza ricolorazione) oppure uno dei temi di
  `src/themes/palettes.json`: `modern-light` (Modern Light), `midnight` (Midnight), `solar-pop` (Sage),
  `coral-burst` (Coral), `color-play` (Iris), `deep-ocean` (Deep Ocean), `obsidian-violet` (Obsidian Violet),
  `vintage-kraft` (Vintage Kraft). Un nome sconosciuto torna a Ink Press.
- `COLORI`: con un tema diverso da Ink Press sostituisce singoli colori, in esadecimale `#rrggbb`: `page`
  (sfondo), `surface` (superficie delle schede), `field` (riempimento tenue), `text`, `muted` (testo secondario),
  `accent`, `border`. I valori non validi si scartano. Esempio: `{ accent: '#2459ad', surface: '#e1ecff' }`.

Come funziona:

- Ink Press usa le schermate PNG di `public/textures/live/` e non si ricolora. Gli altri temi ricolorano sia il video sia le
  pagine dimostrative.
- I temi modificabili tengono il titolo della settimana nella fascia dell'intestazione del rapporto e usano
  didascalie compatte da 36 px vicino al fondo.
- `palettes.json` definisce i sette colori di ogni tema; per aggiungere un tema si aggiunge lì.
- `palette-assets.json` contiene cinque pagine dimostrative serializzate e 27 ritagli. Le pagine si disegnano come
  SVG con `foreignObject` e variabili di colore validate, uguali in anteprima e nel render, con una cache limitata.
  Nessuna cattura e nessun filtro sui pixel. Le schermate di un'altra app vanno comunque adattate a parte.
- Lo script che rigenera `palette-assets.json` (richiede Playwright) non è stato copiato: il file compilato resta
  com'è. Le pagine dimostrative descrivono uno spazio di ricerca fittizio, non un servizio vero.

Lingua delle scritte a schermo:

- Le scritte che il template aveva in cinese sono tradotte in italiano: le pagine dimostrative di
  `palette-assets.json` (quindi tutte le pagine dei temi modificabili) e le settimane passate che entrano nella
  colonna del rapporto (`SCENE_WBR_DEFAULTS.pastWeeks` in `SceneWbr.tsx`: «2026 · settimana 27|3 lug|…»). Le
  traduzioni hanno lunghezza simile all'originale: le righe del rapporto vanno a capo negli stessi punti, così le
  maschere di `live-layout.json` restano allineate.
- Con il tema **ink-press** le schermate PNG di `public/textures/live/` sono rigenerate dalle stesse pagine
  italiane, con i colori della carta presi dalle schermate originali (che erano in cinese, di uno strumento interno
  non disponibile): `node sviluppo/inkpress-texture.mjs` nel repository di OSVideoPromo (Chrome, viewport 1920, 2x,
  `card4-hires` 4x, ritagli = `clips` di `palette-assets.json`, stile in `sviluppo/inkpress-texture.css`). Stesse
  dimensioni e posizioni degli originali: schede, righe, blocchi del rapporto e articoli cadono sulle coordinate di
  `live-layout.json`. Differenze rispetto agli originali: il contenuto è quello della ricostruzione (es. «In corso»
  al posto di «1 mese fa», «Area» al posto di «Cliente», righe degli esperimenti più alte), il marchio usa un font
  con grazie di sistema. Nel video Overside vanno comunque sostituite con le schermate dell'app (vedi
  `references/cattura.md`).
- I testi dei cartelli e delle didascalie (`Main.tsx`) sono in inglese come nel template.

## 7. Effetti sonori: da dove vengono

Gli 11 file audio del template non sono copiati. Ogni effetto è stato cercato su Mixkit (Mixkit Sound Effects
Free License) e riconosciuto dallo SHA-256 del file di anteprima, identico byte per byte a quello del template:

| File del template | Id usato in `piano.json` | Dove sta | Mixkit |
|---|---|---|---|
| `click-camera.mp3` | `sfx/camera/click-camera` | catalogo os-engine | 1133 «Camera shutter click» |
| `impact-cine.mp3` | `sfx/impact/impact-deep-whoosh` | catalogo os-engine | 1143 «Cinematic whoosh deep impact» |
| `swoosh-quick.mp3` | `sfx/transition/swoosh-quick` | catalogo os-engine | 166 «Fast small sweep transition» |
| `transition-snap.mp3` | `sfx/transition/transition-snap` | catalogo os-engine | 3115 «Fast transitions swoosh» |
| `transition-soft.mp3` | `sfx/transition/transition-soft` | catalogo os-engine | 2608 «Air zoom vacuum» |
| `whoosh-fast.mp3` | `sfx/transition/whoosh-fast` | catalogo os-engine | 1490 «Fast whoosh transition» |
| `keyboard.mp3` | `sfx/text/keyboard-typing` | `suoni-extra.json` | 2531 «Typing on a laptop keyboard» |
| `pop.mp3` | `sfx/ui/pop-long` | `suoni-extra.json` | 2358 «Long pop» |
| `riser-cine.mp3` | `sfx/riser/riser-cine` | `suoni-extra.json` | 1287 «Cinematic laser gun thunder» |
| `sparkle.mp3` | `sfx/light/sparkle-fairy` | `suoni-extra.json` | 869 «Fairy sparkle whoosh» |
| `whoosh-big.mp3` | `sfx/transition/whoosh-big` | `suoni-extra.json` | 1489 «Air woosh» |

Nessuna sostituzione: tutti e 11 gli effetti sono quelli originali.

Differenze di suono rispetto al template: i volumi sono gli stessi (lineari), ma la traccia passa per il
limitatore del mix (`VOLUMI.limite` di `suoni.mjs`), che nel template non c'era.
