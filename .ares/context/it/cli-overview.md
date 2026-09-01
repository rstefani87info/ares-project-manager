# Panoramica CLI @ares/project-manager

## Entrypoint binario

`package.json` dichiara il bin:

- `ares-project-manager` → `./index.js`

Script npm equivalente: `yarn workspace @ares/project-manager ares-project-manager` (o `npm run ares-project-manager`).

## Comandi e sottocomandi

### `ares-project-manager test`
Smoke test di tutte le API di planning/Gantt (timeline, validazione, summary, export Mermaid).

```bash
ares-project-manager test --sample --json
```

### `ares-project-manager gantt`
Gruppo di sottocomandi di pianificazione. È richiesto un sottocomando (`build|validate|sample`).

#### `ares-project-manager gantt build`
Costruisce la timeline filtrata ed esporta in vari formati (default output `.ares/gantt/`).

```bash
ares-project-manager gantt build --datasets-dir ./planning --group-by assignee --format json
ares-project-manager gantt build --sample --format mermaid -o out.mmd
```

#### `ares-project-manager gantt validate`
Rileva conflitti (overlap), gap e calcola il critical path della timeline.

```bash
ares-project-manager gantt validate --sample
```

#### `ares-project-manager gantt sample`
Stampa il dataset campione completo (10 task Fasi 1-8 + 3 job) in JSON, Mermaid o testo.

```bash
ares-project-manager gantt sample --format mermaid
ares-project-manager gantt sample --json
```

### `ares-project-manager tasks timeline`
Elenca le task con tempistiche normalizzate, raggruppate per traccia.

```bash
ares-project-manager tasks timeline --sample --group-by status
```

### `ares-project-manager projects summary`
Riepilogo KPI per progetto (banda temporale, durate lorda/coperta/gap, counts, critical path).

```bash
ares-project-manager projects summary --sample --json
```

## Flag globali / condivisi

| Flag | Alias | Default | Note |
|---|---|---|---|
| `--json` | `-j` | false | Output JSON strutturato |
| `--output` | `-o` | stdout | Scrive il risultato su file |
| `--sample` | | false | Usa il dataset campione builtin |
| `--datasets-dir` | | `cwd` | Dir con `projects.json`/`tasks.json`/`job_runs.json` |
| `--default-task-duration-ms` | | `86400000` | Durata default task senza end |
| `--project` | `-p` | | Filtra per progetto (nome o id) |
| `--group-by` | `-g` | `priority` | `status`/`priority`/`assignee`/`kind`/`none` |
| `--format` | `-f` | `mermaid` | `mermaid`/`json`/`text` |
| `--help` | `-h` | | Aiuto |

## API di libreria (uso non-CLI)

Il modulo espone inoltre funzioni utilizzabili via import: `extractPlanningMetadata`, `buildTrackKey`, `mapJobRunsToTimelineItems`, `buildGanttTimeline`, `exportMermaidGantt`, `validateTimeline`, `summarizeProject`, `buildSampleDataset`, `aReSInitialize`.
