# Completamento @ares/project-manager

## Stato

- **Consegnata**: Fase 1 Foundation (contratto condiviso maintenance)
- **Consegnata**: Fase 6 — Modulo persistente + Gantt con `@ares/core/time-mapping`

## Checklist Fase 6 (implementata 2026-08-21)

- [x] Package ESM `package.json` con bin `ares-project-manager`, `exports` (`.`, `./gantt`)
- [x] Integrazione motore timeline: `@ares/core/time-mapping` (normalize/sort/tracks/conflicts/gaps/bounds/summary)
- [x] Estrazione metadati planning: `tasks.metadata.{start_date,end_date,estimate,assignee}` + `job_runs.{started_at,completed_at,duration_ms}`
- [x] CLI unificata yargs: `test`, `gantt build`, `gantt validate`, `gantt sample`, `tasks timeline`, `projects summary`
- [x] Flag `-j/--json` Opzione A (default output umano, JSON strutturato con flag)
- [x] Export timeline in **3 formati**: `mermaid` (gantt directive + classi), `json`, `text`
- [x] Raggruppamento multi-traccia (`--group-by priority|status|assignee|kind|none`)
- [x] Validazione: detect overlap (conflicts) + gaps bounds + critical path baseline
- [x] KPI riepilogo progetto (banda temporale, durate copertura, counts tasks/jobs/tracks)
- [x] Persistenza gerarchica: 1) datasource `maintenance` (via `projects/tasks/job_runs`) → 2) file JSON `{projects,tasks,job_runs}.json` in `--datasets-dir` → 3) dataset campione `buildSampleDataset`
- [x] Dataset campione predefinito: 1 progetto aReS-framework + 10 task (Fasi 1-8 + 2 setup/doc) + 3 job_runs date relative a oggi
- [x] Estensione runtime `aReSInitialize(aReS)` che aggiunge `aReS.projectManager.*` (stub) + exports aggregati
- [x] Smoke test CLI OK: `ares-project-manager --help`, `test --json`, `gantt sample -f mermaid`
- [x] Diagnostica GetDiagnostics: 0 errori

## Prossime fasi (pendenti)

- [ ] Integrazione con `aReS.include()` + caricamento datasource maintenance da path canonico
- [ ] Export roadmap (PDF/SVG) e connettore a dev-test-server `/api/planning/...`
- [ ] Multi-company + workspace fisico (cfr. `abstract.txt`)
- [ ] AI/MCP orchestration (Fase 8 generale)
