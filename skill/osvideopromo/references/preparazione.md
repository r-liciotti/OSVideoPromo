# Preparazione: esito di prepara.mjs e Node.js privato

## Come leggere `prepara.mjs`

`node "<skill>/prepara.mjs" --controlla` non scarica nulla: guarda lo stato della cartella di lavoro e stampa una
riga.

| Riga | Cosa vuol dire | Cosa fare |
|---|---|---|
| «Pronta.» | tutto fatto, video di prova compreso | dire all'utente «Sono pronta» e andare avanti |
| «Pronta. Da completare: …» | funziona, ma un passo facoltativo è da rifare: Chrome per la cattura online e/o l'analisi del ritmo | si va avanti; si lancia `node "<skill>/prepara.mjs"` in background, che ritenta solo quei passi |
| «Da preparare: …» | prima volta, skill o motore aggiornati, o un passo non riuscito | `node "<skill>/prepara.mjs"` **in background** (vedi sotto) |

Prima della preparazione completa si dice all'utente cosa succede e quanto ci vuole, per esempio: «Preparo gli
strumenti per fare i video: la prima volta ci vogliono alcuni minuti. Intanto guardiamo il prodotto e decidiamo come
fare il video.» Poi si lancia `node "<skill>/prepara.mjs"` in background e si va avanti con il controllo del prodotto
e le domande della fase 0. La preparazione stampa un passo per riga («… fatto», «… non disponibile», «… non
riuscito»); l'ultima riga è l'esito:

- «Pronta.», eventualmente seguita da righe «Avviso: …». Ha reso e controllato un video di prova: solo ora si dice
  «Sono pronta». Gli avvisi dicono cosa non c'è, senza bloccare:
  - Chrome con finestra non scaricato: la cattura **online** non è disponibile (la locale sì). Se serve il modo
    online, si rilancia la preparazione più tardi; se non si scarica, lo si dice all'utente;
  - analisi del ritmo non disponibile (uv o Python non si installano, per esempio su una rete aziendale):
    `strumenti/ritmo.mjs` usa i bpm annotati nel catalogo per i brani ritmati, con un avviso; i tagli sul battito
    restano possibili, meno precisi.
- «Non pronta: <motivo>. Dettagli in <file>»: si dice il motivo all'utente in una frase e cosa fare (per esempio
  controllare la connessione). Si può rilanciare: riprende dal passo non riuscito. Il file dei dettagli
  (`.osvideopromo/preparazione.log` nella cartella di lavoro) serve a Claude, non all'utente.

Niente cattura, fotogrammi o render prima di «Pronta.». Con `--cartella <dir>` si usa un'altra cartella di lavoro
(per le prove); la variabile `OSVIDEOPROMO_CARTELLA` fa lo stesso.

## Dove stanno le cose

- Cartella di lavoro: Mac `~/Documents/VideoPromo`, Windows `%USERPROFILE%\Documents\VideoPromo` (strumenti, video).
- Profilo di Chrome della cattura online (contiene l'accesso dell'utente): fuori da Documenti, che iCloud e OneDrive
  copiano sul cloud. Mac `~/Library/Application Support/OSVideoPromo/profilo-chrome`, Windows
  `%LOCALAPPDATA%\OSVideoPromo\profilo-chrome`, Linux `$XDG_DATA_HOME/OSVideoPromo/profilo-chrome`. Un vecchio
  `profilo-chrome/` nella cartella di lavoro non si usa più: lo strumento lo segnala, lo cancella l'utente.

## Node.js privato

Da leggere solo quando `node --version` non risponde oppure dà una versione sotto la 23.6.
La skill ha bisogno di Node.js per i suoi script. Se manca, se ne scarica **una copia privata** nella cartella
dell'utente: niente installazione nel sistema, niente password, niente permessi di amministratore.

All'utente si dice soltanto, per esempio: «Mi serve un componente (Node.js) che sul tuo computer non c'è: ne scarico
una copia solo per me, circa 50 MB, senza installare nulla nel sistema. Ci vuole un minuto.»

### Mac

Comandi da eseguire così come sono, in un'unica chiamata Bash (usano solo `curl`, `shasum` e `tar`, che ogni Mac ha):

```bash
set -e
ARCH=$(uname -m); [ "$ARCH" = x86_64 ] && ARCH=x64
BASE=https://nodejs.org/dist/latest-v24.x
DEST="$HOME/Library/Application Support/VideoPromo/node"
TMP=$(mktemp -d)
curl -fsSL "$BASE/SHASUMS256.txt" -o "$TMP/SHASUMS256.txt"
FILE=$(grep -o "node-v24[^ ]*-darwin-$ARCH\.tar\.gz" "$TMP/SHASUMS256.txt" | head -1)
curl -fsSL "$BASE/$FILE" -o "$TMP/$FILE"
(cd "$TMP" && grep " $FILE\$" SHASUMS256.txt | shasum -a 256 -c -)
rm -rf "$DEST" && mkdir -p "$DEST"
tar -xzf "$TMP/$FILE" -C "$DEST" --strip-components 1
rm -rf "$TMP"
"$DEST/bin/node" --version
```

Poi la preparazione si lancia con quel Node, per percorso completo (npm lo trova da solo accanto a Node):

```bash
"$HOME/Library/Application Support/VideoPromo/node/bin/node" "<cartella della skill>/prepara.mjs"
```

e da qui in avanti **ogni** script della skill si lancia allo stesso modo, con
`"$HOME/Library/Application Support/VideoPromo/node/bin/node"` al posto di `node`.

### Windows

Comandi da eseguire così come sono, con PowerShell (`powershell -NoProfile -ExecutionPolicy Bypass -Command "…"`,
oppure salvati in un file `.ps1`):

```powershell
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$base = 'https://nodejs.org/dist/latest-v24.x'
$dest = Join-Path $env:LOCALAPPDATA 'VideoPromo\node'
$tmp = Join-Path $env:TEMP ('videopromo-node-' + [guid]::NewGuid())
New-Item -ItemType Directory $tmp | Out-Null
Invoke-WebRequest "$base/SHASUMS256.txt" -OutFile "$tmp\SHASUMS256.txt" -UseBasicParsing
$riga = (Select-String -Path "$tmp\SHASUMS256.txt" -Pattern 'node-v24\S*-win-x64\.zip' | Select-Object -First 1).Line
$atteso, $file = $riga -split '\s+'
Invoke-WebRequest "$base/$file" -OutFile "$tmp\$file" -UseBasicParsing
if ((Get-FileHash "$tmp\$file" -Algorithm SHA256).Hash.ToLower() -ne $atteso) { throw 'Il file scaricato non corrisponde (SHA-256 diverso)' }
Expand-Archive "$tmp\$file" -DestinationPath $tmp
if (Test-Path $dest) { Remove-Item $dest -Recurse -Force }
New-Item -ItemType Directory (Split-Path $dest) -Force | Out-Null
Move-Item (Join-Path $tmp ($file -replace '\.zip$', '')) $dest
Remove-Item $tmp -Recurse -Force
& "$dest\node.exe" --version
```

Poi, con quel Node per percorso completo:

```powershell
& "$env:LOCALAPPDATA\VideoPromo\node\node.exe" "<cartella della skill>\prepara.mjs"
```

e così ogni script della skill, con `"$env:LOCALAPPDATA\VideoPromo\node\node.exe"` al posto di `node`.
Windows ARM non è supportato.

### Se qualcosa non va

Se uno dei comandi fallisce (rete bloccata da un proxy aziendale, SHA-256 diverso, antivirus che blocca il file),
**non** riprovare con altri metodi: guidare l'utente all'installatore ufficiale.

1. Aprire <https://nodejs.org> e scaricare la versione **LTS** (pulsante a sinistra).
2. Aprire il file scaricato e seguire i passi (sul Mac chiede la password del computer: è normale, la scrive
   l'utente nell'installatore).
3. Chiudere e riaprire Claude Code, poi ripetere la richiesta.

All'utente non si mostrano gli errori grezzi: si dice cosa non è riuscito in una frase e cosa fare.
