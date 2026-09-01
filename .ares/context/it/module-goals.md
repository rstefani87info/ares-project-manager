# Obiettivi del modulo @ares/project-manager

## Introduzione

`@ares/project-manager` è il modulo di **planning persistente e Gantt** del runtime aReS. Collega le sei entità del datasource `maintenance` (`projects`, `tasks`, `job_definitions`, `job_runs`, `artifacts`, `logs`) in una timeline multi-traccia, con validazione automatica di conflitti, gap e critical path.

Il motore delle timeline è delegato alle **funzioni pure** di `@ares/core/time-mapping.js` (normalizzazione, ordinamento, raggruppamento per traccia, bounds e issues) senza dipendere dal database. Il modulo espone sia una CLI sia un set di API di libreria.

## Obiettivi

- Costruire timeline Gantt a partire da task e job runs, raggruppate per traccia (priority, status, assignee, kind).
- Validare la pianificazione rilevando sovrapposizioni (conflitti) e buchi (gap).
- Calcolare il critical path come "longest chain" sulla timeline ordinata.
- Esportare la pianificazione in diversi formati: Mermaid, JSON, testo.
- Produrre riepiloghi KPI per progetto.

## Responsabilità

- Normalizzazione dei metadati di pianificazione delle task (start/end/duration/assignee) via `extractPlanningMetadata`.
- Conversione dei job runs (`started_at`, `completed_at`, `duration_ms`, `status`) in item di timeline via `mapJobRunsToTimelineItems`.
- Aggregazione in `buildGanttTimeline`, presentazione con `exportMermaidGantt`.
- Validazione con `validateTimeline`, riepilogo con `summarizeProject`, dataset campione con `buildSampleDataset`.
- Esposizione CLI (`ares-project-manager`) e integrazione runtime via `aReSInitialize`.
- Persistenza a tre livelli: datasource MySQL `maintenance`, file JSON locali, dataset campione builtin.

## Cosa il modulo NON fa

- Non implementa l'algebra delle timeline: la delega a `@ares/core/time-mapping.js`.
- Non supporta dipendenze esplicite DAG tra task (solo catena lunga); richiede `tasks.metadata.depends_on[]` per estensioni future.
- Supporta di default solo il preset **MySQL** come datasource (MongoDB/file in fasi successive).
- `buildGanttTimeline` è sincrono e non restituisce una Promise.
