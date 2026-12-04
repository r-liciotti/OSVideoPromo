# OSVideoPromo

Skill **osvideopromo** per Claude Code: fa video promozionali delle app e delle piattaforme Overside, con schermate
vere, movimenti di camera, musica e, a scelta, la voce di HeyGen. Versione di sviluppo.

## Installazione

In un terminale, con Claude Code già installato:

```
claude plugin marketplace add r-liciotti/OSVideoPromo
claude plugin install osvideopromo@osvideopromo
```

Poi si apre una sessione nuova di Claude Code e si chiede, per esempio, «Fammi un video promozionale di questa app».
Serve Node.js. I video si rendono con os-engine, che la skill prepara sul computer.

## Contenuto

- `skill/osvideopromo/`: la skill.
- `.claude-plugin/marketplace.json` e `skill/.claude-plugin/plugin.json`: i file che la rendono installabile.
- `test/`: i test (`npm test`).

Licenze: vedi `NOTICE` (codice derivato da video-shotcraft, Apache 2.0: `LICENSE-video-shotcraft`).
