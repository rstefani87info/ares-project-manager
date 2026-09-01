# @ares/project-manager

## Purpose

`@ares/project-manager` is the **persistent planning + Gantt** module for the aReS runtime.
It binds the 6 maintenance-datasource entities (`projects` ↔ `tasks` ↔ `job_definitions` ↔ `job_runs` ↔ `artifacts` ↔ `logs`) into a multi-track timeline with automated conflict/gap/critical-path validation.

The time-algebra engine is **`@ares/core/time-mapping`** (pure functions, no DB dependency):
it normalizes ranges, sorts them, groups by track (priority/status/assignee/kind), and computes bounds/issues.

## Installation

```bash
# Yarn Workspace (aReS monorepo)
yarn workspace myapp add @ares/project-manager
# Or directly
yarn add @ares/project-manager
```

Declared dependencies (from `package.json`): `@ares/core`, `@ares/core-dev`, `@ares/datasource-mysql`, `@ares/files`, `@ares/scd`, `@ares/web`, `yargs`.
The timeline engine is imported from `@ares/core/time-mapping.js`.

`package.json` exposes the subpath entry `./gantt` (and `./gantt.js`) in addition to root `.`.

## Quickstart (CLI)

```bash
# Built-in sample dataset (10 tasks for aReS Phases 1–8 + 3 job runs)
ares-project-manager gantt sample --format mermaid
ares-project-manager gantt sample --json
ares-project-manager gantt sample --format text

# Full API smoke test
ares-project-manager test --sample --json

# Build timeline from local JSON files (projects.json / tasks.json / job_runs.json under ./planning)
ares-project-manager gantt build --datasets-dir ./planning --group-by assignee --format json

# Validate + critical path
ares-project-manager gantt validate --sample

# Project KPI summary
ares-project-manager projects summary --sample --json

# Normalized tasks listing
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
console.log("Conflicts:", report.conflicts.length);
console.log("Critical path:", report.criticalPath.length);

const kpi = summarizeProject(sample.projects[0], timeline);
console.log("KPI:", kpi);
```

> Note: `buildGanttTimeline` is synchronous (not a Promise) in the current implementation.

## CLI commands

| Command | Description |
|---|---|
| `ares-project-manager test` | API smoke test: timeline + validation + summary + mermaid export. Flags: `--sample`, `--json` |
| `ares-project-manager gantt build` | Build timeline and export. Flags: `--datasets-dir`, `--project`, `--group-by {priority,status,assignee,kind,none}`, `--format {mermaid,json,text}`, `-j`, `--output` |
| `ares-project-manager gantt validate` | Conflicts, gaps, critical path (sample dataset or files) |
| `ares-project-manager gantt sample` | Print sample dataset (10 tasks Phases 1–8 + 3 jobs) as JSON or Mermaid |
| `ares-project-manager tasks timeline` | List tasks with normalized start/end/duration, grouped |
| `ares-project-manager projects summary` | KPIs: time band, coverage durations, counts, critical path |

## Global & shared options

| Flag | Alias | Default | Note |
|---|---|---|---|
| `--json` | `-j` | false | Structured JSON output instead of human format, for every command |
| `--output` | `-o` | stdout | Write the result to a file instead of stdout |
| `--sample` | | false | Force the built-in dataset (ignores DB + files) |
| `--datasets-dir` | | `process.cwd()` | Folder for `projects.json`, `tasks.json`, `job_runs.json` |
| `--default-task-duration-ms` | | `86400000` (1d) | Default duration when a task has no end/estimate |
| `--project` | `-p` | | Name or ID to filter tasks and jobs to a single project |
| `--group-by` | `-g` | `priority` | Track grouping: `status` / `priority` / `assignee` / `kind` / `none` |
| `--format` | `-f` | `mermaid` | Export format: `mermaid` / `json` / `text` |

## Public API (exports)

### Root entry `@ares/project-manager` (stable)

- `extractPlanningMetadata(tasks)` → array; normalizes `tasks.metadata` (see keys below) plus `task.created_at`/`task.profile_id` fallbacks into `{id, label, status, priority, kind, start:ms, end:ms, duration:ms, assignee}`
- `buildTrackKey(task, groupBy = "priority")` → string track key (e.g. `assignee:<name>` or `unassigned`)
- `mapJobRunsToTimelineItems(jobRuns)` → converts `job_runs` (`started_at`, `completed_at`, `duration_ms`, `status`) into items `{track:"jobs:<status>", start:ms, end:ms, duration:ms, kind, label, ...}`
- `buildGanttTimeline({ projects, tasks, jobRuns } = {}, options = {})` → `{tracks, items, sorted, conflicts, gaps, bounds, summary, counts}` (synchronous). Options: `groupBy`, `defaultTaskDurationMs`, `project` filter
- `exportMermaidGantt(timeline, options = {})` → string (Mermaid `gantt` directive, `dateFormat YYYY-MM-DD`, sections per track, `active/done/crit` classes)
- `validateTimeline(timeline)` → `{valid, issues:[{type,track,ids,overlapMs,message}], conflicts, gaps, uncoveredDurationMs, criticalPath[]}`
- `summarizeProject(project, timeline)` → KPI object: timeline bounds, durations (gross/covered/gap), counts, critical path
- `buildSampleDataset()` → built-in sample (1 project, 10 tasks, 3 jobs) with dates relative to today
- `aReSInitialize(aReS)` → runtime extension (stub `aReS.projectManager = {buildGantt, validate, summarize}`). Call via `aReS.include(projectManagerModule)`.

### Entry `@ares/project-manager/gantt` (alias, stable)

Subpath re-exporting the Gantt-related functions.

## Configuration (appSetup / datasets / defaults)

### Lexicon (Phase 1 convention)

- `projects` (not applications)
- `tasks` (not tickets) — JSON field `tasks.metadata` carries planning keys
- `job_runs.started_at`, `job_runs.completed_at`, `job_runs.duration_ms`

### Task metadata keys recognized (case-insensitive, from `extractPlanningMetadata`)

| Key in `tasks.metadata` | Unit | Fallback / notes |
|---|---|---|
| `start_date`, `startDate`, `plannedStart` | ISO-8601 / epoch ms | falls back to `task.created_at` |
| `end_date`, `endDate`, `plannedEnd`, `dueDate`, `due_date` | ISO-8601 / epoch ms | — |
| `estimate`, `estimatedDuration`, `duration` | ms or number | `--default-task-duration-ms` (1 day) |
| `assignee`, `profileId` | string / number | falls back to `task.profile_id` (string) |

Numbers are treated as epoch-ms; string durations parsed via `Number()`.

### Summary shape (`timeline.summary`)

`totalDuration`, `coveredDuration` (overlap-merged), `gapDuration`, `averageGap`.

## Persistence (3-tier hierarchy)

1. **`maintenance` datasource** (via `ecosystem/datasources/maintenance/`, env key `maintenance_db`, `tasks.metadata` JSON column).
2. **Local JSON files** under `--datasets-dir` (or cwd): `projects.json`, `tasks.json`, `job_runs.json`.
3. **Built-in sample dataset**: automatic fallback when 1 and 2 are missing (or with `--sample`).

```json
// minimal tasks.json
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

## Tests

```bash
# Quick end-to-end (no DB required)
node node_modules/@ares/project-manager/index.js test --sample --json

# Inside the workspace
node project-manager/index.js gantt sample -f mermaid
```

Formal test suite: to be added under `scripts/test.js`.

## Operational notes

- **Gantt engine**: driven entirely by `normalizeTrackItems`, `groupIntoTracks`, `sortByStart`, `detectTrackConflicts`, `findGaps`, `getTimelineBounds`, `summarizeTimeline`, `formatDuration`, `coerceStartEndDuration` from `@ares/core/time-mapping.js`; point-like tasks (`end==start`) are accepted.
- **Critical path**: "longest chain" baseline by start/end succession on sorted timeline (no explicit DAG). Add `tasks.metadata.depends_on[]` for first-class dependencies.
- **Mermaid classes**: `done` (status∈done|closed), `active` (status∈in_progress|running), `crit` (member of critical path).
- **Only MySQL** as preset datasource; MongoDB/file driver come later.
- **aReS.include()**: runtime stub `aReSInitialize` ready via `aReS.include(await import("@ares/project-manager"))`; loads from maintenance datasource when `aReS.datasources.maintenance` is present.
