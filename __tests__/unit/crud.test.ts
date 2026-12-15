import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Project, Task } from '../../src/core/types.ts';
import {
  ensureProjectsDir,
  resolveProjectsDir,
  projectFilePath,
  readProjectFromDisk,
  writeProjectToDisk,
  readTaskFromDisk,
  writeTaskToDisk,
  deleteFileFromDisk,
  listMarkdownFiles,
  loadAllFromDisk,
} from '../../src/storage/crud.ts';

let dir: string;
let previousDir: string | undefined;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'dtask-crud-'));
  previousDir = process.env.DTASK_PROJECTS_DIR;
  process.env.DTASK_PROJECTS_DIR = dir;
});

afterEach(() => {
  if (previousDir === undefined) {
    delete process.env.DTASK_PROJECTS_DIR;
  } else {
    process.env.DTASK_PROJECTS_DIR = previousDir;
  }
  rmSync(dir, { recursive: true, force: true });
});

function makeProject(overrides: Partial<Project> = {}): Project {
  return {
    id: 'proj-a',
    created: '2026-01-01',
    modified: '2026-01-02',
    tags: ['project', 'feature'],
    title: 'A project',
    description: 'Description line',
    milestones: [
      { date: '2026-02-01', title: 'Planning', status: 'future' },
      { date: '2026-02-02', title: 'Build', status: 'active' },
      { date: '2026-02-03', title: 'Ship', status: 'done' },
    ],
    milestoneChanges: [{ date: '2026-02-02', description: 'Build moved' }],
    risks: [
      { severity: 'high', description: 'API dependency', status: 'open' },
      { severity: 'medium', description: 'Designer missing', status: 'progress' },
      { severity: 'low', description: 'Slow CI', status: 'closed' },
    ],
    taskIds: ['task-a', 'task-b'],
    github: 'owner/repo',
    localDir: '/work/repo',
    ...overrides,
  };
}

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 'task-a',
    created: '2026-01-01',
    modified: '2026-01-02',
    tags: ['task', 'feature'],
    title: 'A task',
    description: 'Task description',
    status: 'in-progress',
    parent: 'task-parent',
    project: 'proj-a',
    dueDate: '2026-03-01',
    completedAt: '2026-01-03T10:00:00.000Z',
    inlineSubtasks: [
      { text: 'First', done: true },
      { text: 'Second', done: false },
    ],
    fileSubtaskIds: ['task-child'],
    ...overrides,
  };
}

describe('projects directory', () => {
  it('creates a missing nested projects directory and is idempotent', () => {
    const nested = join(dir, 'deep', 'projects');
    process.env.DTASK_PROJECTS_DIR = nested;

    expect(existsSync(nested)).toBe(false);
    ensureProjectsDir();
    expect(existsSync(nested)).toBe(true);
    expect(() => ensureProjectsDir()).not.toThrow();
  });

  it('builds file paths from the configured directory', () => {
    expect(projectFilePath('proj-a')).toBe(join(dir, 'proj-a.md'));
  });
});

describe('projects directory resolution', () => {
  it('lets DTASK_PROJECTS_DIR override an existing ./projects and XDG config', () => {
    const cwd = mkdtempSync(join(tmpdir(), 'dtask-cwd-'));
    try {
      mkdirSync(join(cwd, 'projects'));
      const envDir = join(dir, 'env-projects');
      const xdg = join(dir, 'xdg');

      expect(resolveProjectsDir({
        cwd,
        env: { DTASK_PROJECTS_DIR: envDir, XDG_CONFIG_HOME: xdg },
        home: join(dir, 'home'),
      })).toBe(envDir);
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });

  it('uses an existing ./projects directory in the current working directory', () => {
    const cwd = mkdtempSync(join(tmpdir(), 'dtask-cwd-'));
    try {
      const local = join(cwd, 'projects');
      mkdirSync(local);

      expect(resolveProjectsDir({
        cwd,
        env: { XDG_CONFIG_HOME: join(dir, 'xdg') },
        home: join(dir, 'home'),
      })).toBe(local);
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });

  it('uses XDG_CONFIG_HOME/dtask/projects when ./projects is absent', () => {
    const cwd = mkdtempSync(join(tmpdir(), 'dtask-cwd-'));
    try {
      const xdg = join(dir, 'xdg');

      expect(resolveProjectsDir({
        cwd,
        env: { XDG_CONFIG_HOME: xdg },
        home: join(dir, 'home'),
      })).toBe(join(xdg, 'dtask', 'projects'));
      expect(existsSync(join(cwd, 'projects'))).toBe(false);
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });

  it('uses ~/.config/dtask/projects when XDG_CONFIG_HOME is unset', () => {
    const cwd = mkdtempSync(join(tmpdir(), 'dtask-cwd-'));
    try {
      const home = join(dir, 'home');

      expect(resolveProjectsDir({ cwd, env: {}, home })).toBe(join(home, '.config', 'dtask', 'projects'));
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });
});

describe('project files on disk', () => {
  it('round-trips every project section and preserves the markdown symbols', () => {
    const project = makeProject();
    writeProjectToDisk(project);

    const raw = readFileSync(join(dir, 'proj-a.md'), 'utf-8');
    expect(raw).toContain('tags: [project, feature]');
    expect(raw).toContain('github: owner/repo');
    expect(raw).toContain('localDir: /work/repo');
    expect(raw).toContain('- [ ] 2026-02-01: Planning');
    expect(raw).toContain('- [>] 2026-02-02: Build');
    expect(raw).toContain('- [x] 2026-02-03: Ship');
    expect(raw).toContain('- 2026-02-02: Build moved');
    expect(raw).toContain('- [ ] High: API dependency');
    expect(raw).toContain('- [p] Medium: Designer missing');
    expect(raw).toContain('- [x] Low: Slow CI');
    expect(raw).toContain('- [[task-a]]');
    expect(readProjectFromDisk('proj-a')).toEqual(project);
  });

  it('returns undefined for a missing file and for a file without frontmatter', () => {
    expect(readProjectFromDisk('proj-missing')).toBeUndefined();

    writeFileSync(join(dir, 'proj-broken.md'), 'just text', 'utf-8');
    expect(readProjectFromDisk('proj-broken')).toBeUndefined();
  });
});

describe('task files on disk', () => {
  it('round-trips frontmatter, checklists and wikilinks', () => {
    const task = makeTask();
    writeTaskToDisk(task);

    const raw = readFileSync(join(dir, 'task-a.md'), 'utf-8');
    expect(raw).toContain('status: in-progress');
    expect(raw).toContain('parent: task-parent');
    expect(raw).toContain('project: proj-a');
    expect(raw).toContain('dueDate: 2026-03-01');
    expect(raw).toContain('completedAt: 2026-01-03T10:00:00.000Z');
    expect(raw).toContain('- [x] First');
    expect(raw).toContain('- [ ] Second');
    expect(raw).toContain('- [[task-child]]');
    expect(readTaskFromDisk('task-a')).toEqual(task);
  });

  it('returns undefined for a missing file and for a malformed file', () => {
    expect(readTaskFromDisk('task-missing')).toBeUndefined();

    writeFileSync(join(dir, 'task-broken.md'), 'no frontmatter here', 'utf-8');
    expect(readTaskFromDisk('task-broken')).toBeUndefined();
  });
});

describe('deleting files', () => {
  it('unlinks an existing file and ignores missing files', () => {
    writeProjectToDisk(makeProject());
    const fp = join(dir, 'proj-a.md');
    expect(existsSync(fp)).toBe(true);

    deleteFileFromDisk('proj-a');
    expect(existsSync(fp)).toBe(false);
    expect(readProjectFromDisk('proj-a')).toBeUndefined();
    expect(listMarkdownFiles()).not.toContain('proj-a');

    expect(() => deleteFileFromDisk('proj-never-created')).not.toThrow();
  });
});

describe('listing and loading files', () => {
  it('lists only markdown ids without their extension', () => {
    writeProjectToDisk(makeProject());
    writeTaskToDisk(makeTask());
    writeFileSync(join(dir, 'notes.txt'), 'ignored', 'utf-8');

    expect(listMarkdownFiles().sort()).toEqual(['proj-a', 'task-a']);
  });

  it('classifies files into projects and tasks and skips unrecognized files', () => {
    writeProjectToDisk(makeProject());
    writeTaskToDisk(makeTask());
    writeFileSync(join(dir, 'mystery.md'), '---\nid: mystery\n---\n\n# Mystery\n\nplain text\n', 'utf-8');
    writeFileSync(join(dir, 'notes.txt'), 'ignored', 'utf-8');

    const { projects, tasks } = loadAllFromDisk();

    expect(projects).toEqual([makeProject()]);
    expect(tasks).toEqual([makeTask()]);
    expect(projects.map(project => project.id)).not.toContain('mystery');
  });

  it('creates the directory on load and returns empty collections when it is new', () => {
    const freshDir = join(dir, 'fresh');
    process.env.DTASK_PROJECTS_DIR = freshDir;

    expect(loadAllFromDisk()).toEqual({ projects: [], tasks: [], errors: [] });
    expect(existsSync(freshDir)).toBe(true);
  });

  it('collects parse errors for malformed files while still skipping them', () => {
    writeProjectToDisk(makeProject());
    writeFileSync(join(dir, 'proj-broken.md'), 'tags: [project]\nno frontmatter here\n', 'utf-8');
    writeFileSync(join(dir, 'task-broken.md'), 'tags: [task]\nno frontmatter here\n', 'utf-8');

    const { projects, tasks, errors } = loadAllFromDisk();

    expect(projects.map(project => project.id)).toEqual(['proj-a']);
    expect(tasks).toEqual([]);
    expect(errors).toHaveLength(2);
    expect(errors).toEqual(expect.arrayContaining([
      { file: 'proj-broken', message: 'no frontmatter found' },
      { file: 'task-broken', message: 'no frontmatter found' },
    ]));
  });

  it('loads CRLF files and preserves unknown content through disk round-trips', () => {
    const content = [
      '---',
      'id: task-crlf',
      'created: 2026-01-01',
      'modified: 2026-01-02',
      'status: todo',
      'tags: [task]',
      'aliases: [keep]',
      '---',
      '',
      '# CRLF task',
      '',
      '## Description',
      'Known',
      '',
      '## Notes',
      '- [ ] not a subtask',
      '',
    ].join('\r\n');
    writeFileSync(join(dir, 'task-crlf.md'), content, 'utf-8');

    const { tasks, errors } = loadAllFromDisk();
    expect(errors).toEqual([]);
    expect(tasks).toHaveLength(1);
    const loaded = tasks[0]!;
    expect(loaded.inlineSubtasks).toEqual([]);
    expect(loaded.preserved).toEqual({
      frontmatter: ['aliases: [keep]'],
      sections: ['## Notes\n- [ ] not a subtask'],
    });

    writeTaskToDisk(loaded);
    expect(readTaskFromDisk('task-crlf')).toEqual(loaded);
  });
});

describe('parent-child relationship through files', () => {
  it('uses the parent Subtasks section as the source of truth and the child parent field as a reference', () => {
    const parent = makeTask({
      id: 'task-parent',
      parent: undefined,
      project: undefined,
      dueDate: undefined,
      completedAt: undefined,
      inlineSubtasks: [],
      fileSubtaskIds: ['task-child'],
      title: 'Parent',
    });
    const child = makeTask({
      id: 'task-child',
      parent: 'task-parent',
      project: undefined,
      dueDate: undefined,
      completedAt: undefined,
      inlineSubtasks: [],
      fileSubtaskIds: [],
      title: 'Child',
    });
    writeTaskToDisk(parent);
    writeTaskToDisk(child);

    expect(readTaskFromDisk('task-parent')!.fileSubtaskIds).toEqual(['task-child']);
    expect(readTaskFromDisk('task-child')!.parent).toBe('task-parent');

    // An external edit that removes the wikilink from the parent is the real deletion.
    const parentFile = join(dir, 'task-parent.md');
    writeFileSync(parentFile, readFileSync(parentFile, 'utf-8').replace('- [[task-child]]\n', ''), 'utf-8');
    expect(readTaskFromDisk('task-parent')!.fileSubtaskIds).toEqual([]);
    // The child keeps its optimized reference until something rewrites that file.
    expect(readTaskFromDisk('task-child')!.parent).toBe('task-parent');
  });
});
