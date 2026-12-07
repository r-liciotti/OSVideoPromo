# OSVideoPromo

Skill **osvideopromo** per Claude Code: fa video promozionali delle app e delle piattaforme Overside, con schermate
vere, movimenti di camera, tagli sul battito, effetti sonori e, a scelta, la voce di HeyGen. Tre modi di lavoro
(modello Ink Press, creazione autonoma, creazione insieme) più l'uso di una singola scheda di movimento. Rende MP4
1920×1080 con il motore os-engine. Versione di sviluppo.

## Installazione

In un terminale, con Claude Code già installato:

```
claude plugin marketplace add r-liciotti/OSVideoPromo
claude plugin install osvideopromo@osvideopromo
```

Poi si apre una sessione nuova di Claude Code e si chiede, per esempio, «Fammi un video promozionale di questa app».
La prima volta la skill prepara da sola una cartella di lavoro (`Documenti/VideoPromo`) con il motore, Chrome e
FFmpeg: qualche minuto, senza permessi di amministratore. Serve Node.js 23.6 o più recente; se manca, la skill ne
scarica una copia privata o spiega come installarlo.

Per aggiornare: `claude plugin marketplace update osvideopromo`, poi `claude plugin update osvideopromo@osvideopromo`.

La voce narrante usa il connettore HeyGen di Claude, collegato con l'account HeyGen dell'utente: la skill chiede
sempre l'ok prima di spendere crediti. Per catturare un'app online il login lo fa l'utente, in una finestra di
Chrome: la skill non vede e non chiede password.

## Contenuto

- `skill/osvideopromo/`: la skill (istruzioni in `SKILL.md` e `references/`, `prepara.mjs`, il modello con
  strumenti, componenti, modello Ink Press e galleria).
- `.claude-plugin/marketplace.json` e `skill/.claude-plugin/plugin.json`: i file che la rendono installabile.
- `test/`: i test (`npm test`).

Licenze: vedi `NOTICE` (codice e testi derivati da video-shotcraft, Apache 2.0: `LICENSE-video-shotcraft`).
