# Documentazione @ares/project-manager

## Scopo

`@ares/project-manager` è il modulo di **planning persistente e Gantt** per il runtime aReS.
Collega le 6 entità del datasource `maintenance` (`projects` ↔ `tasks` ↔ `job_definitions` ↔ `job_runs` ↔ `artifacts` ↔ `logs`) in una timeline multi-traccia, con validazione automatica di conflitti, gap, e critical path.

Il motore di algebra delle timeline è **`@ares/core/time-mapping`** (funzioni pure, nessuna dipendenza dal DB): normalizza range temporali, li ordina, raggruppa per traccia (priority/status/assignee/kind), calcola bounds e issues.

## Installazione

```bash
# Workspace Yarn (monorepo aReS)
yarn workspace @miapp add @ares/project-manager
# Oppure direttamente
yarn add @ares/project-manager
```

Dipendenze dichiarate (da `package.json`): `@ares/core`, `@ares/core-dev`, `@ares/datasource-mysql`, `@ares/files`, `@ares/scd`, `@ares/web`, `yargs`.
Il motore delle timeline è importato da `@ares/core/time-mapping.js`.

`package.json` espone anche il subpath `./gantt` (e `./gantt.js`) oltre alla root `.`.

## Quickstart (CLI)

```bash
# Dataset campione (predefinito: 10 task Fasi1-8 aReS + 3 job)
ares-project-manager gantt sample --format mermaid
ares-project-manager gantt sample --json
ares-project-manager gantt sample --format text

# Smoke test di tutte le API
ares-project-manager test --sample --json

# Timeline da file JSON locali (projects.json / tasks.json / job_runs.json in ./planning)
ares-project-manager gantt build --datasets-dir ./planning --group-by assignee --format json

# Validazione + critical path
ares-project-manager gantt validate --sample

# Riepilogo KPI progetto
ares-project-manager projects summary --sample --json

# Elenco task normalizzate
ares-project-manager tasks timeline --sample --group-by status
```

## Quickstart (import)

```js
import {
  extractPlanningMetadata,
  buildTrackKey,
  mapJobRunsToTimelineItems,
  buildGanttTimeline,
  exportMermaidGantt,
  validateTimeline,
  summarizeProject,
  buildSampleDataset,
  aReSInitialize,
} from "@ares/project-manager";

const sample = buildSampleDataset();
const timeline = buildGanttTimeline(sample, { groupBy: "priority" });
console.log(exportMermaidGantt(timeline, { title: "aReS roadmap" }));

const report = validateTimeline(timeline);
console.log("Conflitti:", report.conflicts.length);
console.log("Critical path:", report.criticalPath.length);

const kpi = summarizeProject(sample.projects[0], timeline);
console.log("KPI:", kpi);
```

> Nota: `buildGanttTimeline` è **sincrono** (non una Promise) nell'implementazione attuale.

## CLI: comandi disponibili

| Comando | Descrizione |
|---|---|
| `ares-project-manager test` | Smoke test delle API: timeline + validazione + summary + export mermaid. Flag: `--sample`, `--json` |
| `ares-project-manager gantt build` | Costruisce timeline e esporta. Flag: `--datasets-dir`, `--project`, `--group-by {priority,status,assignee,kind,none}`, `--format {mermaid,json,text}`, `-j`, `--output` |
| `ares-project-manager gantt validate` | Conflitti, gap, critical path su timeline campione o da file |
| `ares-project-manager gantt sample` | Stampa il dataset campione (10 tasks Fasi1-8 + 3 jobs) in formato JSON o Mermaid |
| `ares-project-manager tasks timeline` | Elenca task con `start/end/duration` normalizzati e raggruppati |
| `ares-project-manager projects summary` | KPI: banda temporale, durate copertura, counts, issues, critical path |

## Flag globali e opzioni condivise

| Flag | Alias | Default | Note |
|---|---|---|---|
| `--json` | `-j` | false | Output JSON strutturato invece del formato umano, per ogni comando |
| `--output` | `-o` | stdout | Scrive il risultato su file invece che su stdout |
| `--sample` | | false | Forza il dataset campione (ignora DB e file) |
| `--datasets-dir` | | `process.cwd()` | Directory per `projects.json`, `tasks.json`, `job_runs.json` |
| `--default-task-duration-ms` | | `86400000` (1 giorno) | Durata di default quando una task non ha end/estimate |
| `--project` | `-p` | | Nome o ID per filtrare tasks e job su un singolo progetto |
| `--group-by` | `-g` | `priority` | Raggruppamento track: `status` / `priority` / `assignee` / `kind` / `none` |
| `--format` | `-f` | `mermaid` | Formato export: `mermaid` / `json` / `text` |

## API pubbliche (exports)

### Entrypoint root `@ares/project-manager` (stabile)

- `extractPlanningMetadata(tasks)` → array; normalizza `tasks.metadata` (vedi chiavi sotto) più i fallback `task.created_at` / `task.profile_id` in `{id, label, status, priority, kind, start:ms, end:ms, duration:ms, assignee}`
- `buildTrackKey(task, groupBy = "priority")` → stringa della track (es. `assignee:<nome>` oppure `unassigned`)
- `mapJobRunsToTimelineItems(jobRuns)` → converte `job_runs` (`started_at`, `completed_at`, `duration_ms`, `status`) in items `{track:"jobs:<status>", start:ms, end:ms, duration:ms, kind, label, ...}`
- `buildGanttTimeline({ projects, tasks, jobRuns } = {}, options = {})` → `{tracks, items, sorted, conflicts, gaps, bounds, summary, counts}` (sincrono). Opzioni: `groupBy`, `defaultTaskDurationMs`, filtro `project`
- `exportMermaidGantt(timeline, options = {})` → string (direttiva `gantt` con `dateFormat YYYY-MM-DD`, sezioni per track, classi `active/done/crit`)
- `validateTimeline(timeline)` → `{valid, issues:[{type,track,ids,overlapMs,message}], conflicts, gaps, uncoveredDurationMs, criticalPath[]}`
- `summarizeProject(project, timeline)` → oggetto KPI: bounds della timeline, durate (lorda/coperta/gap), counts, critical path
- `buildSampleDataset()` → dataset predefinito (1 progetto, 10 task, 3 job) con date relative a oggi
- `aReSInitialize(aReS)` → estensione runtime aReS (stub `aReS.projectManager = {buildGantt, validate, summarize}`). Chiamare con `aReS.include(projectManagerModule)`.

### Entrypoint `@ares/project-manager/gantt` (alias, stabile)

Re-export del subpath relativo alle funzioni Gantt.

## Configurazione (appSetup / datasets / defaults)

### Naming lessico (convenzione Fase 1)

- `projects` (non applications)
- `tasks` (non tickets) — campo JSON `tasks.metadata` usato per planning keys
- `job_runs.started_at`, `job_runs.completed_at`, `job_runs.duration_ms`

### Chiavi metadati task riconosciute (case-insensitive, in `extractPlanningMetadata`)

| Key in `tasks.metadata` | Unità | Fallback / note |
|---|---|---|
| `start_date`, `startDate`, `plannedStart` | ISO-8601 / ms epoch | fallback su `task.created_at` |
| `end_date`, `endDate`, `plannedEnd`, `dueDate`, `due_date` | ISO-8601 / ms epoch | — |
| `estimate`, `estimatedDuration`, `duration` | ms o numero | `--default-task-duration-ms` (1 giorno) |
| `assignee`, `profileId` | string / number | fallback su `task.profile_id` (string) |

I numeri sono trattati come epoch-ms; le stringhe di durata sono parse con `Number()`.

### Shape summary (`timeline.summary`)

`totalDuration`, `coveredDuration` (fusionata per overlap), `gapDuration`, `averageGap`.

## Persistenza (gerarchia 3 livelli)

1. **Datasource `maintenance`** (via `ecosystem/datasources/maintenance/`, chiave ambiente `maintenance_db`, tabella `tasks.metadata` JSON).
2. **File JSON locali** in `--datasets-dir` (o cwd): `projects.json`, `tasks.json`, `job_runs.json` (shape arrays).
3. **Dataset campione builtin**: fallback automatico se mancano 1 e 2 (o con `--sample`).

```json
// tasks.json minimo
[
  {
    "id": 1, "project_id": 1, "label": "Setup",
    "priority": "high", "status": "done",
    "metadata": {
      "start_date": "2026-08-01T00:00:00Z",
      "end_date":   "2026-08-03T00:00:00Z",
      "assignee": "raffaele"
    }
  }
]
```

## Test

```bash
# Test rapido end-to-end (non richiede DB)
node node_modules/@ares/project-manager/index.js test --sample --json

# Nel workspace
node project-manager/index.js gantt sample -f mermaid
```

Suite test formale: da aggiungere in `scripts/test.js`.

## Note operative

- **Motore Gantt**: guidato interamente da `normalizeTrackItems`, `groupIntoTracks`, `sortByStart`, `detectTrackConflicts`, `findGaps`, `getTimelineBounds`, `summarizeTimeline`, `formatDuration`, `coerceStartEndDuration` da `@ares/core/time-mapping.js`; task puntuali (`end==start`) sono accettate.
- **Critical path**: baseline "longest chain" per successione start/end su timeline ordinata (senza dipendenze esplicite DAG). Per dipendenze → aggiungere campo `tasks.metadata.depends_on[]`.
- **Export Mermaid classi**: `done` (status∈done|closed), `active` (status∈in_progress|running), `crit` (appartiene a critical path).
- **Solo MySQL** come preset datasource. MongoDB/file arrivano in fasi successive.
- **aReS.include()**: stub runtime `aReSInitialize` pronto per essere incluso via `aReS.include(await import("@ares/project-manager"))`; i dati vengono caricati dal maintenance datasource se `aReS.datasources.maintenance` è presente.
