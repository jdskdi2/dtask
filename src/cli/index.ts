#!/usr/bin/env node
import { Command } from 'commander';
import { getStore } from '../core/store.ts';

const program = new Command();

// Status symbols (unified: open/○  progress/◐  done/●). Use ASCII fallback if
// the terminal font cannot render the circle glyphs.
const SYM_TODO = '\u25CB';
const SYM_PROGRESS = '\u25D0';
const SYM_DONE = '\u25CF';

function taskSym(status: string): string {
  if (status === 'done') return SYM_DONE;
  if (status === 'in-progress') return SYM_PROGRESS;
  return SYM_TODO;
}

function milestoneSym(status: string): string {
  if (status === 'done') return SYM_DONE;
  if (status === 'active') return SYM_PROGRESS;
  return SYM_TODO;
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
      console.log(`Project "${id}" not found.`);
      return;
    }
    console.log(`# ${p.title}`);
    console.log(`ID: ${p.id}`);
    console.log(`Description: ${p.description}`);
    console.log(`Created: ${p.created}  Modified: ${p.modified}`);
    if (p.milestones.length > 0) {
      console.log('\nMilestones:');
      for (const m of p.milestones) {
        const sym = milestoneSym(m.status);
        console.log(`  ${sym} ${m.date}: ${m.title}`);
      }
    }
    if (p.taskIds.length > 0) {
      console.log(`\nTasks (${p.taskIds.length}):`);
      for (const tid of p.taskIds) {
        const t = store.getTask(tid);
        if (t) {
          const sym = taskSym(t.status);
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
      console.log(`Project "${id}" not found.`);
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
    const tasks = store.getTasks(projectId);
    if (tasks.length === 0) {
      console.log('No tasks found.');
      return;
    }
    for (const t of tasks) {
      const sym = taskSym(t.status);
      const tags = t.tags.length > 0 ? ` [${t.tags.join(', ')}]` : '';
      console.log(`${sym} ${t.id}  ${t.title}${tags}`);
    }
  });

taskCmd
  .command('create <projectId> <title>')
  .description('Create a new task in a project')
  .option('-d, --description <desc>', 'Task description')
  .action((projectId: string, title: string, options: { description?: string }) => {
    const store = getStore();
    const p = store.getProject(projectId);
    if (!p) {
      console.log(`Project "${projectId}" not found.`);
      return;
    }
    const task = store.createTask(projectId, title, options.description);
    console.log(`Created task: ${task.id} (${task.title})`);
  });

taskCmd
  .command('show <id>')
  .description('Show task details')
  .action((id: string) => {
    const store = getStore();
    const t = store.getTask(id);
    if (!t) {
      console.log(`Task "${id}" not found.`);
      return;
    }
    const statusSym = taskSym(t.status);
    console.log(`# ${t.title}`);
    console.log(`ID: ${t.id}`);
    console.log(`Status: ${statusSym} ${t.status}`);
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
      console.log(`Invalid status: ${status}. Use: todo, in-progress, done`);
      return;
    }
    const t = store.getTask(id);
    if (!t) {
      console.log(`Task "${id}" not found.`);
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
      console.log(`Task "${id}" not found.`);
      return;
    }
    store.deleteTask(id);
    console.log(`Deleted task: ${id}`);
  });

program.parse(process.argv);
