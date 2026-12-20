#!/usr/bin/env node
import { Command } from 'commander';
import { getStore, resolveMilestoneRef } from '../core/store.ts';
import { SYM_DONE, SYM_TODO, statusSym, milestoneStatusSym, riskStatusSym } from '../core/symbols.ts';
import type { Milestone, MilestoneStatus, Project, ProjectStatus, Risk, RiskSeverity, RiskStatus, Task, TaskPriority } from '../core/types.ts';
import { isValidDateString } from '../core/dateUtils.ts';

const program = new Command();

let jsonMode = false;

function printJson(value: unknown): void {
  console.log(JSON.stringify(value));
}

// Concurrent-edit protection (requirements 1.4): a refused write records a
// save error on the store instead of throwing, so the TUI can show it in
// the status bar. CLI turns it into exit 1 (+ JSON error in json mode).
function failIfSaveError(store: { getSaveError(): string | undefined }): boolean {
  const error = store.getSaveError();
  if (!error) return false;
  fail(error);
  return true;
}

function fail(message: string): void {
  if (jsonMode) {
    printJson({ error: message });
  } else {
    console.error(message);
  }
  process.exitCode = 1;
}

// JSON schema (AI contract, FR-32): field names match domain types in
// src/core/types.ts; `preserved` (raw markdown) is excluded; absent optional
// fields are null. Lists are arrays (empty when none). Errors are
// {"error": "..."} on stdout with a non-zero exit code.
function projectJson(p: Project) {
  return {
    id: p.id,
    title: p.title,
    description: p.description,
    created: p.created,
    modified: p.modified,
    tags: p.tags,
    milestones: p.milestones,
    milestoneChanges: p.milestoneChanges,
    risks: p.risks,
    taskIds: p.taskIds,
    status: p.status ?? null,
    github: p.github ?? null,
    localDir: p.localDir ?? null,
  };
}

function taskJson(t: Task) {
  return {
    id: t.id,
    title: t.title,
    description: t.description,
    status: t.status,
    created: t.created,
    modified: t.modified,
    tags: t.tags,
    project: t.project ?? null,
    parent: t.parent ?? null,
    dueDate: t.dueDate ?? null,
    milestone: t.milestone ?? null,
    priority: t.priority ?? null,
    completedAt: t.completedAt ?? null,
    inlineSubtasks: t.inlineSubtasks,
    fileSubtaskIds: t.fileSubtaskIds,
  };
}

function milestoneJson(projectId: string, index: number, m: Milestone) {
  return { projectId, index, date: m.date, title: m.title, status: m.status };
}

function riskJson(projectId: string, index: number, r: Risk) {
  return { projectId, index, severity: r.severity, status: r.status, description: r.description };
}

// Milestone ref (requirements 1.4): `YYYY-MM-DD`, or `YYYY-MM-DD:title`
// when several milestones share a date. Returns an error message, or
// undefined when the ref resolves to exactly one milestone.
function milestoneRefError(project: Project, ref: string): string | undefined {
  const resolved = resolveMilestoneRef(project, ref);
  if (resolved.status === 'ok') return undefined;
  if (resolved.status === 'ambiguous') {
    return `Ambiguous milestone ref: ${ref}. Use YYYY-MM-DD:title to pick one.`;
  }
  return `Milestone "${ref}" not found in project "${project.id}". Use a milestone date (YYYY-MM-DD) or YYYY-MM-DD:title.`;
}

function parseIndex(raw: string): number | undefined {
  if (!/^\d+$/.test(raw)) return undefined;
  return Number(raw);
}

program
  .name('dtask')
  .description('Obsidian-compatible markdown task manager')
  .version('0.1.0')
  .option('--json', 'Output JSON (machine-readable, for AI/scripts)');

program.hook('preAction', (thisCommand, actionCommand) => {
  jsonMode = Boolean(thisCommand.opts().json || actionCommand.opts().json);
});

const projectCmd = program.command('project').description('Manage projects');

projectCmd
  .command('list')
  .description('List all projects')
  .option('--json', 'Output JSON')
  .action(() => {
    const store = getStore();
    const projects = store.getProjects();
    if (jsonMode) {
      printJson(projects.map(projectJson));
      return;
    }
    if (projects.length === 0) {
      console.log('No projects found.');
      return;
    }
    for (const p of projects) {
      const taskCount = p.taskIds.length;
      const doneMilestones = p.milestones.filter(m => m.status === 'done').length;
      console.log(`${p.id}  ${p.title}  [${p.status ?? 'active'}]  [${doneMilestones}/${p.milestones.length} milestones]  (${taskCount} tasks)`);
    }
  });

projectCmd
  .command('create <name>')
  .description('Create a new project')
  .option('-d, --description <desc>', 'Project description')
  .option('--status <status>', 'Project status (active|done|archived)')
  .option('--json', 'Output JSON')
  .action((name: string, options: { description?: string; status?: string }) => {
    const status = options.status?.toLowerCase();
    if (status !== undefined && !['active', 'done', 'archived'].includes(status)) {
      fail(`Invalid status: ${options.status}. Use: active, done, archived`);
      return;
    }
    const store = getStore();
    const project = store.createProject(name, options.description || '', status as ProjectStatus | undefined);
    if (failIfSaveError(store)) return;
    if (jsonMode) {
      printJson(projectJson(project));
      return;
    }
    console.log(`Created project: ${project.id} (${project.title})`);
  });

projectCmd
  .command('show <id>')
  .description('Show project details')
  .option('--json', 'Output JSON')
  .action((id: string) => {
    const store = getStore();
    const p = store.getProject(id);
    if (!p) {
      fail(`Project "${id}" not found.`);
      return;
    }
    if (jsonMode) {
      printJson(projectJson(p));
      return;
    }
    console.log(`# ${p.title}`);
    console.log(`ID: ${p.id}`);
    console.log(`Description: ${p.description}`);
    console.log(`Status: ${p.status ?? 'active'}`);
    console.log(`Created: ${p.created}  Modified: ${p.modified}`);
    if (p.milestones.length > 0) {
      console.log('\nMilestones:');
      for (const m of p.milestones) {
        const sym = milestoneStatusSym(m.status);
        console.log(`  ${sym} ${m.date}: ${m.title}`);
      }
    }
    if (p.risks.length > 0) {
      console.log('\nRisks:');
      for (const r of p.risks) {
        const sev = r.severity.charAt(0).toUpperCase() + r.severity.slice(1);
        console.log(`  ${riskStatusSym(r.status)} ${sev}: ${r.description}`);
      }
    }
    if (p.taskIds.length > 0) {
      console.log(`\nTasks (${p.taskIds.length}):`);
      for (const tid of p.taskIds) {
        const t = store.getTask(tid);
        if (t) {
          const sym = statusSym(t.status);
          console.log(`  ${sym} ${t.title} [${t.status}]`);
        }
      }
    }
  });

projectCmd
  .command('status <id> <status>')
  .description('Set project status (active|done|archived; archived hides on Dashboard)')
  .option('--json', 'Output JSON')
  .action((id: string, statusRaw: string) => {
    const status = statusRaw.toLowerCase();
    if (!['active', 'done', 'archived'].includes(status)) {
      fail(`Invalid status: ${statusRaw}. Use: active, done, archived`);
      return;
    }
    const store = getStore();
    const updated = store.setProjectStatus(id, status as ProjectStatus);
    if (!updated) {
      fail(`Project "${id}" not found.`);
      return;
    }
    if (failIfSaveError(store)) return;
    if (jsonMode) {
      printJson(projectJson(updated));
      return;
    }
    console.log(`Updated project ${id} status \u2192 ${status}`);
  });

projectCmd
  .command('delete <id>')
  .description('Delete a project and all its tasks')
  .option('--json', 'Output JSON')
  .action((id: string) => {
    const store = getStore();
    const p = store.getProject(id);
    if (!p) {
      fail(`Project "${id}" not found.`);
      return;
    }
    store.deleteProject(id);
    if (failIfSaveError(store)) return;
    if (jsonMode) {
      printJson({ deleted: true, id });
      return;
    }
    console.log(`Deleted project: ${id}`);
  });

const taskCmd = program.command('task').description('Manage tasks');

taskCmd
  .command('list [projectId]')
  .description('List tasks (optionally filtered by project)')
  .option('--json', 'Output JSON')
  .action((projectId?: string) => {
    const store = getStore();
    if (projectId && !store.getProject(projectId)) {
      fail(`Project "${projectId}" not found.`);
      return;
    }
    const tasks = store.getTasks(projectId);
    if (jsonMode) {
      printJson(tasks.map(taskJson));
      return;
    }
    if (tasks.length === 0) {
      console.log('No tasks found.');
      return;
    }
    for (const t of tasks) {
      const sym = statusSym(t.status);
      const tags = t.tags.length > 0 ? ` [${t.tags.join(', ')}]` : '';
      console.log(`${sym} ${t.id}  ${t.title}${tags}`);
    }
  });

taskCmd
  .command('create <projectId> <title>')
  .description('Create a new task in a project')
  .option('-d, --description <desc>', 'Task description')
  .option('--due <date>', 'Due date (YYYY-MM-DD)')
  .option('--milestone <ref>', 'Link to a milestone by date (YYYY-MM-DD, or YYYY-MM-DD:title)')
  .option('--priority <level>', 'Priority (high|medium|low)')
  .option('--json', 'Output JSON')
  .action((projectId: string, title: string, options: { description?: string; due?: string; milestone?: string; priority?: string }) => {
    const priority = options.priority?.toLowerCase();
    if (priority !== undefined && !['high', 'medium', 'low'].includes(priority)) {
      fail(`Invalid priority: ${options.priority}. Use: high, medium, low`);
      return;
    }
    if (options.due !== undefined && !isValidDateString(options.due)) {
      fail(`Invalid due date: ${options.due}. Use: YYYY-MM-DD`);
      return;
    }
    const store = getStore();
    const p = store.getProject(projectId);
    if (!p) {
      fail(`Project "${projectId}" not found.`);
      return;
    }
    if (options.milestone !== undefined) {
      const error = milestoneRefError(p, options.milestone);
      if (error) {
        fail(error);
        return;
      }
    }
    const task = store.createTask(projectId, title, options.description, options.due, options.milestone, priority as TaskPriority | undefined);
    if (failIfSaveError(store)) return;
    if (jsonMode) {
      printJson(taskJson(task));
      return;
    }
    console.log(`Created task: ${task.id} (${task.title})`);
  });

taskCmd
  .command('show <id>')
  .description('Show task details')
  .option('--json', 'Output JSON')
  .action((id: string) => {
    const store = getStore();
    const t = store.getTask(id);
    if (!t) {
      fail(`Task "${id}" not found.`);
      return;
    }
    if (jsonMode) {
      printJson(taskJson(t));
      return;
    }
    console.log(`# ${t.title}`);
    console.log(`ID: ${t.id}`);
    console.log(`Status: ${statusSym(t.status)} ${t.status}`);
    if (t.dueDate) console.log(`DueDate: ${t.dueDate}`);
    if (t.milestone) console.log(`Milestone: ${t.milestone}`);
    if (t.priority) console.log(`Priority: ${t.priority}`);
    if (t.parent) console.log(`Parent: ${t.parent}`);
    console.log(`Description: ${t.description}`);
    if (t.inlineSubtasks.length > 0) {
      console.log('\nSubtasks:');
      for (const s of t.inlineSubtasks) {
        console.log(`  ${s.done ? SYM_DONE : SYM_TODO} ${s.text}`);
      }
    }
    if (t.fileSubtaskIds.length > 0) {
      console.log('\nFile subtasks:');
      for (const sid of t.fileSubtaskIds) {
        const child = store.getTask(sid);
        console.log(`  - ${child ? child.title : sid} [${sid}]`);
      }
    }
  });

taskCmd
  .command('status <id> <status>')
  .description('Set task status (todo|in-progress|done)')
  .option('--json', 'Output JSON')
  .action((id: string, status: string) => {
    const store = getStore();
    const valid = ['todo', 'in-progress', 'done'];
    if (!valid.includes(status)) {
      fail(`Invalid status: ${status}. Use: todo, in-progress, done`);
      return;
    }
    const t = store.getTask(id);
    if (!t) {
      fail(`Task "${id}" not found.`);
      return;
    }
    store.updateTaskStatus(id, status as 'todo' | 'in-progress' | 'done');
    if (failIfSaveError(store)) return;
    if (jsonMode) {
      printJson(taskJson(store.getTask(id)!));
      return;
    }
    console.log(`Updated task ${id} \u2192 ${status}`);
  });

taskCmd
  .command('priority <id> <level>')
  .description('Set task priority (high|medium|low, or "none" to clear)')
  .option('--json', 'Output JSON')
  .action((id: string, levelRaw: string) => {
    const level = levelRaw.toLowerCase();
    if (!['high', 'medium', 'low', 'none'].includes(level)) {
      fail(`Invalid priority: ${levelRaw}. Use: high, medium, low, none`);
      return;
    }
    const store = getStore();
    if (!store.getTask(id)) {
      fail(`Task "${id}" not found.`);
      return;
    }
    const updated = store.setTaskPriority(id, level === 'none' ? undefined : level as TaskPriority)!;
    if (failIfSaveError(store)) return;
    if (jsonMode) {
      printJson(taskJson(updated));
      return;
    }
    console.log(`Updated task ${id} priority \u2192 ${level}`);
  });

taskCmd
  .command('delete <id>')
  .description('Delete a task')
  .option('--json', 'Output JSON')
  .action((id: string) => {
    const store = getStore();
    const t = store.getTask(id);
    if (!t) {
      fail(`Task "${id}" not found.`);
      return;
    }
    store.deleteTask(id);
    if (failIfSaveError(store)) return;
    if (jsonMode) {
      printJson({ deleted: true, id });
      return;
    }
    console.log(`Deleted task: ${id}`);
  });

taskCmd
  .command('move <id> <projectId>')
  .description('Move a task to another project (use "none" to make it an orphan)')
  .option('--json', 'Output JSON')
  .action((id: string, projectId: string) => {
    const store = getStore();
    const t = store.getTask(id);
    if (!t) {
      fail(`Task "${id}" not found.`);
      return;
    }
    if (projectId !== 'none' && !store.getProject(projectId)) {
      fail(`Project "${projectId}" not found.`);
      return;
    }
    const moved = store.moveTask(id, projectId === 'none' ? undefined : projectId);
    if (failIfSaveError(store)) return;
    if (!moved) {
      fail(`Task "${id}" not found.`);
      return;
    }
    if (jsonMode) {
      printJson(taskJson(moved));
      return;
    }
    console.log(`Moved task: ${id} (${moved.title}) → ${projectId}`);
  });

taskCmd
  .command('rename <id> <title...>')
  .description('Rename a task (filename slug follows, id stays stable)')
  .option('--json', 'Output JSON')
  .action((id: string, titleParts: string[]) => {
    const title = titleParts.join(' ').trim();
    if (!title) {
      fail('Missing title: provide a new title.');
      return;
    }
    const store = getStore();
    const t = store.getTask(id);
    if (!t) {
      fail(`Task "${id}" not found.`);
      return;
    }
    store.updateTaskTitle(id, title);
    if (failIfSaveError(store)) return;
    if (jsonMode) {
      printJson(taskJson(store.getTask(id)!));
      return;
    }
    console.log(`Renamed task: ${id} (${title})`);
  });

taskCmd
  .command('milestone <id> <ref>')
  .description('Link a task to a milestone by date (YYYY-MM-DD or YYYY-MM-DD:title), or unlink with "none"')
  .option('--json', 'Output JSON')
  .action((id: string, ref: string) => {
    const store = getStore();
    const t = store.getTask(id);
    if (!t) {
      fail(`Task "${id}" not found.`);
      return;
    }
    if (!t.project || !store.getProject(t.project)) {
      fail(`Task "${id}" has no project; milestone links need a project.`);
      return;
    }
    if (ref !== 'none') {
      const error = milestoneRefError(store.getProject(t.project)!, ref);
      if (error) {
        fail(error);
        return;
      }
    }
    const linked = store.linkTaskMilestone(id, ref === 'none' ? undefined : ref);
    if (failIfSaveError(store)) return;
    if (!linked) {
      fail(`Milestone "${ref}" not found in project "${t.project}".`);
      return;
    }
    if (jsonMode) {
      printJson(taskJson(linked));
      return;
    }
    console.log(ref === 'none'
      ? `Unlinked task: ${id} (${linked.title}) from milestone`
      : `Linked task: ${id} (${linked.title}) → milestone ${ref}`);
  });

const milestoneCmd = program.command('milestone').description('Manage project milestones');

milestoneCmd
  .command('list <projectId>')
  .description('List milestones for a project')
  .option('--json', 'Output JSON')
  .action((projectId: string) => {
    const store = getStore();
    const p = store.getProject(projectId);
    if (!p) {
      fail(`Project "${projectId}" not found.`);
      return;
    }
    if (jsonMode) {
      printJson(p.milestones.map((m, index) => milestoneJson(projectId, index, m)));
      return;
    }
    if (p.milestones.length === 0) {
      console.log('No milestones found.');
      return;
    }
    p.milestones.forEach((m, index) => {
      console.log(`[${index}] ${milestoneStatusSym(m.status)} ${m.date}: ${m.title}`);
    });
  });

milestoneCmd
  .command('add <projectId> <date> <title>')
  .description('Add a milestone to a project')
  .option('--json', 'Output JSON')
  .action((projectId: string, date: string, title: string) => {
    const store = getStore();
    const status = store.addMilestone(projectId, date, title);
    if (status === undefined) {
      fail(`Project "${projectId}" not found.`);
      return;
    }
    if (failIfSaveError(store)) return;
    if (jsonMode) {
      const p = store.getProject(projectId)!;
      const index = p.milestones.length - 1;
      printJson(milestoneJson(projectId, index, p.milestones[index]!));
      return;
    }
    console.log(`Added milestone to ${projectId}: ${date} ${title}`);
  });

milestoneCmd
  .command('update <projectId> <index> <status>')
  .description('Set milestone status (future|active|done)')
  .option('--json', 'Output JSON')
  .action((projectId: string, indexRaw: string, status: string) => {
    const valid = ['future', 'active', 'done'];
    if (!valid.includes(status)) {
      fail(`Invalid status: ${status}. Use: future, active, done`);
      return;
    }
    const index = parseIndex(indexRaw);
    if (index === undefined) {
      fail(`Invalid index: ${indexRaw}. Use a non-negative integer.`);
      return;
    }
    const store = getStore();
    const p = store.getProject(projectId);
    if (!p) {
      fail(`Project "${projectId}" not found.`);
      return;
    }
    if (!p.milestones[index]) {
      fail(`Milestone index ${index} not found in project "${projectId}".`);
      return;
    }
    store.updateMilestoneStatus(projectId, index, status as MilestoneStatus);
    if (failIfSaveError(store)) return;
    if (jsonMode) {
      printJson(milestoneJson(projectId, index, store.getProject(projectId)!.milestones[index]!));
      return;
    }
    console.log(`Updated milestone ${index} → ${status}`);
  });

milestoneCmd
  .command('set-date <projectId> <index> <date> <reason...>')
  .description('Set milestone date with a required reason (YYYY-MM-DD)')
  .option('--json', 'Output JSON')
  .action((projectId: string, indexRaw: string, date: string, reasonParts: string[]) => {
    const reason = reasonParts.join(' ');
    if (!reason) {
      fail('Missing reason: provide a reason for the date change.');
      return;
    }
    if (!isValidDateString(date)) {
      fail(`Invalid date: ${date}. Use: YYYY-MM-DD`);
      return;
    }
    const index = parseIndex(indexRaw);
    if (index === undefined) {
      fail(`Invalid index: ${indexRaw}. Use a non-negative integer.`);
      return;
    }
    const store = getStore();
    const p = store.getProject(projectId);
    if (!p) {
      fail(`Project "${projectId}" not found.`);
      return;
    }
    if (!store.updateMilestoneDate(projectId, index, date, reason)) {
      fail(`Milestone index ${index} not found in project "${projectId}".`);
      return;
    }
    if (failIfSaveError(store)) return;
    if (jsonMode) {
      printJson(milestoneJson(projectId, index, store.getProject(projectId)!.milestones[index]!));
      return;
    }
    console.log(`Updated milestone ${index} → ${date}`);
  });

const riskCmd = program.command('risk').description('Manage project risks');

riskCmd
  .command('list <projectId>')
  .description('List risks for a project')
  .option('--json', 'Output JSON')
  .action((projectId: string) => {
    const store = getStore();
    const p = store.getProject(projectId);
    if (!p) {
      fail(`Project "${projectId}" not found.`);
      return;
    }
    if (jsonMode) {
      printJson(p.risks.map((r, index) => riskJson(projectId, index, r)));
      return;
    }
    if (p.risks.length === 0) {
      console.log('No risks found.');
      return;
    }
    p.risks.forEach((r, index) => {
      const severity = r.severity.charAt(0).toUpperCase() + r.severity.slice(1);
      console.log(`[${index}] ${riskStatusSym(r.status)} ${severity}: ${r.description}`);
    });
  });

riskCmd
  .command('add <projectId> <severity> <description...>')
  .description('Add a risk to a project (severity: high|medium|low)')
  .option('--json', 'Output JSON')
  .action((projectId: string, severityRaw: string, descriptionParts: string[]) => {
    const severity = severityRaw.toLowerCase();
    if (!['high', 'medium', 'low'].includes(severity)) {
      fail(`Invalid severity: ${severityRaw}. Use: high, medium, low`);
      return;
    }
    const description = descriptionParts.join(' ');
    if (!description) {
      fail('Missing description: provide a risk description.');
      return;
    }
    const store = getStore();
    if (!store.getProject(projectId)) {
      fail(`Project "${projectId}" not found.`);
      return;
    }
    const risk = store.addRisk(projectId, severity as RiskSeverity, description)!;
    if (failIfSaveError(store)) return;
    if (jsonMode) {
      const index = store.getProject(projectId)!.risks.length - 1;
      printJson(riskJson(projectId, index, risk));
      return;
    }
    console.log(`Added risk to ${projectId}: ${severity} ${description}`);
  });

// Risk status is forward-only (requirements 4.5): open → progress → closed.
// Backward transitions are rejected; staying in the same status is a no-op success.
const RISK_STATUS_ORDER: RiskStatus[] = ['open', 'progress', 'closed'];

riskCmd
  .command('update <projectId> <index> <status>')
  .description('Set risk status (open|progress|closed, forward-only)')
  .option('--json', 'Output JSON')
  .action((projectId: string, indexRaw: string, statusRaw: string) => {
    const status = statusRaw.toLowerCase();
    if (!RISK_STATUS_ORDER.includes(status as RiskStatus)) {
      fail(`Invalid status: ${statusRaw}. Use: open, progress, closed`);
      return;
    }
    const index = parseIndex(indexRaw);
    if (index === undefined) {
      fail(`Invalid index: ${indexRaw}. Use a non-negative integer.`);
      return;
    }
    const store = getStore();
    const p = store.getProject(projectId);
    if (!p) {
      fail(`Project "${projectId}" not found.`);
      return;
    }
    const risk = p.risks[index];
    if (!risk) {
      fail(`Risk index ${index} not found in project "${projectId}".`);
      return;
    }
    if (RISK_STATUS_ORDER.indexOf(status as RiskStatus) < RISK_STATUS_ORDER.indexOf(risk.status)) {
      fail(`Invalid transition: ${risk.status} → ${status}. Risk status is forward-only (open → progress → closed).`);
      return;
    }
    const updated = store.updateRiskStatus(projectId, index, status as RiskStatus)!;
    if (failIfSaveError(store)) return;
    if (jsonMode) {
      printJson(riskJson(projectId, index, updated));
      return;
    }
    console.log(`Updated risk ${index} → ${status}`);
  });

const subtaskCmd = program.command('subtask').description('Manage inline task subtasks');

subtaskCmd
  .command('add <taskId> <text>')
  .description('Add an inline subtask to a task')
  .option('--json', 'Output JSON')
  .action((taskId: string, text: string) => {
    const store = getStore();
    const t = store.getTask(taskId);
    if (!t) {
      fail(`Task "${taskId}" not found.`);
      return;
    }
    store.addInlineSubtask(taskId, text);
    if (failIfSaveError(store)) return;
    if (jsonMode) {
      const subtasks = store.getTask(taskId)!.inlineSubtasks;
      const index = subtasks.length - 1;
      printJson({ taskId, index, text: subtasks[index]!.text, done: subtasks[index]!.done });
      return;
    }
    console.log(`Added subtask to ${taskId}: ${text}`);
  });

subtaskCmd
  .command('toggle <taskId> <index>')
  .description('Toggle an inline subtask completion state')
  .option('--json', 'Output JSON')
  .action((taskId: string, indexRaw: string) => {
    const index = parseIndex(indexRaw);
    if (index === undefined) {
      fail(`Invalid index: ${indexRaw}. Use a non-negative integer.`);
      return;
    }
    const store = getStore();
    const t = store.getTask(taskId);
    if (!t) {
      fail(`Task "${taskId}" not found.`);
      return;
    }
    if (!t.inlineSubtasks[index]) {
      fail(`Subtask index ${index} not found in task "${taskId}".`);
      return;
    }
    store.toggleInlineSubtask(taskId, index);
    if (failIfSaveError(store)) return;
    const subtask = store.getTask(taskId)?.inlineSubtasks[index];
    const done = subtask?.done;
    if (jsonMode) {
      printJson({ taskId, index, text: subtask?.text ?? null, done: done ?? null });
      return;
    }
    console.log(`Toggled subtask ${index} → ${done ? 'done' : 'todo'}`);
  });

program.action(() => {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    program.outputHelp();
    return;
  }
  void import('../tui/index.tsx');
});

try {
  program.parse(process.argv);
} catch (err) {
  fail(err instanceof Error ? err.message : String(err));
}
