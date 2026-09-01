#!/usr/bin/env node

import yargs from "yargs";
import { hideBin } from "yargs/helpers";
import path from "node:path";
import url from "node:url";
import process from "node:process";
import { createDirectory, setFileContentSync, fileExists, getFileContent } from "@ares/files";

import {
  normalizeTrackItems,
  groupIntoTracks,
  sortByStart,
  detectTrackConflicts,
  findGaps,
  getTimelineBounds,
  summarizeTimeline,
  formatDuration,
  coerceStartEndDuration
} from "@ares/core/time-mapping.js";

const __filename = url.fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const JSON_OUTPUT_FLAG = {
  alias: ["j", "json"],
  type: "boolean",
  default: false,
  description: "Output JSON strutturato invece di formato umano"
};

const PROJECT_FILTER_OPTION = {
  alias: ["p", "project"],
  type: "string",
  describe: "Nome o ID del progetto per filtrare tasks e job"
};

const GROUP_BY_OPTION = {
  alias: ["g", "group-by"],
  type: "string",
  default: "priority",
  choices: ["status", "priority", "assignee", "kind", "none"],
  describe: "Come raggruppare le track nella timeline (Gantt lanes)"
};

const FORMAT_OPTION = {
  alias: ["f", "format"],
  type: "string",
  default: "mermaid",
  choices: ["mermaid", "json", "text"],
  describe: "Formato di export per il Gantt"
};

const OUTPUT_OPTION = {
  alias: ["o", "output"],
  type: "string",
  describe: "Scrive il risultato su file invece di stdout"
};

function toIso(ms) {
  if (ms == null || !Number.isFinite(ms)) return null;
  const d = new Date(ms);
  return d.toISOString();
}

function readJsonFileOrNull(filePath) {
  try {
    if (!fileExists(filePath)) return null;
    const raw = getFileContent(filePath, "utf-8");
    return JSON.parse(raw);
  } catch (_err) {
    return null;
  }
}

function parseTaskDates(task) {
  const meta = task.metadata && typeof task.metadata === "string"
    ? (() => { try { return JSON.parse(task.metadata); } catch (_e) { return {}; } })()
    : (task.metadata || {});

  const start = meta.start_date
    || meta.startDate
    || meta.plannedStart
    || (task.created_at ? Date.parse(task.created_at) : null);

  let end = meta.end_date
    || meta.endDate
    || meta.plannedEnd
    || meta.dueDate
    || meta.due_date;

  let duration = meta.estimate
    || meta.estimatedDuration
    || meta.duration;

  const assignee = meta.assignee
    || meta.profileId
    || (task.profile_id != null ? String(task.profile_id) : undefined)
    || "unassigned";

  return {
    meta,
    start,
    end,
    duration,
    assignee
  };
}

export function extractPlanningMetadata(tasks) {
  return (tasks || []).map((task) => {
    const parsed = parseTaskDates(task);
    const base = { id: task.id, title: task.title, status: task.status, priority: task.priority, kind: task.kind, project_id: task.project_id };
    if (parsed.start != null) base.start = typeof parsed.start === "number" ? parsed.start : Date.parse(parsed.start);
    if (parsed.end != null) base.end = typeof parsed.end === "number" ? parsed.end : Date.parse(parsed.end);
    if (parsed.duration != null) {
      base.duration = typeof parsed.duration === "number" ? parsed.duration : (() => {
        try { return Number(parsed.duration); } catch (_e) { return undefined; }
      })();
    }
    base.assignee = parsed.assignee;
    base.external_ref = task.external_ref;
    return base;
  });
}

export function buildTrackKey(task, groupBy = "priority") {
  switch (groupBy) {
    case "status":
      return `status:${task.status || "unknown"}`;
    case "assignee":
      return `assignee:${task.assignee || "unassigned"}`;
    case "kind":
      return `kind:${task.kind || "general"}`;
    case "none":
      return "all";
    case "priority":
    default:
      return `priority:${task.priority || "normal"}`;
  }
}

export function mapJobRunsToTimelineItems(jobRuns) {
  return (jobRuns || []).flatMap((run) => {
    const items = [];
    if (run.started_at) {
      items.push({
        kind: "job-run",
        id: run.id,
        label: run.name || run.job_name || `job-${run.id}`,
        status: run.status,
        started_at: run.started_at,
        completed_at: run.completed_at,
        duration_ms: run.duration_ms,
        project_id: run.project_id,
        job_definition_id: run.job_definition_id,
        at: typeof run.started_at === "number" ? run.started_at : Date.parse(run.started_at),
        type: "event:start",
        track: `jobs:${run.status || "pending"}`
      });
    }
    if (run.started_at && (run.completed_at || run.duration_ms)) {
      const start = typeof run.started_at === "number" ? run.started_at : Date.parse(run.started_at);
      let end = run.completed_at ? (typeof run.completed_at === "number" ? run.completed_at : Date.parse(run.completed_at)) : null;
      if (!end && run.duration_ms) end = start + Number(run.duration_ms);
      if (end) {
        items.push({
          kind: "job-run",
          id: run.id,
          label: run.name || run.job_name || `job-${run.id}`,
          status: run.status,
          start,
          end,
          duration: end - start,
          project_id: run.project_id,
          track: `jobs:${run.status || "pending"}`
        });
      }
    }
    return items;
  });
}

export function buildGanttTimeline({ projects, tasks, jobRuns } = {}, options = {}) {
  const groupBy = options.groupBy || "priority";
  const tasksMeta = extractPlanningMetadata(tasks || []);

  const taskItems = tasksMeta
    .filter((t) => t.start != null)
    .map((task) => {
      const normalized = (() => {
        try {
          return coerceStartEndDuration(task, { allowPointLikeRange: true });
        } catch (_err) {
          if (task.start) {
            const defaultDuration = options.defaultTaskDurationMs || 86400000;
            return { start: task.start, end: task.start + defaultDuration, duration: defaultDuration };
          }
          return null;
        }
      })();
      if (!normalized) return null;
      return {
        ...task,
        ...normalized,
        track: buildTrackKey(task, groupBy),
        label: task.title || `task-${task.id}`,
        kind: "task"
      };
    })
    .filter(Boolean);

  const jobItems = mapJobRunsToTimelineItems(jobRuns || []).filter((item) => item.start != null);

  const rawItems = [...taskItems, ...jobItems];
  const normalized = normalizeTrackItems(rawItems);
  const sorted = sortByStart(normalized);
  const byTrack = groupIntoTracks(sorted);
  const conflicts = detectTrackConflicts(sorted);
  const bounds = getTimelineBounds(sorted);
  const summary = sorted.length ? summarizeTimeline(sorted) : null;
  const gaps = bounds ? findGaps(sorted, { boundsRange: bounds }) : [];

  return {
    projectIds: Array.from(new Set([...(projects || []).map((p) => p.id), ...tasksMeta.map((t) => t.project_id), ...jobItems.map((j) => j.project_id)].filter(Boolean))),
    items: sorted,
    byTrack,
    tracks: Object.keys(byTrack),
    conflicts,
    gaps,
    bounds,
    summary,
    taskCount: taskItems.length,
    jobCount: jobItems.filter((j) => j.start != null).length,
    groupBy,
    generatedAt: Date.now()
  };
}

function mermaidEscape(text = "") {
  return String(text).replace(/"/g, "'").replace(/\n/g, " ");
}

export function exportMermaidGantt(timeline, options = {}) {
  const title = options.title || "Project Gantt";
  const dateFormat = options.dateFormat || "YYYY-MM-DD";
  const axisFormat = options.axisFormat || "%Y-%m-%d";
  const sectionLabel = options.sectionLabel || (track => String(track));
  const lines = [];
  lines.push("gantt");
  lines.push(`  title ${mermaidEscape(title)}`);
  lines.push(`  dateFormat ${dateFormat}`);
  lines.push(`  axisFormat ${axisFormat}`);

  if (!timeline || !timeline.items || timeline.items.length === 0) {
    lines.push("  section Empty");
    lines.push("  Nessun elemento disponibile : placeholder, 1970-01-01, 1d");
    return lines.join("\n");
  }

  for (const [trackName, items] of Object.entries(timeline.byTrack)) {
    lines.push(`  section ${mermaidEscape(sectionLabel(trackName))}`);
    const sorted = sortByStart(items);
    for (const item of sorted) {
      if (item.start == null || item.end == null) continue;
      const startD = new Date(item.start);
      const endD = new Date(item.end);
      const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const label = mermaidEscape(item.label || item.title || `id-${item.id}`);
      const statusCls = (item.status === "done" || item.status === "DONE" || item.status === "closed")
        ? "done"
        : (item.status === "failed" || item.status === "FAILED" ? "crit" : (item.kind === "job-run" ? "active" : ""));
      const idPart = item.id ? `id_${item.id},` : "";
      const clsPart = statusCls ? `${statusCls}, ` : "";
      lines.push(`  ${label} : ${clsPart}${idPart}${ymd(startD)}, ${ymd(endD)}`);
    }
  }
  return lines.join("\n");
}

export function validateTimeline(timeline) {
  const result = {
    valid: true,
    issues: [],
    conflictCount: 0,
    gapCount: 0,
    uncoveredDurationMs: 0,
    criticalPath: []
  };

  if (!timeline || !timeline.items || timeline.items.length === 0) {
    result.valid = false;
    result.issues.push({ type: "empty", message: "Timeline vuota: nessuna task o job da analizzare." });
    return result;
  }

  if (timeline.conflicts && timeline.conflicts.length > 0) {
    result.valid = false;
    result.conflictCount = timeline.conflicts.length;
    for (const conflict of timeline.conflicts) {
      result.issues.push({
        type: "overlap",
        track: conflict.track,
        overlapMs: conflict.overlap ? conflict.overlap.duration : null,
        message: `Sovrapposizione nella track "${conflict.track}" (${formatDuration(conflict.overlap ? conflict.overlap.duration : 0)}).`
      });
    }
  }

  if (timeline.gaps && timeline.gaps.length > 0) {
    result.gapCount = timeline.gaps.length;
    for (const gap of timeline.gaps) {
      result.uncoveredDurationMs += gap.duration;
      result.issues.push({
        type: "gap",
        start: toIso(gap.start),
        end: toIso(gap.end),
        durationMs: gap.duration,
        message: `Gap di ${formatDuration(gap.duration)} tra ${toIso(gap.start)} e ${toIso(gap.end)}.`
      });
    }
  }

  if (timeline.items && timeline.items.length > 0) {
    const sorted = sortByStart(timeline.items);
    const critical = [];
    let cursor = sorted[0].start;
    for (const item of sorted) {
      if (item.start <= cursor) {
        critical.push(item);
        cursor = Math.max(cursor, item.end);
      }
    }
    result.criticalPath = critical.map((i) => ({
      id: i.id,
      label: i.label || i.title,
      start: toIso(i.start),
      end: toIso(i.end),
      track: i.track
    }));
  }
  return result;
}

export function summarizeProject(project, timeline) {
  const validation = validateTimeline(timeline);
  const bounds = timeline?.bounds;
  return {
    project: project ? { id: project.id, name: project.name, type: project.type, version: project.version, root_path: project.root_path } : null,
    timelineBounds: bounds ? {
      start: toIso(bounds.start),
      end: toIso(bounds.end),
      durationMs: bounds.duration,
      durationHuman: formatDuration(bounds.duration)
    } : null,
    counts: {
      tasks: timeline?.taskCount || 0,
      jobs: timeline?.jobCount || 0,
      tracks: timeline?.tracks?.length || 0,
      conflicts: validation.conflictCount,
      gaps: validation.gapCount
    },
    durations: timeline?.summary ? {
      totalItemDurationMs: timeline.summary.totalDuration,
      coveredDurationMs: timeline.summary.coveredDuration,
      gapDurationMs: timeline.summary.gapDuration,
      averageGapMs: timeline.summary.averageGap,
      totalItemDurationHuman: formatDuration(timeline.summary.totalDuration),
      coveredDurationHuman: formatDuration(timeline.summary.coveredDuration),
      gapDurationHuman: formatDuration(timeline.summary.gapDuration)
    } : null,
    criticalPath: validation.criticalPath,
    valid: validation.valid,
    issues: validation.issues,
    generatedAt: Date.now()
  };
}

export function buildSampleDataset() {
  const projects = [
    { id: 1, name: "aReS-framework", type: "framework", version: "1.0.0", root_path: "/workspace/rs/aReS" }
  ];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const day = 86400000;
  const tasks = [
    { id: 1, project_id: 1, title: "Fase 1: Foundation", status: "done", priority: "high", kind: "milestone", profile_id: 1, created_at: toIso(today.getTime() - 20 * day), metadata: { start_date: toIso(today.getTime() - 20 * day), end_date: toIso(today.getTime() - 16 * day), estimate: 4 * day, assignee: "Roberto" } },
    { id: 2, project_id: 1, title: "Fase 2: @ares/core-dev", status: "done", priority: "high", kind: "milestone", profile_id: 1, metadata: { start_date: toIso(today.getTime() - 16 * day), end_date: toIso(today.getTime() - 12 * day), estimate: 4 * day, assignee: "Roberto" } },
    { id: 3, project_id: 1, title: "Fase 3: @ares/scd", status: "done", priority: "high", kind: "milestone", profile_id: 1, metadata: { start_date: toIso(today.getTime() - 12 * day), end_date: toIso(today.getTime() - 8 * day), estimate: 4 * day, assignee: "Roberto" } },
    { id: 4, project_id: 1, title: "Fase 4: @ares/dev-test-server", status: "done", priority: "high", kind: "milestone", profile_id: 1, metadata: { start_date: toIso(today.getTime() - 8 * day), end_date: toIso(today.getTime() - 4 * day), estimate: 4 * day, assignee: "Roberto" } },
    { id: 5, project_id: 1, title: "Fase 5: @ares/file-sync", status: "done", priority: "high", kind: "milestone", profile_id: 1, metadata: { start_date: toIso(today.getTime() - 4 * day), end_date: toIso(today.getTime()), estimate: 4 * day, assignee: "Roberto" } },
    { id: 6, project_id: 1, title: "Fase 6: @ares/project-manager + Gantt", status: "in-progress", priority: "high", kind: "milestone", profile_id: 1, metadata: { start_date: toIso(today.getTime()), end_date: toIso(today.getTime() + 2 * day), estimate: 2 * day, assignee: "Roberto" } },
    { id: 7, project_id: 1, title: "Fase 7: @ares/db-client", status: "open", priority: "medium", kind: "milestone", profile_id: 1, metadata: { start_date: toIso(today.getTime() + 2 * day), end_date: toIso(today.getTime() + 4 * day), estimate: 2 * day, assignee: "Roberto" } },
    { id: 8, project_id: 1, title: "Fase 8: @ares/ai-3rd-party", status: "open", priority: "low", kind: "milestone", profile_id: 1, metadata: { start_date: toIso(today.getTime() + 4 * day), end_date: toIso(today.getTime() + 7 * day), estimate: 3 * day, assignee: "Roberto" } },
    { id: 9, project_id: 1, title: "Setup datasource MySQL", status: "done", priority: "normal", kind: "task", profile_id: 1, metadata: { start_date: toIso(today.getTime() - 18 * day), end_date: toIso(today.getTime() - 17 * day), estimate: 1 * day, assignee: "Ops" } },
    { id: 10, project_id: 1, title: "Documentazione moduli", status: "in-progress", priority: "normal", kind: "task", profile_id: 1, metadata: { start_date: toIso(today.getTime() - 1 * day), end_date: toIso(today.getTime() + 1 * day), estimate: 2 * day, assignee: "Docs" } }
  ];
  const jobRuns = [
    { id: 101, project_id: 1, name: "scd:build aReS", job_name: "scd:build", status: "DONE", started_at: today.getTime() - 2 * day + 9 * 3600 * 1000, completed_at: today.getTime() - 2 * day + 9 * 3600 * 1000 + 180000, duration_ms: 180000 },
    { id: 102, project_id: 1, name: "core-dev:migration:run", job_name: "core-dev:migration:run", status: "DONE", started_at: today.getTime() - 1 * day + 10 * 3600 * 1000, completed_at: today.getTime() - 1 * day + 10 * 3600 * 1000 + 60000, duration_ms: 60000 },
    { id: 103, project_id: 1, name: "scd:git-status", job_name: "scd:git-status", status: "RUNNING", started_at: today.getTime() - 30 * 60 * 1000, duration_ms: null, completed_at: null }
  ];
  return { projects, tasks, jobRuns };
}

export function aReSInitialize(aReS) {
  aReS.projectManager = {
    buildGanttTimeline,
    exportMermaidGantt,
    validateTimeline,
    summarizeProject,
    extractPlanningMetadata,
    mapJobRunsToTimelineItems,
    buildSampleDataset
  };
  return aReS;
}

function emitResult(argv, payload, options = {}) {
  const out = argv.json ? JSON.stringify({ ok: true, ...payload }, null, 2) : (options.human || "");
  if (argv.output) {
    createDirectory(path.dirname(path.resolve(argv.output)), true);
    setFileContentSync(path.resolve(argv.output), out, "utf-8");
    if (!argv.json) {
      process.stdout.write(`Scritto output su ${path.resolve(argv.output)}\n`);
    } else {
      process.stdout.write(JSON.stringify({ ok: true, wroteTo: path.resolve(argv.output) }, null, 2) + "\n");
    }
  } else {
    process.stdout.write(out + (out.endsWith("\n") ? "" : "\n"));
  }
}

function loadInputDatasets(argv) {
  if (argv.sample) return buildSampleDataset();
  const root = argv["datasets-dir"] || process.cwd();
  const projects = readJsonFileOrNull(path.join(root, "projects.json")) || [];
  const tasks = readJsonFileOrNull(path.join(root, "tasks.json")) || [];
  const jobRuns = readJsonFileOrNull(path.join(root, "job_runs.json")) || [];
  return { projects, tasks, jobRuns };
}

function filterByProject(dataset, projectFilter) {
  if (!projectFilter) return dataset;
  const proj = (dataset.projects || []).find((p) => String(p.id) === String(projectFilter) || p.name === projectFilter);
  const projectId = proj ? proj.id : (Number.isFinite(Number(projectFilter)) ? Number(projectFilter) : null);
  return {
    projects: proj ? [proj] : (dataset.projects || []),
    tasks: (dataset.tasks || []).filter((t) => projectId == null || t.project_id === projectId),
    jobRuns: (dataset.jobRuns || []).filter((j) => projectId == null || j.project_id === projectId)
  };
}

function formatHumanGanttText(timeline) {
  const rows = [];
  rows.push(`# Gantt Report`);
  rows.push(`Generato: ${new Date(timeline.generatedAt).toISOString()}`);
  rows.push(`Task pianificate: ${timeline.taskCount} | Job rilevati: ${timeline.jobCount} | Track: ${timeline.tracks.length}`);
  if (timeline.bounds) {
    rows.push(`Banda temporale: ${toIso(timeline.bounds.start)} → ${toIso(timeline.bounds.end)} (${formatDuration(timeline.bounds.duration)})`);
  }
  rows.push("");
  rows.push("## Track items");
  for (const [track, items] of Object.entries(timeline.byTrack)) {
    rows.push(`\n### ${track}`);
    for (const item of sortByStart(items)) {
      const s = toIso(item.start) || "-";
      const e = toIso(item.end) || "-";
      const dur = item.duration != null ? formatDuration(item.duration) : "?";
      rows.push(`- [${item.kind || "item"}] ${item.label || item.title || `#${item.id}`} — ${s} → ${e} (${dur}) [status:${item.status || "n/a"}]`);
    }
  }
  if (timeline.conflicts.length) {
    rows.push("\n## Conflitti (overlap)");
    for (const c of timeline.conflicts) {
      rows.push(`- track="${c.track}" overlap=${formatDuration(c.overlap.duration)}`);
    }
  }
  if (timeline.gaps.length) {
    rows.push("\n## Gaps");
    for (const g of timeline.gaps) rows.push(`- ${toIso(g.start)} → ${toIso(g.end)} (${formatDuration(g.duration)})`);
  }
  if (timeline.summary) {
    rows.push("\n## Summary");
    rows.push(`- item totali: ${timeline.summary.itemCount}`);
    rows.push(`- durata totale lorda: ${formatDuration(timeline.summary.totalDuration)}`);
    rows.push(`- durata coperta (merge overlap): ${formatDuration(timeline.summary.coveredDuration)}`);
    rows.push(`- durata gap: ${formatDuration(timeline.summary.gapDuration)}`);
    rows.push(`- gap medio: ${formatDuration(timeline.summary.averageGap)}`);
  }
  return rows.join("\n");
}

function slugify(str = "") {
  return String(str).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "project";
}

function resolveAresGanttDir(argv) {
  const runtimeRoot = argv["datasets-dir"] || process.cwd();
  const dir = path.join(runtimeRoot, ".ares", "gantt");
  createDirectory(dir, true);
  return dir;
}

const yargsInstance = yargs(hideBin(process.argv))
  .scriptName("ares-project-manager")
  .option("json", JSON_OUTPUT_FLAG)
  .option("output", OUTPUT_OPTION)
  .option("sample", { type: "boolean", default: false, describe: "Usa un dataset campione (tasks + job + progetti Fasi 1-8 aReS)" })
  .option("datasets-dir", { type: "string", describe: "Directory contenente projects.json / tasks.json / job_runs.json (default: cwd)" })
  .option("default-task-duration-ms", { type: "number", default: 86400000, describe: "Durata di default per task senza end (ms)" });

yargsInstance
  .command("test", "Smoke test di tutte le API di planning/Gantt", () => {}, (argv) => {
    const ds = buildSampleDataset();
    const timeline = buildGanttTimeline(ds, { groupBy: argv.groupBy || "priority" });
    const validation = validateTimeline(timeline);
    const project = ds.projects[0];
    const summary = summarizeProject(project, timeline);
    const mermaid = exportMermaidGantt(timeline, { title: project ? project.name : "Sample" });
    const human = `SMOKE TEST @ares/project-manager\n===============================\nTimeline items: ${timeline.items.length} (tasks=${timeline.taskCount}, jobs=${timeline.jobCount})\nTracks: ${timeline.tracks.join(", ")}\nValidation valid: ${validation.valid} | conflicts=${validation.conflictCount} | gaps=${validation.gapCount}\nSummary generatedAt: ${new Date(summary.generatedAt).toISOString()}\nCritical path items: ${summary.criticalPath.length}\nMermaid Gantt length: ${mermaid.length} chars\n[OK] smoke test completato con successo.`;
    emitResult(argv, {
      smoke: "ok",
      timeline: {
        items: timeline.items.length,
        taskCount: timeline.taskCount,
        jobCount: timeline.jobCount,
        tracks: timeline.tracks,
        bounds: timeline.bounds ? { start: toIso(timeline.bounds.start), end: toIso(timeline.bounds.end), durationMs: timeline.bounds.duration } : null
      },
      validation,
      summary: {
        counts: summary.counts,
        valid: summary.valid,
        criticalPathLength: summary.criticalPath.length
      },
      sampleDataset: {
        projectName: project ? project.name : null,
        mermaidPreviewChars: mermaid.length
      }
    }, { human });
  })
  .command({
    command: "gantt",
    describe: "Comandi di pianificazione e timeline Gantt",
    builder: (y) => y
      .command(
        "build",
        "Costruisce la timeline Gantt filtrata e la esporta in vari formati (default output .ares/gantt)",
        (yy) => yy
          .option("project", PROJECT_FILTER_OPTION)
          .option("group-by", GROUP_BY_OPTION)
          .option("format", FORMAT_OPTION),
        (argv) => {
          const ds = filterByProject(loadInputDatasets(argv), argv.project);
          const timeline = buildGanttTimeline(ds, { groupBy: argv.groupBy, defaultTaskDurationMs: argv.defaultTaskDurationMs });
          const project = ds.projects?.[0];
          const ext = argv.format === "json" ? "json" : argv.format === "mermaid" ? "mmd" : "txt";
          const ganttDir = resolveAresGanttDir(argv);
          const effective = {
            ...argv,
            output: argv.output ? path.resolve(argv.output) : path.join(ganttDir, `${slugify(project?.name)}-gantt.${ext}`)
          };
          if (argv.format === "mermaid") {
            const mm = exportMermaidGantt(timeline, { title: project ? project.name : "Gantt" });
            emitResult(effective, { format: "mermaid", timeline, mermaid: mm }, { human: mm });
          } else if (argv.format === "json") {
            emitResult(effective, { format: "json", timeline }, { human: formatHumanGanttText(timeline) });
          } else {
            emitResult(effective, { format: "text", timeline }, { human: formatHumanGanttText(timeline) });
          }
        }
      )
      .command(
        "validate",
        "Rileva conflitti, gap e calcola critical path della timeline",
        (yy) => yy.option("project", PROJECT_FILTER_OPTION).option("group-by", GROUP_BY_OPTION),
        (argv) => {
          const ds = filterByProject(loadInputDatasets(argv), argv.project);
          const timeline = buildGanttTimeline(ds, { groupBy: argv.groupBy, defaultTaskDurationMs: argv.defaultTaskDurationMs });
          const validation = validateTimeline(timeline);
          const human = [
            `VALIDATION REPORT`,
            `valida: ${validation.valid ? "SI" : "NO"}`,
            `conflitti: ${validation.conflictCount}`,
            `gap: ${validation.gapCount}`,
            `durata totale gap non coperti: ${formatDuration(validation.uncoveredDurationMs)}`,
            `critical path items: ${validation.criticalPath.length}`,
            ...validation.issues.map((i) => ` - [${i.type}] ${i.message}`)
          ].join("\n");
          emitResult(argv, { validation, timeline: { bounds: timeline.bounds, taskCount: timeline.taskCount, jobCount: timeline.jobCount } }, { human });
        }
      )
      .command(
        "sample",
        "Stampa il dataset campione completo (JSON o Mermaid)",
        (yy) => yy.option("format", FORMAT_OPTION),
        (argv) => {
          const ds = buildSampleDataset();
          const timeline = buildGanttTimeline(ds, { groupBy: argv.groupBy || "priority" });
          if (argv.format === "mermaid") {
            const mm = exportMermaidGantt(timeline, { title: ds.projects[0]?.name });
            emitResult(argv, { format: "mermaid", mermaid: mm, sampleDataset: ds }, { human: mm });
          } else if (argv.format === "json") {
            emitResult(argv, { format: "json", sampleDataset: ds, timeline }, { human: formatHumanGanttText(timeline) });
          } else {
            emitResult(argv, { format: "text", sampleDataset: ds, timeline }, { human: formatHumanGanttText(timeline) });
          }
        }
      )
      .demandCommand(1, "Sottocomando gantt richiesto: [build|validate|sample]"),
    handler: () => {}
  })
  .command("tasks timeline", "Elenca le task con tempistiche normalizzate, raggruppate", (y) => y.option("project", PROJECT_FILTER_OPTION).option("group-by", GROUP_BY_OPTION), (argv) => {
    const ds = filterByProject(loadInputDatasets(argv), argv.project);
    const timeline = buildGanttTimeline(ds, { groupBy: argv.groupBy, defaultTaskDurationMs: argv.defaultTaskDurationMs });
    const rows = [];
    rows.push("ID | STATUS | PRIORITY | TITLE | START | END | DURATION | TRACK");
    for (const item of timeline.items.filter((i) => i.kind === "task")) {
      rows.push(`${item.id} | ${item.status} | ${item.priority} | ${item.label} | ${toIso(item.start)} | ${toIso(item.end)} | ${formatDuration(item.duration)} | ${item.track}`);
    }
    emitResult(argv, {
      tasks: timeline.items.filter((i) => i.kind === "task").map((i) => ({
        id: i.id, label: i.label, status: i.status, priority: i.priority, kind: i.kind, track: i.track,
        start: toIso(i.start), end: toIso(i.end), durationMs: i.duration
      })),
      tracks: timeline.tracks
    }, { human: rows.join("\n") });
  })
  .command("projects summary", "Riepilogo KPI per progetto (durate, coverage, critical path)", (y) => y.option("project", PROJECT_FILTER_OPTION).option("group-by", GROUP_BY_OPTION), (argv) => {
    const ds = filterByProject(loadInputDatasets(argv), argv.project);
    const project = ds.projects?.[0] || null;
    const timeline = buildGanttTimeline(ds, { groupBy: argv.groupBy, defaultTaskDurationMs: argv.defaultTaskDurationMs });
    const summary = summarizeProject(project, timeline);
    const human = [
      `PROJECT SUMMARY ${project ? `- ${project.name} (id=${project.id})` : ""}`,
      `banda: ${summary.timelineBounds ? `${summary.timelineBounds.start} → ${summary.timelineBounds.end} (${summary.timelineBounds.durationHuman})` : "n/d"}`,
      `task: ${summary.counts.tasks} | job: ${summary.counts.jobs} | track: ${summary.counts.tracks}`,
      summary.durations ? [
        `durata lorda items: ${summary.durations.totalItemDurationHuman}`,
        `copertura (overlap merge): ${summary.durations.coveredDurationHuman}`,
        `gap: ${summary.durations.gapDurationHuman} (medio: ${formatDuration(summary.durations.averageGapMs || 0)})`
      ].join("\n") : "",
      `conflitti: ${summary.counts.conflicts} | gap: ${summary.counts.gaps}`,
      `critical path (${summary.criticalPath.length} items):`,
      ...summary.criticalPath.map((c, idx) => `  ${idx + 1}. [${c.track}] ${c.label} — ${c.start} → ${c.end}`)
    ].filter(Boolean).join("\n");
    emitResult(argv, { summary }, { human });
  })
  .demandCommand(1, "Seleziona un comando: test, gantt, tasks timeline, projects summary")
  .help("h")
  .alias("h", "help")
  .strict();

if (process.argv[1] && process.argv[1].endsWith("index.js")) {
  yargsInstance.parseAsync();
}

export default {
  aReSInitialize,
  buildGanttTimeline,
  exportMermaidGantt,
  validateTimeline,
  summarizeProject,
  extractPlanningMetadata,
  mapJobRunsToTimelineItems,
  buildSampleDataset,
  buildTrackKey
};
