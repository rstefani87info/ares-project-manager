# Obiettivi @ares/project-manager

## Goal (funzionale)

Standardizzare la gestione di progettazione e sviluppo:

- definizione requisiti, standard e convenzioni (documentazione + diagrammi);
- gestione task e timeline (incl. gantt);
- integrazione con un datasource/DB di manutenzione per persistenza e audit.

## Task principali (proposta)

- [ ] 1. Definire un modello dati minimo (project, milestone, task, dependency, progress, artifact).
- [ ] 2. Definire come generare UML e documentazione (strumenti, formati, output).
- [ ] 3. Integrare con `@ares/scd` per collegare task a build/deploy run.
- [ ] 4. Preparare un layer “storage adapter” (inizialmente file-based, poi DB maintenance).

