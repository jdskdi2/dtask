import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { rmSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { getStore, resetStore } from '../src/core/store.ts';

const TEST_PROJECTS_DIR = join(import.meta.dirname, 'testprojects');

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
