# @ares/project-manager Completion

## Status

- **Shipped**: Phase 1 Foundation (shared maintenance contract)
- **Shipped**: Phase 6 — Persistent planning module + Gantt powered by `@ares/core/time-mapping`

## Phase 6 Checklist (shipped 2026-08-21)

- [x] ESM `package.json` with bin `ares-project-manager`, exports (`.`, `./gantt`)
- [x] Timeline engine integration with `@ares/core/time-mapping` (normalize/sort/tracks/conflicts/gaps/bounds/summary)
- [x] Planning metadata extraction: `tasks.metadata.{start_date,end_date,estimate,assignee}` + `job_runs.{started_at,completed_at,duration_ms}`
- [x] Unified yargs CLI: `test`, `gantt build`, `gantt validate`, `gantt sample`, `tasks timeline`, `projects summary`
- [x] `-j/--json` Option A flag (human output by default, structured JSON with flag)
- [x] 3 export formats: `mermaid` (gantt directive + classes), `json`, `text`
- [x] Multi-track grouping (`--group-by priority|status|assignee|kind|none`)
- [x] Validation: overlap (conflicts) + bounds gaps + baseline critical path
- [x] Project KPI summary (time band, coverage durations, task/job/track counts)
- [x] Hierarchical persistence: 1) `maintenance` datasource → 2) JSON `{projects,tasks,job_runs}.json` in `--datasets-dir` → 3) builtin sample `buildSampleDataset`
- [x] Built-in sample dataset: 1 project aReS-framework + 10 tasks (Phases 1–8 + 2 setup/doc) + 3 job_runs with dates relative to today
- [x] Runtime extension `aReSInitialize(aReS)` adding `aReS.projectManager.*` stub + aggregated exports
- [x] CLI smoke tests OK: `ares-project-manager --help`, `test --json`, `gantt sample -f mermaid`
- [x] GetDiagnostics: 0 errors

## Upcoming phases (pending)

- [ ] Full `aReS.include()` integration + loading maintenance datasource from canonical path
- [ ] Roadmap export (PDF/SVG) and endpoints on dev-test-server `/api/planning/...`
- [ ] Multi-company + physical workspace support (cfr. `abstract.txt`)
- [ ] AI/MCP orchestration (general Phase 8)
