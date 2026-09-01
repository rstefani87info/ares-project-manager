# Fase 6 – contratto modello planning @ares/project-manager (ticket)

## Scopo

Unificare progettazione manageriale ed esecuzione tecnica: i ticket non sono “di carta”, devono collegarsi a job run, log e artefatti.

## Modello minimo

- project
- milestone
- task
- dependency
- progress
- artifact
- job_run_link

## Legame con l'esecuzione

Un task deve poter riferire almeno a:

- job eseguiti;
- run concluse o fallite;
- log;
- artefatti prodotti.

## Persistenza

Target: maintenance datasource condiviso.

In fase iniziale può esistere storage file-based, ma il modello deve restare compatibile con il lessico condiviso (`projects`, `tasks/job_runs`, `artifacts`, `logs`).

## Output attesi

- timeline avanzamento;
- vista milestone/task;
- riferimenti artefatti;
- collegamenti verso job tecnici.

## Criterio di maturità (fase 6)

Il modello planning non vive separato dall'esecuzione e i campi minimi di collegamento sono documentati in modo univoco.

## Nice to have

### Contratti da estrarre

- `PlanningEntityContract` condiviso;
- `TaskExecutionLinkContract` (task <-> job_run);
- `ArtifactNarrativeContract` per documentazione/report allineati.

### Dipendenze aReS da valutare

- `@ares/scd` e `@ares/dev-test-server` come fonti di job run;
- maintenance datasource come sede canonica;
- `@ares/ai-3rd-party*` solo dopo, per sintesi/generazione, non per definire il modello.

### Vendor o librerie utili

| Pacchetto | Pagina web | URL git | Comando yarn |
|---|---|---|---|
| `mermaid` | https://www.npmjs.com/package/mermaid | https://github.com/mermaid-js/mermaid | `yarn add mermaid` |
| `dayjs` | https://www.npmjs.com/package/dayjs | https://github.com/iamkun/dayjs | `yarn add dayjs` |
| `date-fns` | https://www.npmjs.com/package/date-fns | https://github.com/date-fns/date-fns | `yarn add date-fns` |
| `zod` | https://www.npmjs.com/package/zod | https://github.com/colinhacks/zod | `yarn add zod` |
| `ajv` | https://www.npmjs.com/package/ajv | https://github.com/ajv-validator/ajv | `yarn add ajv` |

### Helper e classi utili

- `PlanningGraphBuilder`;
- `TaskRunLinker`;
- `ProgressSnapshotBuilder`.
