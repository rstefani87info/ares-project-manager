# Stili di sviluppo applicati @ares/project-manager

## Standard di programmazione

- Package **ESM puro** (`"type": "module"`), entrypoint unico `index.js` che funge sia da CLI (`#!/usr/bin/env node`) sia da libreria.
- CLI basata su **yargs** con sottocomandi gerarchici e flag documentati; `help`/`alias -h` e `.strict()` abilitati.
- Funzioni pure e testabili; il motore temporale è importato da `@ares/core/time-mapping.js` (nessuna duplicazione).
- Output sia umano sia strutturato (`--json`) per ogni comando.
- Naming coerente con la convenzione Fase 1: `projects`, `tasks` (con `tasks.metadata` per le chiavi di pianificazione), `job_runs.started_at|completed_at|duration_ms`.

## Contratto directory / file

```text
project-manager/
├── .ares/
│   ├── context/          # Contestualizzazione (manuale)
│   ├── docs/             # Documentazione (manuale)
│   └── tasks/            # Ticket/note (manuale)
├── .git/
├── index.js              # CLI + libreria (manuale)
├── .gitignore
├── README.md             # Manuale
├── package.json          # Manuale/autogenerato da yarn
└── node_modules/         # (installato) GENERATO

# output prodotto dalla CLI (non versionato, GENERATO a runtime):
# .ares/gantt/<progetto>-gantt.{mmd|json|txt}
```

## Distinzione GENERATO vs MANUALE

**Generato automaticamente (non versionare/rigenerare a mano):**

- `node_modules/` e lockfile di Yarn (a livello workspace).
- La cartella `.ares/gantt/` e i file `*-gantt.{mmd,json,txt}` prodotti dai comandi `gantt build` (default output).
- Eventuali `dist`/`build`/`coverage`/`*.tgz` quando presenti.

**Manuale (scritto a mano, NON rigenerare/sovrascrivere):**

- `index.js` (intera implementazione CLI/API)
- `README.md`, `.gitignore`, `package.json` (iniziale)
- la mappa dei file non è gestita da un tool di generazione: i dataset `projects.json` / `tasks.json` / `job_runs.json` sono editoriali (nei `--datasets-dir`)
- intera sottocartella `.ares/` (docs, context, tasks)
