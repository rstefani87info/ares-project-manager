# Documentazione @ares/project-manager

Modulo di **planning persistente e Gantt** per il runtime aReS.
Collega progetti, task (con metadata JSON `start_date|end_date|estimate|assignee`)
e job run del datasource `maintenance` in una timeline multi-traccia, validata
con l'algebra pura di `@ares/core/time-mapping`.

## Percorso di lettura

1. [Quickstart + panorama tecnico](./project-manager.md) — installazione, CLI, API pubbliche, export Mermaid/JSON/text.
2. [Stato completamento](./completamento.md) — checklist avanzamento Fasi del modulo.
