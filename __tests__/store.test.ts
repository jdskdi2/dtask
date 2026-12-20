import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { readFileSync, readdirSync, rmSync, existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getStore, resetStore } from '../src/core/store.ts';
import type { StoreData } from '../src/core/types.ts';

let TEST_PROJECTS_DIR = '';

function findMarkdown(id: string): string | undefined {
  for (const entry of readdirSync(TEST_PROJECTS_DIR)) {
    const full = join(TEST_PROJECTS_DIR, entry);
    const candidates = entry.endsWith('.md')
      ? [full]
      : (() => { try { return readdirSync(full).filter(n => n.endsWith('.md')).map(n => join(full, n)); } catch { return []; } })();
    for (const candidate of candidates) {
      const match = /^id:\s*(.+)$/m.exec(readFileSync(candidate, 'utf-8'));
      if (match && (match[1] ?? '').trim() === id) return candidate;
    }
  }
  return undefined;
}

function readMarkdown(id: string): string {
  const path = findMarkdown(id);
  if (!path) throw new Error(`no markdown file for ${id}`);
  return readFileSync(path, 'utf-8');
}

const EXTERNAL_PROJECT = `---
id: proj-external
created: 2026-01-01
modified: 2026-01-01
tags: [project]
---

# External

## Description
Loaded from disk

## Tasks
- [[task-external]]
`;

const EXTERNAL_TASK = `---
id: task-external
created: 2026-01-01
modified: 2026-01-01
status: done
tags: [task]
project: proj-external
---

# External task

## Description
Loaded from disk
`;

function snapshotProblems(data: StoreData): string[] {
  const problems: string[] = [];
  for (const project of Object.values(data.projects)) {
    if (new Set(project.taskIds).size !== project.taskIds.length) {
      problems.push(`project ${project.id} has duplicate taskIds`);
    }
    for (const taskId of project.taskIds) {
      const task = data.tasks[taskId];
      if (!task) problems.push(`project ${project.id} lists missing task ${taskId}`);
      else if (task.project !== project.id) problems.push(`project ${project.id} lists task ${taskId} with project ${task.project}`);
    }
  }
  for (const task of Object.values(data.tasks)) {
    if (task.project) {
      const project = data.projects[task.project];
      if (!project) problems.push(`task ${task.id} references missing project ${task.project}`);
      else if (!project.taskIds.includes(task.id)) problems.push(`task ${task.id} missing from project ${task.project}.taskIds`);
    }
    if (task.parent) {
      if (task.parent === task.id) problems.push(`task ${task.id} is its own parent`);
      const parent = data.tasks[task.parent];
      if (!parent) problems.push(`task ${task.id} references missing parent ${task.parent}`);
      else if (!parent.fileSubtaskIds.includes(task.id)) problems.push(`task ${task.id} missing from parent ${task.parent}.fileSubtaskIds`);
    }
    for (const subtaskId of task.fileSubtaskIds) {
      const child = data.tasks[subtaskId];
      if (!child) problems.push(`task ${task.id} lists missing subtask ${subtaskId}`);
      else if (child.parent !== task.id) problems.push(`task ${task.id} lists subtask ${subtaskId} with parent ${child.parent}`);
    }
  }
  return problems;
}

function recordSnapshots(store: ReturnType<typeof getStore>): StoreData[] {
  const snapshots: StoreData[] = [];
  store.subscribe(() => {
    snapshots.push(JSON.parse(JSON.stringify(store.getData())) as StoreData);
  });
  return snapshots;
}

beforeEach(() => {
  TEST_PROJECTS_DIR = mkdtempSync(join(tmpdir(), 'dtask-store-'));
  process.env.DTASK_PROJECTS_DIR = TEST_PROJECTS_DIR;
  resetStore();
});

afterEach(() => {
  if (existsSync(TEST_PROJECTS_DIR)) {
    rmSync(TEST_PROJECTS_DIR, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
  delete process.env.DTASK_PROJECTS_DIR;
  resetStore();
});

describe('Store', () => {
  it('creates and retrieves a project', () => {
    const store = getStore();
    const p = store.createProject('My Project', 'Description');
    expect(p.id).toBeTruthy();
    expect(p.title).toBe('My Project');

    const retrieved = store.getProject(p.id);
    expect(retrieved).toBeDefined();
    expect(retrieved!.title).toBe('My Project');
  });

  it('creates and retrieves tasks within a project', () => {
    const store = getStore();
    const p = store.createProject('Project', '');
    const t = store.createTask(p.id, 'Task 1');
    expect(t.id).toBeTruthy();
    expect(t.status).toBe('todo');
    expect(t.project).toBe(p.id);

    const tasks = store.getTasks(p.id);
    expect(tasks).toHaveLength(1);
    expect(tasks[0]!.id).toBe(t.id);
  });

  it('sets project field on created task', () => {
    const store = getStore();
    const p = store.createProject('Project', '');
    const t = store.createTask(p.id, 'Task');
    expect(t.project).toBe(p.id);
    const retrieved = store.getTask(t.id);
    expect(retrieved!.project).toBe(p.id);
  });

  it('cycles task status', () => {
    const store = getStore();
    const p = store.createProject('P', '');
    const t = store.createTask(p.id, 'Task');
    expect(t.status).toBe('todo');

    store.cycleTaskStatus(t.id);
    expect(store.getTask(t.id)!.status).toBe('in-progress');

    store.cycleTaskStatus(t.id);
    expect(store.getTask(t.id)!.status).toBe('done');

    store.cycleTaskStatus(t.id);
    expect(store.getTask(t.id)!.status).toBe('todo');
  });

  it('sets completedAt when status becomes done via updateTaskStatus', () => {
    const store = getStore();
    const p = store.createProject('P', '');
    const t = store.createTask(p.id, 'Task');
    expect(t.completedAt).toBeUndefined();

    store.updateTaskStatus(t.id, 'done');
    const updated = store.getTask(t.id)!;
    expect(updated.completedAt).toBeDefined();
    expect(updated.completedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('clears completedAt when status changes from done', () => {
    const store = getStore();
    const p = store.createProject('P', '');
    const t = store.createTask(p.id, 'Task');
    store.updateTaskStatus(t.id, 'done');
    expect(store.getTask(t.id)!.completedAt).toBeDefined();

    store.updateTaskStatus(t.id, 'in-progress');
    expect(store.getTask(t.id)!.completedAt).toBeUndefined();
  });

  it('sets completedAt when cycle reaches done', () => {
    const store = getStore();
    const p = store.createProject('P', '');
    const t = store.createTask(p.id, 'Task');
    store.cycleTaskStatus(t.id); // todo -> in-progress
    expect(store.getTask(t.id)!.completedAt).toBeUndefined();

    store.cycleTaskStatus(t.id); // in-progress -> done
    expect(store.getTask(t.id)!.completedAt).toBeDefined();
  });

  it('clears completedAt when cycle leaves done', () => {
    const store = getStore();
    const p = store.createProject('P', '');
    const t = store.createTask(p.id, 'Task');
    store.cycleTaskStatus(t.id); // todo -> in-progress
    store.cycleTaskStatus(t.id); // in-progress -> done
    expect(store.getTask(t.id)!.completedAt).toBeDefined();

    store.cycleTaskStatus(t.id); // done -> todo
    expect(store.getTask(t.id)!.completedAt).toBeUndefined();
  });

  it('deletes a task', () => {
    const store = getStore();
    const p = store.createProject('P', '');
    const t = store.createTask(p.id, 'Task');
    expect(store.getTasks(p.id)).toHaveLength(1);

    store.deleteTask(t.id);
    expect(store.getTasks(p.id)).toHaveLength(0);
    expect(store.getTask(t.id)).toBeUndefined();
    expect(findMarkdown(t.id)).toBeUndefined();
  });

  it('deletes a project and its tasks', () => {
    const store = getStore();
    const p = store.createProject('P', '');
    const t = store.createTask(p.id, 'Task');
    store.deleteProject(p.id);

    expect(store.getProject(p.id)).toBeUndefined();
    expect(store.getTask(t.id)).toBeUndefined();
  });
});

describe('Store autosave', () => {
  it('writes an Obsidian-compatible project file and keeps insertion order', () => {
    const store = getStore();
    const p = store.createProject('Roadmap', 'Quarterly plan');

    const file = readMarkdown(p.id);
    expect(file).toContain(`id: ${p.id}`);
    expect(file).toContain(`created: ${p.created}`);
    expect(file).toContain('tags: [project]');
    expect(file).toContain('# Roadmap');
    expect(file).toContain('## Description');
    expect(file).toContain('Quarterly plan');
    expect(store.getProjects().map(project => project.id)).toEqual([p.id]);
  });

  it('writes a task file and adds its wikilink to the project Tasks section', () => {
    const store = getStore();
    const p = store.createProject('P', '');
    const t = store.createTask(p.id, 'Implement');

    const taskFile = readMarkdown(t.id);
    expect(taskFile).toContain(`id: ${t.id}`);
    expect(taskFile).toContain('status: todo');
    expect(taskFile).toContain(`project: ${p.id}`);
    expect(taskFile).toContain('# Implement');
    expect(readMarkdown(p.id)).toContain(`- [[${t.id}]]`);
    expect(store.getTasks(p.id).map(task => task.id)).toEqual([t.id]);
  });

  it('persists dueDate on createTask and reloads it identically', () => {
    const store = getStore();
    const p = store.createProject('P', '');
    const t = store.createTask(p.id, 'Dated', 'Desc', '2026-09-01');
    const undated = store.createTask(p.id, 'Undated');

    expect(t.dueDate).toBe('2026-09-01');
    expect(readMarkdown(t.id)).toMatch(/^dueDate: 2026-09-01$/m);
    expect(readMarkdown(undated.id)).not.toContain('dueDate:');

    resetStore();
    const reloaded = getStore();
    expect(reloaded.getTask(t.id)!.dueDate).toBe('2026-09-01');
    expect(reloaded.getTask(undated.id)!.dueDate).toBeUndefined();
  });

  it('defaults a missing task description to an empty string', () => {
    const store = getStore();
    const p = store.createProject('P', '');
    const t = store.createTask(p.id, 'No description');

    expect(t.description).toBe('');
    expect(store.getTask(t.id)!.description).toBe('');
    expect(readMarkdown(t.id)).toContain('# No description');
  });

  it('persists status changes and removes completedAt when leaving done', () => {
    const store = getStore();
    const p = store.createProject('P', '');
    const t = store.createTask(p.id, 'T');

    store.updateTaskStatus(t.id, 'done');
    expect(readMarkdown(t.id)).toContain('status: done');
    expect(readMarkdown(t.id)).toMatch(/completedAt: \d{4}-\d{2}-\d{2}T/);

    store.updateTaskStatus(t.id, 'in-progress');
    expect(readMarkdown(t.id)).toContain('status: in-progress');
    expect(readMarkdown(t.id)).not.toContain('completedAt:');
  });

  it('persists every step of the status cycle', () => {
    const store = getStore();
    const p = store.createProject('P', '');
    const t = store.createTask(p.id, 'T');

    expect(store.cycleTaskStatus(t.id)).toBe('in-progress');
    expect(readMarkdown(t.id)).toContain('status: in-progress');

    expect(store.cycleTaskStatus(t.id)).toBe('done');
    expect(readMarkdown(t.id)).toContain('completedAt:');

    expect(store.cycleTaskStatus(t.id)).toBe('todo');
    expect(readMarkdown(t.id)).toContain('status: todo');
    expect(readMarkdown(t.id)).not.toContain('completedAt:');
  });

  it('persists title and description edits to the task file', () => {
    const store = getStore();
    const p = store.createProject('P', '');
    const t = store.createTask(p.id, 'Old title', 'Old description');

    store.updateTaskTitle(t.id, 'New title');
    store.updateTaskDescription(t.id, 'New description');

    expect(store.getTask(t.id)!.title).toBe('New title');
    expect(readMarkdown(t.id)).toContain('# New title');
    expect(readMarkdown(t.id)).toContain('New description');
    expect(readMarkdown(t.id)).not.toContain('Old title');
  });

  it('adds and toggles inline subtasks as a persisted checklist', () => {
    const store = getStore();
    const p = store.createProject('P', '');
    const t = store.createTask(p.id, 'T');

    store.addInlineSubtask(t.id, 'First');
    store.addInlineSubtask(t.id, 'Second');
    store.toggleInlineSubtask(t.id, 0);

    expect(store.getTask(t.id)!.inlineSubtasks).toEqual([
      { text: 'First', done: true },
      { text: 'Second', done: false },
    ]);
    expect(readMarkdown(t.id)).toContain('## Subtasks');
    expect(readMarkdown(t.id)).toContain('- [x] First');
    expect(readMarkdown(t.id)).toContain('- [ ] Second');
  });
});

describe('Store parent-child relations', () => {
  it('adds a file subtask link to the parent and a parent reference to the child', () => {
    const store = getStore();
    const p = store.createProject('P', '');
    const parent = store.createTask(p.id, 'Parent');
    const child = store.createTask(p.id, 'Child');

    store.addFileSubtask(parent.id, child.id);

    expect(store.getTask(child.id)!.parent).toBe(parent.id);
    expect(store.getTask(parent.id)!.fileSubtaskIds).toEqual([child.id]);
    expect(readMarkdown(parent.id)).toContain(`- [[${child.id}]]`);
    expect(readMarkdown(child.id)).toContain(`parent: ${parent.id}`);
  });

  it('does not add the same file subtask twice', () => {
    const store = getStore();
    const p = store.createProject('P', '');
    const parent = store.createTask(p.id, 'Parent');
    const child = store.createTask(p.id, 'Child');

    store.addFileSubtask(parent.id, child.id);
    store.addFileSubtask(parent.id, child.id);

    expect(store.getTask(parent.id)!.fileSubtaskIds).toEqual([child.id]);
    expect(readMarkdown(parent.id).split(`- [[${child.id}]]`)).toHaveLength(2);
  });

  it('deleting a child unlinks it from the parent and the project on disk', () => {
    const store = getStore();
    const p = store.createProject('P', '');
    const parent = store.createTask(p.id, 'Parent');
    const child = store.createTask(p.id, 'Child');
    store.addFileSubtask(parent.id, child.id);

    store.deleteTask(child.id);

    expect(store.getTask(child.id)).toBeUndefined();
    expect(store.getTask(parent.id)!.fileSubtaskIds).toEqual([]);
    expect(readMarkdown(parent.id)).not.toContain(`[[${child.id}]]`);
    expect(store.getTasks(p.id).map(task => task.id)).toEqual([parent.id]);
    expect(readMarkdown(p.id)).not.toContain(`[[${child.id}]]`);
  });

  it('deleting a project removes its own file and all of its task files', () => {
    const store = getStore();
    const p = store.createProject('P', '');
    const a = store.createTask(p.id, 'A');
    const b = store.createTask(p.id, 'B');

    store.deleteProject(p.id);

    expect(store.getProject(p.id)).toBeUndefined();
    expect(store.getTask(a.id)).toBeUndefined();
    expect(store.getTask(b.id)).toBeUndefined();
    expect(store.getProjects()).toEqual([]);
    expect(existsSync(join(TEST_PROJECTS_DIR, `${p.id}.md`))).toBe(false);
    expect(existsSync(join(TEST_PROJECTS_DIR, `${a.id}.md`))).toBe(false);
    expect(existsSync(join(TEST_PROJECTS_DIR, `${b.id}.md`))).toBe(false);
  });

  it('deleting a parent clears the child parent link and keeps the child', () => {
    const store = getStore();
    const p = store.createProject('P', '');
    const parent = store.createTask(p.id, 'Parent');
    const child = store.createTask(p.id, 'Child');
    store.addFileSubtask(parent.id, child.id);

    store.deleteTask(parent.id);

    expect(store.getTask(parent.id)).toBeUndefined();
    const kept = store.getTask(child.id);
    expect(kept).toBeDefined();
    expect(kept!.parent).toBeUndefined();
    expect(store.getTasks(p.id).map(task => task.id)).toEqual([child.id]);
    expect(readMarkdown(child.id)).toContain(`id: ${child.id}`);
    expect(readMarkdown(child.id)).not.toContain('parent:');
  });

  it('deleting a project clears parent links on surviving children in other projects', () => {
    const store = getStore();
    const p1 = store.createProject('P1', '');
    const p2 = store.createProject('P2', '');
    const parent = store.createTask(p1.id, 'Parent');
    const child = store.createTask(p2.id, 'Child');
    store.addFileSubtask(parent.id, child.id);

    store.deleteProject(p1.id);

    expect(store.getProject(p1.id)).toBeUndefined();
    expect(store.getTask(parent.id)).toBeUndefined();
    expect(store.getProject(p2.id)).toBeDefined();
    const kept = store.getTask(child.id);
    expect(kept).toBeDefined();
    expect(kept!.parent).toBeUndefined();
    expect(store.getTasks(p2.id).map(task => task.id)).toEqual([child.id]);
    expect(readMarkdown(child.id)).toContain(`id: ${child.id}`);
    expect(readMarkdown(child.id)).not.toContain('parent:');
    expect(readMarkdown(p2.id)).toContain(`- [[${child.id}]]`);
  });

  it('reparenting a child updates both old and new parent links in memory and on disk', () => {
    const store = getStore();
    const p = store.createProject('P', '');
    const oldParent = store.createTask(p.id, 'Old parent');
    const child = store.createTask(p.id, 'Child');
    const newParent = store.createTask(p.id, 'New parent');
    store.addFileSubtask(oldParent.id, child.id);

    store.addFileSubtask(newParent.id, child.id);

    expect(store.getTask(child.id)!.parent).toBe(newParent.id);
    expect(store.getTask(newParent.id)!.fileSubtaskIds).toEqual([child.id]);
    expect(store.getTask(oldParent.id)!.fileSubtaskIds).toEqual([]);
    expect(readMarkdown(child.id)).toContain(`parent: ${newParent.id}`);
    expect(readMarkdown(newParent.id)).toContain(`- [[${child.id}]]`);
    expect(readMarkdown(oldParent.id)).not.toContain(`[[${child.id}]]`);
  });
});

describe('Store milestones and risks', () => {
  it('adds a future milestone and serializes it with the space symbol', () => {
    const store = getStore();
    const p = store.createProject('P', '');

    expect(store.addMilestone(p.id, '2026-08-01', 'Launch')).toBe('future');
    expect(store.getProject(p.id)!.milestones).toEqual([
      { date: '2026-08-01', title: 'Launch', status: 'future' },
    ]);
    expect(readMarkdown(p.id)).toContain('- [ ] 2026-08-01: Launch');
  });

  it('records one change entry when a milestone status changes and persists it', () => {
    const store = getStore();
    const p = store.createProject('P', '');
    store.addMilestone(p.id, '2026-08-01', 'Launch');

    store.updateMilestoneStatus(p.id, 0, 'active');

    expect(store.getProject(p.id)!.milestones[0]!.status).toBe('active');
    const changes = store.getProject(p.id)!.milestoneChanges;
    expect(changes).toHaveLength(1);
    expect(changes[0]!.description).toContain('Launch');
    expect(changes[0]!.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(readMarkdown(p.id)).toContain('## Milestone Changes');
    expect(readMarkdown(p.id)).toContain('- [>] 2026-08-01: Launch');

    store.updateMilestoneStatus(p.id, 0, 'active');
    expect(store.getProject(p.id)!.milestoneChanges).toHaveLength(1);
  });

  it('changes a milestone date, records one history entry with old/new/reason, and persists it', () => {
    const store = getStore();
    const p = store.createProject('P', '');
    store.addMilestone(p.id, '2026-08-01', 'Launch');
    const snapshots = recordSnapshots(store);

    expect(store.updateMilestoneDate(p.id, 0, '2026-09-15', 'vendor delay')).toBe(true);

    expect(snapshots).toHaveLength(1);
    expect(store.getProject(p.id)!.milestones).toEqual([
      { date: '2026-09-15', title: 'Launch', status: 'future' },
    ]);
    const changes = store.getProject(p.id)!.milestoneChanges;
    expect(changes).toHaveLength(1);
    expect(changes[0]!.description).toContain('Launch');
    expect(changes[0]!.description).toContain('2026-08-01');
    expect(changes[0]!.description).toContain('2026-09-15');
    expect(changes[0]!.description).toContain('vendor delay');
    expect(changes[0]!.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(readMarkdown(p.id)).toContain('- [ ] 2026-09-15: Launch');
    expect(readMarkdown(p.id)).toContain('## Milestone Changes');

    resetStore();
    const reloaded = getStore().getProject(p.id)!;
    expect(reloaded.milestones[0]!.date).toBe('2026-09-15');
    expect(reloaded.milestoneChanges).toHaveLength(1);
    expect(reloaded.milestoneChanges[0]!.description).toContain('vendor delay');
  });

  it('treats setting the same milestone date as a no-op success without history or file change', () => {
    const store = getStore();
    const p = store.createProject('P', '');
    store.addMilestone(p.id, '2026-08-01', 'Launch');
    const before = readMarkdown(p.id);
    const snapshots = recordSnapshots(store);

    expect(store.updateMilestoneDate(p.id, 0, '2026-08-01', 'vendor delay')).toBe(true);

    expect(snapshots).toHaveLength(0);
    expect(store.getProject(p.id)!.milestones[0]!.date).toBe('2026-08-01');
    expect(store.getProject(p.id)!.milestoneChanges).toEqual([]);
    expect(readMarkdown(p.id)).toBe(before);
  });

  it('fails milestone date changes for unknown projects and indices without mutation', () => {
    const store = getStore();
    const p = store.createProject('P', '');
    store.addMilestone(p.id, '2026-08-01', 'Launch');
    const before = readMarkdown(p.id);

    expect(store.updateMilestoneDate('missing', 0, '2026-09-15', 'vendor delay')).toBe(false);
    expect(store.updateMilestoneDate(p.id, 5, '2026-09-15', 'vendor delay')).toBe(false);
    expect(store.updateMilestoneDate(p.id, -1, '2026-09-15', 'vendor delay')).toBe(false);

    expect(store.getProject(p.id)!.milestones[0]!.date).toBe('2026-08-01');
    expect(store.getProject(p.id)!.milestoneChanges).toEqual([]);
    expect(readMarkdown(p.id)).toBe(before);
  });

  it('adds and removes risks with the correct status symbols', () => {
    const store = getStore();
    const p = store.createProject('P', '');

    expect(store.addRisk(p.id, 'high', 'Payment API')).toEqual({
      severity: 'high',
      description: 'Payment API',
      status: 'open',
    });
    expect(readMarkdown(p.id)).toContain('- [ ] High: Payment API');

    store.addRisk(p.id, 'low', 'CI speed', 'closed');
    expect(readMarkdown(p.id)).toContain('- [x] Low: CI speed');

    store.removeRisk(p.id, 0);
    expect(store.getProject(p.id)!.risks).toEqual([
      { severity: 'low', description: 'CI speed', status: 'closed' },
    ]);
    expect(readMarkdown(p.id)).not.toContain('Payment API');
  });
});

describe('Store disk refresh', () => {
  it('refreshFromDisk replaces in-memory state with files changed externally', () => {
    const store = getStore();
    const existing = store.createProject('Old', '');
    const removedTask = store.createTask(existing.id, 'Removed externally');
    writeFileSync(join(TEST_PROJECTS_DIR, 'proj-external.md'), EXTERNAL_PROJECT, 'utf-8');
    writeFileSync(join(TEST_PROJECTS_DIR, 'task-external.md'), EXTERNAL_TASK, 'utf-8');
    writeFileSync(
      findMarkdown(existing.id)!,
      readMarkdown(existing.id).replace('# Old', '# Renamed externally'),
      'utf-8',
    );
    writeFileSync(findMarkdown(removedTask.id)!, '', 'utf-8');

    store.refreshFromDisk();

    expect(store.getProjects().map(project => project.id).sort()).toEqual([existing.id, 'proj-external'].sort());
    expect(store.getProject(existing.id)!.title).toBe('Renamed externally');
    expect(store.getTask(removedTask.id)).toBeUndefined();
    expect(store.getProject('proj-external')!.title).toBe('External');
    expect(store.getTasks('proj-external').map(task => task.id)).toEqual(['task-external']);
    expect(store.getTask('task-external')!.status).toBe('done');
  });
});

describe('Store load errors', () => {
  it('exposes parse errors from initial load and clears them after a clean refresh', () => {
    writeFileSync(join(TEST_PROJECTS_DIR, 'proj-broken.md'), 'tags: [project]\nno frontmatter here\n', 'utf-8');

    const store = getStore();
    expect(store.getLoadErrors()).toEqual([{ file: 'proj-broken', message: 'no frontmatter found' }]);
    expect(store.getProjects()).toEqual([]);

    writeFileSync(
      join(TEST_PROJECTS_DIR, 'proj-broken.md'),
      EXTERNAL_PROJECT.replace('proj-external', 'proj-broken'),
      'utf-8',
    );
    store.refreshFromDisk();

    expect(store.getLoadErrors()).toEqual([]);
    expect(store.getProject('proj-broken')?.title).toBe('External');
  });
});

describe('Store emit consistency', () => {
  it('emits one consistent snapshot for addFileSubtask and reparenting', () => {
    const store = getStore();
    const p = store.createProject('P', '');
    const parent = store.createTask(p.id, 'Parent');
    const nextParent = store.createTask(p.id, 'Next parent');
    const child = store.createTask(p.id, 'Child');
    const snapshots = recordSnapshots(store);

    store.addFileSubtask(parent.id, child.id);

    expect(snapshots).toHaveLength(1);
    expect(snapshotProblems(snapshots[0]!)).toEqual([]);
    expect(snapshots[0]!.tasks[parent.id]!.fileSubtaskIds).toEqual([child.id]);
    expect(snapshots[0]!.tasks[child.id]!.parent).toBe(parent.id);

    snapshots.length = 0;
    store.addFileSubtask(nextParent.id, child.id);

    expect(snapshots).toHaveLength(1);
    expect(snapshotProblems(snapshots[0]!)).toEqual([]);
    expect(snapshots[0]!.tasks[parent.id]!.fileSubtaskIds).toEqual([]);
    expect(snapshots[0]!.tasks[nextParent.id]!.fileSubtaskIds).toEqual([child.id]);
    expect(snapshots[0]!.tasks[child.id]!.parent).toBe(nextParent.id);
  });

  it('emits one consistent snapshot for deleteTask of a child and of a parent', () => {
    const store = getStore();
    const p = store.createProject('P', '');
    const parent = store.createTask(p.id, 'Parent');
    const child = store.createTask(p.id, 'Child');
    const grandchild = store.createTask(p.id, 'Grandchild');
    store.addFileSubtask(parent.id, child.id);
    const snapshots = recordSnapshots(store);

    store.deleteTask(child.id);

    expect(snapshots).toHaveLength(1);
    expect(snapshotProblems(snapshots[0]!)).toEqual([]);
    expect(snapshots[0]!.tasks[child.id]).toBeUndefined();
    expect(snapshots[0]!.projects[p.id]!.taskIds).toEqual([parent.id, grandchild.id]);
    expect(snapshots[0]!.tasks[parent.id]!.fileSubtaskIds).toEqual([]);

    snapshots.length = 0;
    store.addFileSubtask(parent.id, grandchild.id);
    snapshots.length = 0;
    store.deleteTask(parent.id);

    expect(snapshots).toHaveLength(1);
    expect(snapshotProblems(snapshots[0]!)).toEqual([]);
    expect(snapshots[0]!.tasks[parent.id]).toBeUndefined();
    expect(snapshots[0]!.tasks[grandchild.id]!.parent).toBeUndefined();
    expect(snapshots[0]!.projects[p.id]!.taskIds).toEqual([grandchild.id]);
  });

  it('emits once for createTask and deleteProject when surviving links change', () => {
    const store = getStore();
    const p1 = store.createProject('P1', '');
    const p2 = store.createProject('P2', '');
    const parent = store.createTask(p1.id, 'Parent');
    const child = store.createTask(p2.id, 'Child');
    store.addFileSubtask(parent.id, child.id);
    const snapshots = recordSnapshots(store);

    store.createTask(p2.id, 'New task');

    expect(snapshots).toHaveLength(1);
    expect(snapshotProblems(snapshots[0]!)).toEqual([]);
    expect(snapshots[0]!.projects[p2.id]!.taskIds).toHaveLength(2);

    snapshots.length = 0;
    store.deleteProject(p1.id);

    expect(snapshots).toHaveLength(1);
    expect(snapshotProblems(snapshots[0]!)).toEqual([]);
    expect(snapshots[0]!.projects[p1.id]).toBeUndefined();
    expect(snapshots[0]!.tasks[parent.id]).toBeUndefined();
    expect(snapshots[0]!.tasks[child.id]!.parent).toBeUndefined();
  });
});

describe('Store boundaries', () => {
  it('ignores operations on unknown ids and out-of-range indices', () => {
    const store = getStore();
    const p = store.createProject('P', '');
    const t = store.createTask(p.id, 'T');

    expect(store.getProject('missing')).toBeUndefined();
    expect(store.getTask('missing')).toBeUndefined();
    expect(store.getTasks('missing')).toEqual([]);
    expect(store.addMilestone('missing', '2026-01-01', 'X')).toBeUndefined();
    expect(store.addRisk('missing', 'high', 'X')).toBeUndefined();
    expect(store.cycleTaskStatus('missing')).toBe('todo');
    expect(() => {
      store.deleteProject('missing');
      store.deleteTask('missing');
      store.updateTaskStatus('missing', 'done');
      store.updateMilestoneStatus('missing', 0, 'done');
      store.updateMilestoneStatus(p.id, 5, 'done');
      store.removeRisk('missing', 0);
      store.removeRisk(p.id, 5);
      store.addInlineSubtask('missing', 'X');
      store.toggleInlineSubtask('missing', 0);
      store.toggleInlineSubtask(t.id, 5);
      store.addFileSubtask('missing', t.id);
      store.updateTaskTitle('missing', 'X');
      store.updateTaskDescription('missing', 'X');
    }).not.toThrow();

    expect(store.getProject(p.id)!.milestones).toEqual([]);
    expect(store.getProject(p.id)!.risks).toEqual([]);
    expect(store.getTask(t.id)!.inlineSubtasks).toEqual([]);
    expect(store.getTask(t.id)!.title).toBe('T');
    expect(store.getTask(t.id)!.parent).toBeUndefined();
  });

  it('getTasks without a project id returns all tasks, including orphans', () => {
    const store = getStore();
    const p = store.createProject('P', '');
    const owned = store.createTask(p.id, 'Owned');
    const orphan = store.createTask('ghost-project', 'Orphan');

    expect(orphan.project).toBe('ghost-project');
    expect(store.getTasks().map(task => task.id).sort()).toEqual([owned.id, orphan.id].sort());
    expect(store.getTasks(p.id).map(task => task.id)).toEqual([owned.id]);
    expect(store.getTasks('ghost-project')).toEqual([]);
  });

  it('keeps one store instance until resetStore and reloads disk data afterwards', () => {
    const first = getStore();
    expect(getStore()).toBe(first);
    writeFileSync(join(TEST_PROJECTS_DIR, 'proj-external.md'), EXTERNAL_PROJECT, 'utf-8');

    resetStore();
    const second = getStore();

    expect(second).not.toBe(first);
    expect(second.getProject('proj-external')!.title).toBe('External');
  });
});

describe('store concurrent edit protection (requirements 1.4)', () => {
  it('refuses the whole commit and records a save error, then recovers on refresh', () => {
    const store = getStore();
    const project = store.createProject('Guarded', '');
    const task = store.createTask(project.id, 'Guarded task');

    // External edit to the task file after load.
    const taskPath = findMarkdown(task.id)!;
    const external = readFileSync(taskPath, 'utf-8').replace('Guarded task', 'Edited elsewhere');
    writeFileSync(taskPath, external, 'utf-8');

    store.updateTaskStatus(task.id, 'done');
    expect(store.getSaveError()).toContain('Concurrent edit');
    // Nothing was written: external content intact, no status change on disk.
    expect(readFileSync(taskPath, 'utf-8')).toBe(external);

    store.refreshFromDisk();
    expect(store.getSaveError()).toBeUndefined();
    expect(store.getTask(task.id)!.title).toBe('Edited elsewhere');
    store.updateTaskStatus(task.id, 'done');
    expect(store.getSaveError()).toBeUndefined();
    expect(readMarkdown(task.id)).toMatch(/^status: done$/m);
  });

  it('refuses delete when the file changed externally', () => {
    const store = getStore();
    const project = store.createProject('Keep', '');
    const task = store.createTask(project.id, 'Keep task');
    const taskPath = findMarkdown(task.id)!;
    writeFileSync(taskPath, readFileSync(taskPath, 'utf-8') + '\nexternal\n', 'utf-8');

    store.deleteTask(task.id);
    expect(store.getSaveError()).toContain('Concurrent edit');
    expect(store.getTask(task.id)).toBeDefined();
    expect(existsSync(taskPath)).toBe(true);
  });
});
