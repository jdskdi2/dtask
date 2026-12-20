import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Project, Task } from '../../src/core/types.ts';
import {
  ensureProjectsDir,
  resolveProjectsDir,
  projectFilePath,
  writeProjectToDisk,
  writeTaskToDisk,
  deleteFileFromDisk,
  loadAllFromDisk,
  ConcurrentEditError,
  externalChangeError,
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

  it('falls back to the old flat path for an entity not on disk', () => {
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

    const raw = readFileSync(join(dir, 'A-project', 'project.md'), 'utf-8');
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
    expect(loadAllFromDisk().projects).toEqual([project]);
  });
});

describe('task files on disk', () => {
  it('round-trips frontmatter, checklists and wikilinks', () => {
    const task = makeTask();
    writeTaskToDisk(task);

    const raw = readFileSync(join(dir, 'task-a-A-task.md'), 'utf-8');
    expect(raw).toContain('status: in-progress');
    expect(raw).toContain('parent: task-parent');
    expect(raw).toContain('project: proj-a');
    expect(raw).toContain('dueDate: 2026-03-01');
    expect(raw).toContain('completedAt: 2026-01-03T10:00:00.000Z');
    expect(raw).toContain('- [x] First');
    expect(raw).toContain('- [ ] Second');
    expect(raw).toContain('- [[task-child]]');
    expect(loadAllFromDisk().tasks).toEqual([task]);
  });
});

describe('deleting files', () => {
  it('unlinks an existing file and ignores missing files', () => {
    writeProjectToDisk(makeProject());
    const fp = join(dir, 'A-project', 'project.md');
    expect(existsSync(fp)).toBe(true);

    deleteFileFromDisk('proj-a');
    expect(existsSync(fp)).toBe(false);
    expect(loadAllFromDisk().projects).toEqual([]);

    expect(() => deleteFileFromDisk('proj-never-created')).not.toThrow();
  });
});

describe('listing and loading files', () => {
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
    expect(loadAllFromDisk().tasks).toEqual([loaded]);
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
    const byId = (id: string) => loadAllFromDisk().tasks.find(task => task.id === id)!;

    expect(byId('task-parent').fileSubtaskIds).toEqual(['task-child']);
    expect(byId('task-child').parent).toBe('task-parent');

    // An external edit that removes the wikilink from the parent is the real deletion.
    const parentFile = join(dir, 'task-parent-Parent.md');
    writeFileSync(parentFile, readFileSync(parentFile, 'utf-8').replace('- [[task-child]]\n', ''), 'utf-8');
    expect(byId('task-parent').fileSubtaskIds).toEqual([]);
    // The child keeps its optimized reference until something rewrites that file.
    expect(byId('task-child').parent).toBe('task-parent');
  });
});

describe('file layout (requirements 1.4)', () => {
  it('writes a project into its own folder and tasks beside it with title slugs', () => {
    writeProjectToDisk(makeProject({ title: 'skills 레포' }));
    writeTaskToDisk(makeTask({ title: '언어 규칙 반영' }));

    expect(existsSync(join(dir, 'skills-레포', 'project.md'))).toBe(true);
    expect(existsSync(join(dir, 'skills-레포', 'task-a-언어-규칙-반영.md'))).toBe(true);
    expect(loadAllFromDisk().projects.map(p => p.id)).toEqual(['proj-a']);
    expect(loadAllFromDisk().tasks.map(t => t.id)).toEqual(['task-a']);
  });

  it('loads the old flat layout and migrates on save', () => {
    writeFileSync(join(dir, 'proj-old.md'), [
      '---', 'id: proj-old', 'created: 2026-01-01', 'modified: 2026-01-01',
      'tags: [project]', '---', '', '# 옛 프로젝트', '', '## Description', 'old', '',
      '## Tasks', '- [[task-old]]', '',
    ].join('\n'), 'utf-8');
    writeFileSync(join(dir, 'task-old.md'), [
      '---', 'id: task-old', 'created: 2026-01-01', 'modified: 2026-01-01',
      'status: todo', 'tags: [task]', 'project: proj-old', '---', '',
      '# 옛 작업', '', '## Description', '', '',
    ].join('\n'), 'utf-8');

    const loaded = loadAllFromDisk();
    expect(loaded.projects.map(p => p.id)).toEqual(['proj-old']);
    expect(loaded.tasks.map(t => t.id)).toEqual(['task-old']);

    writeProjectToDisk(loaded.projects[0]!);
    writeTaskToDisk(loaded.tasks[0]!);

    expect(existsSync(join(dir, 'proj-old.md'))).toBe(false);
    expect(existsSync(join(dir, 'task-old.md'))).toBe(false);
    expect(existsSync(join(dir, '옛-프로젝트', 'project.md'))).toBe(true);
    expect(existsSync(join(dir, '옛-프로젝트', 'task-old-옛-작업.md'))).toBe(true);
    expect(loadAllFromDisk().tasks.map(t => t.id)).toEqual(['task-old']);
  });

  it('keeps orphan tasks at the root with a title slug', () => {
    writeTaskToDisk(makeTask({ project: undefined, parent: undefined, title: '혼자 있는 작업' }));
    expect(existsSync(join(dir, 'task-a-혼자-있는-작업.md'))).toBe(true);
    expect(loadAllFromDisk().tasks.map(t => t.id)).toEqual(['task-a']);
  });

  it('suffixes the folder when two projects slugify to the same name', () => {
    writeProjectToDisk(makeProject({ id: 'proj-aaa111', title: '같은 이름' }));
    writeProjectToDisk(makeProject({ id: 'proj-bbb222', title: '같은 이름' }));

    expect(existsSync(join(dir, '같은-이름', 'project.md'))).toBe(true);
    expect(existsSync(join(dir, '같은-이름-bbb222', 'project.md'))).toBe(true);
    expect(loadAllFromDisk().projects.map(p => p.id).sort()).toEqual(['proj-aaa111', 'proj-bbb222']);
  });

  it('slugifies Korean titles and strips path-unsafe characters', () => {
    writeProjectToDisk(makeProject({ title: '업무 정리: 1/2 단계?' }));
    writeTaskToDisk(makeTask({ title: 'a/b\\c:d*e' }));

    expect(existsSync(join(dir, '업무-정리-12-단계', 'project.md'))).toBe(true);
    expect(existsSync(join(dir, '업무-정리-12-단계', 'task-a-abcde.md'))).toBe(true);
  });

  it('finds entities after external renames and keeps the renamed path on save', () => {
    writeProjectToDisk(makeProject({ title: '원래 이름' }));
    writeTaskToDisk(makeTask({ title: '원래 작업' }));
    renameSync(join(dir, '원래-이름'), join(dir, '바뀐-폴더'));
    renameSync(
      join(dir, '바뀐-폴더', 'task-a-원래-작업.md'),
      join(dir, '바뀐-폴더', '내가-바꾼-파일.md'),
    );

    const loaded = loadAllFromDisk();
    expect(loaded.projects.map(p => p.id)).toEqual(['proj-a']);
    expect(loaded.tasks.map(t => t.id)).toEqual(['task-a']);

    writeProjectToDisk(loaded.projects[0]!);
    writeTaskToDisk(loaded.tasks[0]!);
    expect(existsSync(join(dir, '바뀐-폴더', 'project.md'))).toBe(true);
    expect(existsSync(join(dir, '바뀐-폴더', '내가-바꾼-파일.md'))).toBe(true);
  });

  it('deletes files in the new layout and prunes the empty project folder', () => {
    writeProjectToDisk(makeProject({ title: '지울 프로젝트' }));
    writeTaskToDisk(makeTask());
    deleteFileFromDisk('task-a');
    deleteFileFromDisk('proj-a');
    expect(existsSync(join(dir, '지울-프로젝트'))).toBe(false);
    expect(loadAllFromDisk()).toEqual({ projects: [], tasks: [], errors: [] });
  });
});

describe('concurrent edit protection (requirements 1.4)', () => {
  it('refuses to overwrite a file edited externally since load', () => {
    writeProjectToDisk(makeProject());
    const loaded = loadAllFromDisk().projects[0]!;
    const path = projectFilePath('proj-a');
    const external = readFileSync(path, 'utf-8').replace('A project', 'Edited in Obsidian');
    writeFileSync(path, external, 'utf-8');

    expect(externalChangeError('proj-a')).toContain('Concurrent edit');
    expect(() => writeProjectToDisk({ ...loaded, title: 'Clobber' })).toThrow(ConcurrentEditError);
    expect(readFileSync(path, 'utf-8')).toBe(external);
  });

  it('allows a pure external rename with unchanged content', () => {
    writeTaskToDisk(makeTask({ project: undefined, parent: undefined }));
    const loaded = loadAllFromDisk().tasks[0]!;
    const files = readdirSync(dir).filter(n => n.endsWith('.md'));
    expect(files).toHaveLength(1);
    renameSync(join(dir, files[0]!), join(dir, 'renamed-by-hand.md'));

    expect(externalChangeError('task-a')).toBeUndefined();
    writeTaskToDisk({ ...loaded, title: 'Still writable' });
    expect(readFileSync(join(dir, 'renamed-by-hand.md'), 'utf-8')).toContain('# Still writable');
  });

  it('refuses delete and detects external deletion', () => {
    writeTaskToDisk(makeTask({ project: undefined, parent: undefined }));
    loadAllFromDisk();
    const path = join(dir, readdirSync(dir).find(n => n.endsWith('.md'))!);
    writeFileSync(path, readFileSync(path, 'utf-8') + '\nexternal note\n', 'utf-8');
    expect(() => deleteFileFromDisk('task-a')).toThrow(ConcurrentEditError);
    expect(existsSync(path)).toBe(true);

    loadAllFromDisk();
    rmSync(path);
    expect(externalChangeError('task-a')).toContain('deleted on disk');
  });

  it('writes normally after refresh reloads the external edit', () => {
    writeProjectToDisk(makeProject());
    loadAllFromDisk();
    const path = projectFilePath('proj-a');
    writeFileSync(path, readFileSync(path, 'utf-8').replace('A project', 'External title'), 'utf-8');

    const reloaded = loadAllFromDisk().projects[0]!;
    expect(reloaded.title).toBe('External title');
    writeProjectToDisk({ ...reloaded, description: 'updated' });
    expect(readFileSync(path, 'utf-8')).toContain('updated');
  });
});
