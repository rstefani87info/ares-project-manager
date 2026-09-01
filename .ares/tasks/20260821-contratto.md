# Checklist Migliorie aReS project-manager (Planning + Gantt contract F6)
Data: 2026-08-21

- [1] 11. Entrypoint root: 12 export nominati + export default aggregato
- [2] 12. Entrypoint `./gantt` (alias) con re-export 6 funzioni Gantt-only
- [3] 13. `aReSInitialize(aReS)` stub runtime: `aReS.projectManager = {buildGantt, validate, summarize}`
- [4] 14. Chiavi configurazione globali: `--sample`, `--datasets-dir`, `--default-task-duration-ms`, `--group-by`, `--format`, `--output`, `-j/--json`
- [5] 15. (in corso Fase7-8) Integrare caricamento maintenance datasource da path canonico `ecosystem/datasources/maintenance/` dentro `aReS.include()`

