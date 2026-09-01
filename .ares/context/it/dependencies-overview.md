# Dipendenze @ares/project-manager

## Dipendenze aReS (@ares/*) dichiarate

- **`@ares/core`** — usato come fonte del motore temporale: importa `normalizeTrackItems`, `groupIntoTracks`, `sortByStart`, `detectTrackConflicts`, `findGaps`, `getTimelineBounds`, `summarizeTimeline`, `formatDuration`, `coerceStartEndDuration` da `@ares/core/time-mapping.js`. È il cuore dell'algebra della timeline.
- **`@ares/core-dev`** — dipendenza dichiarata per il ciclo di sviluppo del datasource/planning (build, conf, migrazioni) del runtime aReS.
- **`@ares/datasource-mysql`** — collegamento al datasource MySQL `maintenance` (entità `projects`/`tasks`/`job_runs`), uno dei tre livelli di persistenza.
- **`@ares/files`** — utilità file oggi dichiarate (componente della toolchain di persistenza/lettura dati).
- **`@ares/scd`** — toolchain standard di sviluppo aReS (orchestrazione comandi, formattazione, convenzioni).
- **`@ares/web`** — integrazione web/HTTP del runtime aReS (dipendenza dichiarata per l'esposizione del modulo).

Dipendenza esterna notevole: **`yargs`** (^17) per la creazione della CLI con sottocomandi.

## Chi dipende da questo modulo

Dall'analisi delle `package.json` del workspace, **nessun altro modulo `@ares/*` dichiara oggi una dipendenza** da `@ares/project-manager`: il modulo è consumato a livello di applicazioni/CLI più che da altri moduli interni al monorepo.
