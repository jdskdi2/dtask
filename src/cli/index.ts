#!/usr/bin/env node
import { Command } from 'commander';
import { getStore } from '../core/store.ts';
import { SYM_DONE, SYM_TODO, statusSym, milestoneStatusSym, riskStatusSym } from '../core/symbols.ts';
import type { MilestoneStatus } from '../core/types.ts';
import { isValidDateString } from '../core/dateUtils.ts';

const program = new Command();

function fail(message: string): void {
  console.error(message);
  process.exitCode = 1;
}

function parseIndex(raw: string): number | undefined {
  if (!/^\d+$/.test(raw)) return undefined;
  return Number(raw);
}

program
  .name('dtask')
  .description('Obsidian-compatible markdown task manager')
  .version('0.1.0');

const projectCmd = program.command('project').description('Manage projects');

projectCmd
  .command('list')
  .description('List all projects')
  .action(() => {
    const store = getStore();
    const projects = store.getProjects();
    if (projects.length === 0) {
      console.log('No projects found.');
      return;
    }
    for (const p of projects) {
      const taskCount = p.taskIds.length;
      const doneMilestones = p.milestones.filter(m => m.status === 'done').length;
      console.log(`${p.id}  ${p.title}  [${doneMilestones}/${p.milestones.length} milestones]  (${taskCount} tasks)`);
    }
  });

projectCmd
  .command('create <name>')
  .description('Create a new project')
  .option('-d, --description <desc>', 'Project description')
  .action((name: string, options: { description?: string }) => {
    const store = getStore();
    const project = store.createProject(name, options.description || '');
    console.log(`Created project: ${project.id} (${project.title})`);
  });

projectCmd
  .command('show <id>')
  .description('Show project details')
  .action((id: string) => {
    const store = getStore();
    const p = store.getProject(id);
    if (!p) {
      fail(`Project "${id}" not found.`);
      return;
    }
    console.log(`# ${p.title}`);
    console.log(`ID: ${p.id}`);
    console.log(`Description: ${p.description}`);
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
  .command('delete <id>')
  .description('Delete a project and all its tasks')
  .action((id: string) => {
    const store = getStore();
    const p = store.getProject(id);
    if (!p) {
      fail(`Project "${id}" not found.`);
      return;
    }
    store.deleteProject(id);
    console.log(`Deleted project: ${id}`);
  });

const taskCmd = program.command('task').description('Manage tasks');

taskCmd
  .command('list [projectId]')
  .description('List tasks (optionally filtered by project)')
  .action((projectId?: string) => {
    const store = getStore();
    if (projectId && !store.getProject(projectId)) {
      fail(`Project "${projectId}" not found.`);
      return;
    }
    const tasks = store.getTasks(projectId);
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
  .action((projectId: string, title: string, options: { description?: string; due?: string }) => {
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
    const task = store.createTask(projectId, title, options.description, options.due);
    console.log(`Created task: ${task.id} (${task.title})`);
  });

taskCmd
  .command('show <id>')
  .description('Show task details')
  .action((id: string) => {
    const store = getStore();
    const t = store.getTask(id);
    if (!t) {
      fail(`Task "${id}" not found.`);
      return;
    }
    console.log(`# ${t.title}`);
    console.log(`ID: ${t.id}`);
    console.log(`Status: ${statusSym(t.status)} ${t.status}`);
    if (t.dueDate) console.log(`DueDate: ${t.dueDate}`);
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
    console.log(`Updated task ${id} \u2192 ${status}`);
  });

taskCmd
  .command('delete <id>')
  .description('Delete a task')
  .action((id: string) => {
    const store = getStore();
    const t = store.getTask(id);
    if (!t) {
      fail(`Task "${id}" not found.`);
      return;
    }
    store.deleteTask(id);
    console.log(`Deleted task: ${id}`);
  });

const milestoneCmd = program.command('milestone').description('Manage project milestones');

milestoneCmd
  .command('list <projectId>')
  .description('List milestones for a project')
  .action((projectId: string) => {
    const store = getStore();
    const p = store.getProject(projectId);
    if (!p) {
      fail(`Project "${projectId}" not found.`);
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
  .action((projectId: string, date: string, title: string) => {
    const store = getStore();
    const status = store.addMilestone(projectId, date, title);
    if (status === undefined) {
      fail(`Project "${projectId}" not found.`);
      return;
    }
    console.log(`Added milestone to ${projectId}: ${date} ${title}`);
  });

milestoneCmd
  .command('update <projectId> <index> <status>')
  .description('Set milestone status (future|active|done)')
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
    console.log(`Updated milestone ${index} → ${status}`);
  });

milestoneCmd
  .command('set-date <projectId> <index> <date> <reason...>')
  .description('Set milestone date with a required reason (YYYY-MM-DD)')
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
    console.log(`Updated milestone ${index} → ${date}`);
  });

const subtaskCmd = program.command('subtask').description('Manage inline task subtasks');

subtaskCmd
  .command('add <taskId> <text>')
  .description('Add an inline subtask to a task')
  .action((taskId: string, text: string) => {
    const store = getStore();
    const t = store.getTask(taskId);
    if (!t) {
      fail(`Task "${taskId}" not found.`);
      return;
    }
    store.addInlineSubtask(taskId, text);
    console.log(`Added subtask to ${taskId}: ${text}`);
  });

subtaskCmd
  .command('toggle <taskId> <index>')
  .description('Toggle an inline subtask completion state')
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
    const done = store.getTask(taskId)?.inlineSubtasks[index]?.done;
    console.log(`Toggled subtask ${index} → ${done ? 'done' : 'todo'}`);
  });

program.action(() => {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    program.outputHelp();
    return;
  }
  void import('../tui/index.tsx');
});

program.parse(process.argv);
