import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { readFileSync, rmSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getStore, resetStore } from '../src/core/store.ts';

const TEST_PROJECTS_DIR = join(import.meta.dirname, 'testprojects');

function readMarkdown(id: string): string {
  return readFileSync(join(TEST_PROJECTS_DIR, `${id}.md`), 'utf-8');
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

const ORPHAN_TASK = `---
id: task-orphan
created: 2026-01-01
modified: 2026-01-01
status: todo
tags: [task]
---

# Orphan task

## Description
No project
`;

beforeEach(() => {
  if (!existsSync(TEST_PROJECTS_DIR)) {
    mkdirSync(TEST_PROJECTS_DIR, { recursive: true });
  }
  process.env.DTASK_PROJECTS_DIR = TEST_PROJECTS_DIR;
  resetStore();
});

afterEach(() => {
  if (existsSync(TEST_PROJECTS_DIR)) {
    rmSync(TEST_PROJECTS_DIR, { recursive: true, force: true });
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
    expect(existsSync(join(TEST_PROJECTS_DIR, `${t.id}.md`))).toBe(false);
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
      join(TEST_PROJECTS_DIR, `${existing.id}.md`),
      readMarkdown(existing.id).replace('# Old', '# Renamed externally'),
      'utf-8',
    );
    writeFileSync(join(TEST_PROJECTS_DIR, `${removedTask.id}.md`), '', 'utf-8');

    store.refreshFromDisk();

    expect(store.getProjects().map(project => project.id).sort()).toEqual([existing.id, 'proj-external'].sort());
    expect(store.getProject(existing.id)!.title).toBe('Renamed externally');
    expect(store.getTask(removedTask.id)).toBeUndefined();
    expect(store.getProject('proj-external')!.title).toBe('External');
    expect(store.getTasks('proj-external').map(task => task.id)).toEqual(['task-external']);
    expect(store.getTask('task-external')!.status).toBe('done');
  });

  it('createProjectFromDir imports only files not already in memory', () => {
    const store = getStore();
    const existing = store.createProject('Existing', '');
    writeFileSync(join(TEST_PROJECTS_DIR, 'proj-external.md'), EXTERNAL_PROJECT, 'utf-8');
    writeFileSync(join(TEST_PROJECTS_DIR, 'task-orphan.md'), ORPHAN_TASK, 'utf-8');

    store.createProjectFromDir();

    expect(store.getProjects().map(project => project.id).sort()).toEqual([existing.id, 'proj-external'].sort());
    expect(store.getProject('proj-external')!.title).toBe('External');
    expect(store.getTask('task-orphan')!.title).toBe('Orphan task');
    expect(store.getTask('task-orphan')!.project).toBeUndefined();
    expect(store.getTasks().map(task => task.id)).toEqual(['task-orphan']);

    store.createProjectFromDir();
    expect(store.getProjects()).toHaveLength(2);
    expect(store.getTasks()).toHaveLength(1);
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
