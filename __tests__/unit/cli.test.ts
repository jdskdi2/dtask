import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const ROOT = resolve(import.meta.dirname, '../..');
const CLI = join(ROOT, 'src/cli/index.ts');

let dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'dtask-cli-'));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

function runCli(...args: string[]) {
  return spawnSync(process.execPath, ['--import', 'tsx', CLI, ...args], {
    cwd: ROOT,
    env: { ...process.env, DTASK_PROJECTS_DIR: dir },
    encoding: 'utf-8',
  });
}


function entityPath(id: string): string {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const candidates = entry.endsWith('.md')
      ? [full]
      : (() => { try { return readdirSync(full).filter(n => n.endsWith('.md')).map(n => join(full, n)); } catch { return []; } })();
    for (const candidate of candidates) {
      const match = /^id:\s*(.+)$/m.exec(readFileSync(candidate, 'utf-8'));
      if (match && (match[1] ?? '').trim() === id) return candidate;
    }
  }
  return join(dir, `${id}.md`);
}

function readEntity(id: string): string {
  return readFileSync(entityPath(id), 'utf-8');
}

function createProject(name = 'CLI Project'): string {
  const result = runCli('project', 'create', name);
  expect(result.status).toBe(0);
  const match = /Created project: (\S+) \(/.exec(result.stdout);
  expect(match).not.toBeNull();
  return match![1]!;
}

function createTask(projectId: string, title = 'CLI Task'): string {
  const result = runCli('task', 'create', projectId, title);
  expect(result.status).toBe(0);
  const match = /Created task: (\S+) \(/.exec(result.stdout);
  expect(match).not.toBeNull();
  return match![1]!;
}

function parseJson(stdout: string): unknown {
  // Single JSON value, no extra text on stdout.
  return JSON.parse(stdout.trim());
}

describe('CLI milestone commands', () => {
  it('adds, lists, and updates milestones with persisted status changes', () => {
    const pid = createProject();

    const added = runCli('milestone', 'add', pid, '2026-08-01', 'Launch');
    expect(added.status).toBe(0);
    expect(added.stdout).toContain(`Added milestone to ${pid}: 2026-08-01 Launch`);

    const listed = runCli('milestone', 'list', pid);
    expect(listed.status).toBe(0);
    expect(listed.stdout).toContain('[0] ○ 2026-08-01: Launch');

    const updated = runCli('milestone', 'update', pid, '0', 'active');
    expect(updated.status).toBe(0);
    expect(updated.stdout).toContain('Updated milestone 0 → active');

    const listedAfter = runCli('milestone', 'list', pid);
    expect(listedAfter.status).toBe(0);
    expect(listedAfter.stdout).toContain('[0] ◐ 2026-08-01: Launch');
    const raw = readEntity(pid);
    expect(raw).toContain('- [>] 2026-08-01: Launch');
    expect(raw).toContain('## Milestone Changes');
  }, 30_000);

  it('rejects invalid milestone status and index values with nonzero exit codes', () => {
    const pid = createProject();
    expect(runCli('milestone', 'add', pid, '2026-08-01', 'Launch').status).toBe(0);

    const badStatus = runCli('milestone', 'update', pid, '0', 'bogus');
    expect(badStatus.status).not.toBe(0);
    expect(badStatus.stderr).toContain('Invalid status: bogus. Use: future, active, done');

    const badIndex = runCli('milestone', 'update', pid, 'abc', 'active');
    expect(badIndex.status).not.toBe(0);
    expect(badIndex.stderr).toContain('Invalid index: abc');

    const outOfRange = runCli('milestone', 'update', pid, '9', 'active');
    expect(outOfRange.status).not.toBe(0);
    expect(outOfRange.stderr).toContain(`Milestone index 9 not found in project "${pid}".`);

    expect(readEntity(pid)).toContain('- [ ] 2026-08-01: Launch');
  }, 30_000);

  it('sets a milestone date with a reason, persists it, and treats the same date as a no-op', () => {
    const pid = createProject();
    expect(runCli('milestone', 'add', pid, '2026-08-01', 'Launch').status).toBe(0);

    const updated = runCli('milestone', 'set-date', pid, '0', '2026-09-15', 'vendor', 'delay');
    expect(updated.status).toBe(0);
    expect(updated.stdout).toContain('Updated milestone 0 → 2026-09-15');

    const listed = runCli('milestone', 'list', pid);
    expect(listed.status).toBe(0);
    expect(listed.stdout).toContain('[0] ○ 2026-09-15: Launch');
    expect(listed.stdout).not.toContain('2026-08-01');

    const shown = runCli('project', 'show', pid);
    expect(shown.status).toBe(0);
    expect(shown.stdout).toContain('2026-09-15: Launch');

    const raw = readEntity(pid);
    expect(raw).toContain('- [ ] 2026-09-15: Launch');
    expect(raw).toContain('## Milestone Changes');
    const historyLine = raw.split('\n').find(line => line.includes('vendor delay'));
    expect(historyLine).toBeDefined();
    expect(historyLine).toContain('Launch');
    expect(historyLine).toContain('2026-08-01');
    expect(historyLine).toContain('2026-09-15');

    const sameDate = runCli('milestone', 'set-date', pid, '0', '2026-09-15', 'another', 'reason');
    expect(sameDate.status).toBe(0);
    expect(sameDate.stdout).toContain('Updated milestone 0 → 2026-09-15');
    expect(readEntity(pid)).toBe(raw);
  }, 30_000);

  it('rejects invalid milestone set-date inputs on stderr without changing the file', () => {
    const pid = createProject();
    expect(runCli('milestone', 'add', pid, '2026-08-01', 'Launch').status).toBe(0);
    const before = readEntity(pid);

    const cases: Array<[string[], string]> = [
      [['milestone', 'set-date', pid, '0', '2026-02-30', 'vendor', 'delay'], 'Invalid date: 2026-02-30. Use: YYYY-MM-DD'],
      [['milestone', 'set-date', pid, '0', '2026/09/15', 'vendor', 'delay'], 'Invalid date: 2026/09/15. Use: YYYY-MM-DD'],
      [['milestone', 'set-date', pid, 'abc', '2026-09-15', 'vendor', 'delay'], 'Invalid index: abc'],
      [['milestone', 'set-date', pid, '9', '2026-09-15', 'vendor', 'delay'], `Milestone index 9 not found in project "${pid}".`],
      [['milestone', 'set-date', 'missing', '0', '2026-09-15', 'vendor', 'delay'], 'Project "missing" not found.'],
      [['milestone', 'set-date', pid, '0', '2026-09-15'], 'reason'],
    ];

    for (const [args, message] of cases) {
      const result = runCli(...args);
      expect(result.status, args.join(' ')).not.toBe(0);
      expect(result.stderr, args.join(' ')).toContain(message);
      expect(result.stdout, args.join(' ')).not.toContain('Updated milestone');
      expect(readEntity(pid), args.join(' ')).toBe(before);
    }
  }, 60_000);
});

describe('CLI subtask commands', () => {
  it('adds and toggles inline subtasks and persists the checklist', () => {
    const pid = createProject();
    const tid = createTask(pid);

    const first = runCli('subtask', 'add', tid, 'First step');
    expect(first.status).toBe(0);
    expect(first.stdout).toContain(`Added subtask to ${tid}: First step`);
    expect(runCli('subtask', 'add', tid, 'Second step').status).toBe(0);

    const toggled = runCli('subtask', 'toggle', tid, '0');
    expect(toggled.status).toBe(0);
    expect(toggled.stdout).toContain('Toggled subtask 0 → done');

    const shown = runCli('task', 'show', tid);
    expect(shown.status).toBe(0);
    expect(shown.stdout).toContain('Subtasks:');
    expect(shown.stdout).toContain('● First step');
    expect(shown.stdout).toContain('○ Second step');
    const raw = readEntity(tid);
    expect(raw).toContain('- [x] First step');
    expect(raw).toContain('- [ ] Second step');
  }, 30_000);

  it('rejects invalid subtask index values with nonzero exit codes', () => {
    const pid = createProject();
    const tid = createTask(pid);
    expect(runCli('subtask', 'add', tid, 'First step').status).toBe(0);

    const badIndex = runCli('subtask', 'toggle', tid, 'abc');
    expect(badIndex.status).not.toBe(0);
    expect(badIndex.stderr).toContain('Invalid index: abc');

    const outOfRange = runCli('subtask', 'toggle', tid, '5');
    expect(outOfRange.status).not.toBe(0);
    expect(outOfRange.stderr).toContain(`Subtask index 5 not found in task "${tid}".`);
  }, 30_000);
});

describe('CLI project show', () => {
  it('prints milestones and risks', () => {
    const pid = createProject();
    expect(runCli('milestone', 'add', pid, '2026-08-01', 'Launch').status).toBe(0);
    const file = entityPath(pid);
    writeFileSync(
      file,
      readFileSync(file, 'utf-8') + '\n## Risk\n- [ ] High: Payment API dependency\n- [p] Medium: Designer shortage\n- [x] Low: Slow CI\n',
      'utf-8',
    );

    const shown = runCli('project', 'show', pid);
    expect(shown.status).toBe(0);
    expect(shown.stdout).toContain('Milestones:');
    expect(shown.stdout).toContain('○ 2026-08-01: Launch');
    expect(shown.stdout).toContain('Risks:');
    expect(shown.stdout).toContain('○ High: Payment API dependency');
    expect(shown.stdout).toContain('◐ Medium: Designer shortage');
    expect(shown.stdout).toContain('● Low: Slow CI');
  }, 30_000);
});

describe('CLI task due date', () => {
  it('persists --due, shows it in task show, and leaves undated tasks unchanged', () => {
    const pid = createProject();

    const created = runCli('task', 'create', pid, 'Dated task', '--due', '2026-09-01');
    expect(created.status).toBe(0);
    const match = /Created task: (\S+) \(/.exec(created.stdout);
    expect(match).not.toBeNull();
    const tid = match![1]!;
    expect(readEntity(tid)).toMatch(/^dueDate: 2026-09-01$/m);

    const shown = runCli('task', 'show', tid);
    expect(shown.status).toBe(0);
    expect(shown.stdout).toContain('DueDate: 2026-09-01');

    const undatedId = createTask(pid, 'Undated task');
    expect(readEntity(undatedId)).not.toContain('dueDate:');
    expect(runCli('task', 'show', undatedId).stdout).not.toContain('DueDate:');
  }, 30_000);

  it('rejects malformed and impossible --due values on stderr without creating a task', () => {
    const pid = createProject();
    const filesBefore = readdirSync(dir).sort();

    for (const due of ['2026/09/01', '2026-9-1', 'not-a-date', '2026-02-30', '2026-13-01', '2027-02-29']) {
      const result = runCli('task', 'create', pid, 'Bad due', '--due', due);
      expect(result.status, due).not.toBe(0);
      expect(result.stderr, due).toContain(`Invalid due date: ${due}. Use: YYYY-MM-DD`);
      expect(result.stdout, due).not.toContain('Created task:');
    }

    expect(readdirSync(dir).sort()).toEqual(filesBefore);
    expect(runCli('task', 'list', pid).stdout).toContain('No tasks found.');
  }, 60_000);
});

describe('CLI failure exit codes', () => {
  it('reports invalid task status on stderr with a nonzero exit code', () => {
    const pid = createProject();
    const tid = createTask(pid);

    const invalid = runCli('task', 'status', tid, 'bogus');
    expect(invalid.status).not.toBe(0);
    expect(invalid.stderr).toContain('Invalid status: bogus. Use: todo, in-progress, done');
    expect(readEntity(tid)).toContain('status: todo');
  }, 30_000);

  it('reports missing IDs on stderr with nonzero exit codes', () => {
    const cases: Array<[string[], string]> = [
      [['project', 'show', 'missing'], 'Project "missing" not found.'],
      [['project', 'delete', 'missing'], 'Project "missing" not found.'],
      [['task', 'list', 'missing'], 'Project "missing" not found.'],
      [['task', 'create', 'missing', 'T'], 'Project "missing" not found.'],
      [['task', 'show', 'missing'], 'Task "missing" not found.'],
      [['task', 'status', 'missing', 'done'], 'Task "missing" not found.'],
      [['task', 'delete', 'missing'], 'Task "missing" not found.'],
      [['milestone', 'list', 'missing'], 'Project "missing" not found.'],
      [['milestone', 'add', 'missing', '2026-01-01', 'X'], 'Project "missing" not found.'],
      [['milestone', 'update', 'missing', '0', 'active'], 'Project "missing" not found.'],
      [['subtask', 'add', 'missing', 'X'], 'Task "missing" not found.'],
      [['subtask', 'toggle', 'missing', '0'], 'Task "missing" not found.'],
    ];

    for (const [args, message] of cases) {
      const result = runCli(...args);
      expect(result.status, args.join(' ')).not.toBe(0);
      expect(result.stderr, args.join(' ')).toContain(message);
    }
  }, 60_000);
});

describe('CLI deletion', () => {
  it('removes task and project files from disk', () => {
    const pid = createProject();
    const tid = createTask(pid);

    const taskDelete = runCli('task', 'delete', tid);
    expect(taskDelete.status).toBe(0);
    expect(existsSync(entityPath(tid))).toBe(false);
    expect(runCli('task', 'list', pid).stdout).toContain('No tasks found.');

    const projectDelete = runCli('project', 'delete', pid);
    expect(projectDelete.status).toBe(0);
    expect(existsSync(entityPath(pid))).toBe(false);
    expect(runCli('project', 'list').stdout).toContain('No projects found.');
  }, 30_000);
});

describe('CLI --json output (FR-32)', () => {
  it('outputs empty arrays for empty lists (boundary)', () => {
    const projects = runCli('--json', 'project', 'list');
    expect(projects.status).toBe(0);
    expect(parseJson(projects.stdout)).toEqual([]);

    const tasks = runCli('task', 'list', '--json');
    expect(tasks.status).toBe(0);
    expect(parseJson(tasks.stdout)).toEqual([]);
  });

  it('outputs created project and task as JSON objects with domain fields (normal)', () => {
    const created = runCli('--json', 'project', 'create', 'JSON Project', '-d', 'desc');
    expect(created.status).toBe(0);
    const project = parseJson(created.stdout) as Record<string, unknown>;
    expect(project.title).toBe('JSON Project');
    expect(project.description).toBe('desc');
    expect(project.milestones).toEqual([]);
    expect(project.taskIds).toEqual([]);
    expect(project.github).toBeNull();
    const pid = project.id as string;
    expect(pid).toMatch(/^proj-/);

    const taskCreated = runCli('task', 'create', pid, 'JSON Task', '--due', '2026-12-31', '--json');
    expect(taskCreated.status).toBe(0);
    const task = parseJson(taskCreated.stdout) as Record<string, unknown>;
    expect(task.title).toBe('JSON Task');
    expect(task.status).toBe('todo');
    expect(task.project).toBe(pid);
    expect(task.dueDate).toBe('2026-12-31');
    expect(task.parent).toBeNull();
    expect(task.inlineSubtasks).toEqual([]);
  });

  it('outputs list/show/status/delete content as JSON (normal)', () => {
    const pid = createProject('Listed Project');
    const tid = createTask(pid, 'Listed Task');

    const projectList = parseJson(runCli('--json', 'project', 'list').stdout) as Array<Record<string, unknown>>;
    expect(projectList).toHaveLength(1);
    expect(projectList[0]!.id).toBe(pid);
    expect(projectList[0]!.title).toBe('Listed Project');
    expect(projectList[0]!.taskIds).toEqual([tid]);

    const taskList = parseJson(runCli('--json', 'task', 'list', pid).stdout) as Array<Record<string, unknown>>;
    expect(taskList).toHaveLength(1);
    expect(taskList[0]!.id).toBe(tid);
    expect(taskList[0]!.status).toBe('todo');

    const shown = parseJson(runCli('--json', 'task', 'show', tid).stdout) as Record<string, unknown>;
    expect(shown.title).toBe('Listed Task');

    const updated = parseJson(runCli('--json', 'task', 'status', tid, 'done').stdout) as Record<string, unknown>;
    expect(updated.status).toBe('done');
    expect(updated.completedAt).not.toBeNull();

    const deleted = parseJson(runCli('--json', 'task', 'delete', tid).stdout) as Record<string, unknown>;
    expect(deleted).toEqual({ deleted: true, id: tid });
  });

  it('outputs milestone and subtask results as JSON (normal)', () => {
    const pid = createProject();
    const tid = createTask(pid);

    const added = parseJson(runCli('--json', 'milestone', 'add', pid, '2026-08-01', 'Launch').stdout) as Record<string, unknown>;
    expect(added).toMatchObject({ projectId: pid, index: 0, date: '2026-08-01', title: 'Launch', status: 'future' });

    const listed = parseJson(runCli('--json', 'milestone', 'list', pid).stdout) as Array<Record<string, unknown>>;
    expect(listed).toHaveLength(1);
    expect(listed[0]!.title).toBe('Launch');

    const updated = parseJson(runCli('--json', 'milestone', 'update', pid, '0', 'active').stdout) as Record<string, unknown>;
    expect(updated.status).toBe('active');

    const subAdded = parseJson(runCli('--json', 'subtask', 'add', tid, 'step one').stdout) as Record<string, unknown>;
    expect(subAdded).toEqual({ taskId: tid, index: 0, text: 'step one', done: false });

    const toggled = parseJson(runCli('--json', 'subtask', 'toggle', tid, '0').stdout) as Record<string, unknown>;
    expect(toggled).toEqual({ taskId: tid, index: 0, text: 'step one', done: true });
  });

  it('outputs JSON error object with non-zero exit for nonexistent id (failure)', () => {
    const result = runCli('--json', 'task', 'show', 'task-nope00');
    expect(result.status).toBe(1);
    expect(parseJson(result.stdout)).toEqual({ error: 'Task "task-nope00" not found.' });
    expect(result.stderr).toBe('');
  });

  it('outputs JSON error for invalid input and does not create files (failure)', () => {
    const pid = createProject();
    const before = readdirSync(dir, { recursive: true }).length;
    const result = runCli('--json', 'task', 'create', pid, 'Bad', '--due', '2026-13-40');
    expect(result.status).toBe(1);
    expect(parseJson(result.stdout)).toEqual({ error: 'Invalid due date: 2026-13-40. Use: YYYY-MM-DD' });
    expect(readdirSync(dir, { recursive: true }).length).toBe(before);
  });
});

describe('CLI task move/rename (FR-33)', () => {
  function parseJson(stdout: string): unknown {
    return JSON.parse(stdout.trim());
  }

  function snapshot(): Map<string, string> {
    const result = new Map<string, string>();
    const walk = (current: string, prefix: string) => {
      for (const entry of readdirSync(current)) {
        const full = join(current, entry);
        const rel = prefix ? `${prefix}/${entry}` : entry;
        if (entry.endsWith('.md')) {
          result.set(rel, readFileSync(full, 'utf-8'));
        } else {
          try { walk(full, rel); } catch { /* not a directory */ }
        }
      }
    };
    walk(dir, '');
    return result;
  }

  it('moves a task to another project: lists, frontmatter, and file location (normal)', () => {
    const pidA = createProject('Project A');
    const pidB = createProject('Project B');
    const tid = createTask(pidA, 'Movable task');
    const oldPath = entityPath(tid);

    const moved = runCli('--json', 'task', 'move', tid, pidB);
    expect(moved.status).toBe(0);
    expect(parseJson(moved.stdout)).toMatchObject({ id: tid, title: 'Movable task', project: pidB });

    const newPath = entityPath(tid);
    expect(newPath).not.toBe(oldPath);
    expect(existsSync(oldPath)).toBe(false);
    expect(newPath).toContain('Project-B');
    expect(readEntity(tid)).toContain(`project: ${pidB}`);
    expect(readEntity(pidA)).not.toContain(`[[${tid}]]`);
    expect(readEntity(pidB)).toContain(`[[${tid}]]`);
    expect(runCli('task', 'list', pidA).stdout).toContain('No tasks found.');
    expect(runCli('task', 'list', pidB).stdout).toContain('Movable task');
  });

  it('moves a task to orphan with "none" and back (boundary)', () => {
    const pid = createProject('Home Project');
    const tid = createTask(pid, 'Orphan bound');

    const orphaned = runCli('--json', 'task', 'move', tid, 'none');
    expect(orphaned.status).toBe(0);
    expect(parseJson(orphaned.stdout)).toMatchObject({ id: tid, project: null });
    // Orphan task file sits at the data root, frontmatter has no project.
    expect(entityPath(tid)).toBe(join(dir, `${tid}-Orphan-bound.md`));
    expect(readEntity(tid)).not.toMatch(/^project:/m);
    expect(readEntity(pid)).not.toContain(`[[${tid}]]`);

    const back = runCli('task', 'move', tid, pid);
    expect(back.status).toBe(0);
    expect(back.stdout).toContain(`Moved task: ${tid}`);
    expect(entityPath(tid)).toContain('Home-Project');
    expect(readEntity(tid)).toContain(`project: ${pid}`);
  });

  it('moving to the same project succeeds without duplicating the list entry (boundary)', () => {
    const pid = createProject('Same Project');
    const tid = createTask(pid, 'Staying task');

    expect(runCli('task', 'move', tid, pid).status).toBe(0);
    const occurrences = readEntity(pid).split(`[[${tid}]]`).length - 1;
    expect(occurrences).toBe(1);
    expect(readEntity(tid)).toContain(`project: ${pid}`);
  });

  it('renames a task: title, filename slug, stable id and wikilink (normal)', () => {
    const pid = createProject('Rename Project');
    const tid = createTask(pid, 'Old title');
    const oldPath = entityPath(tid);

    const renamed = runCli('--json', 'task', 'rename', tid, '새', '제목', '테스트');
    expect(renamed.status).toBe(0);
    expect(parseJson(renamed.stdout)).toMatchObject({ id: tid, title: '새 제목 테스트', project: pid });

    const newPath = entityPath(tid);
    expect(newPath).not.toBe(oldPath);
    expect(existsSync(oldPath)).toBe(false);
    expect(newPath.endsWith(`${tid}-새-제목-테스트.md`)).toBe(true);
    expect(readEntity(tid)).toContain('# 새 제목 테스트');
    expect(readEntity(pid)).toContain(`[[${tid}]]`);
  });

  it('renaming to the same title succeeds and keeps the file (boundary)', () => {
    const pid = createProject('Same Title Project');
    const tid = createTask(pid, '같은 제목');

    const renamed = runCli('task', 'rename', tid, '같은 제목');
    expect(renamed.status).toBe(0);
    expect(entityPath(tid).endsWith(`${tid}-같은-제목.md`)).toBe(true);
    expect(readEntity(tid)).toContain('# 같은 제목');
  });

  it('fails on nonexistent task/project with no partial writes (failure)', () => {
    const pid = createProject('Stable Project');
    const tid = createTask(pid, 'Stable task');
    const before = snapshot();

    const badTask = runCli('--json', 'task', 'move', 'task-nope00', pid);
    expect(badTask.status).toBe(1);
    expect(parseJson(badTask.stdout)).toEqual({ error: 'Task "task-nope00" not found.' });

    const badProject = runCli('--json', 'task', 'move', tid, 'proj-nope00');
    expect(badProject.status).toBe(1);
    expect(parseJson(badProject.stdout)).toEqual({ error: 'Project "proj-nope00" not found.' });

    const badRename = runCli('--json', 'task', 'rename', 'task-nope00', 'New title');
    expect(badRename.status).toBe(1);
    expect(parseJson(badRename.stdout)).toEqual({ error: 'Task "task-nope00" not found.' });

    const badMoveText = runCli('task', 'move', tid, 'proj-nope00');
    expect(badMoveText.status).toBe(1);
    expect(badMoveText.stderr).toContain('not found');

    expect(snapshot()).toEqual(before);
  });
});

describe('CLI task-milestone link (requirements 1.4)', () => {
  function parseJson(stdout: string): unknown {
    return JSON.parse(stdout.trim());
  }

  function snapshot(): Map<string, string> {
    const result = new Map<string, string>();
    const walk = (current: string, prefix: string) => {
      for (const entry of readdirSync(current)) {
        const full = join(current, entry);
        const rel = prefix ? `${prefix}/${entry}` : entry;
        if (entry.endsWith('.md')) {
          result.set(rel, readFileSync(full, 'utf-8'));
        } else {
          try { walk(full, rel); } catch { /* not a directory */ }
        }
      }
    };
    walk(dir, '');
    return result;
  }

  function setupProjectWithMilestone(): string {
    const pid = createProject('Gate Project');
    expect(runCli('milestone', 'add', pid, '2026-12-31', 'Quality gate').status).toBe(0);
    return pid;
  }

  it('links on create and via task milestone, unlinks with none (normal)', () => {
    const pid = setupProjectWithMilestone();

    const created = runCli('--json', 'task', 'create', pid, 'Linked task', '--milestone', '2026-12-31');
    expect(created.status).toBe(0);
    const task = parseJson(created.stdout) as Record<string, unknown>;
    expect(task.milestone).toBe('2026-12-31');
    const tid = task.id as string;
    expect(readEntity(tid)).toContain('milestone: 2026-12-31');

    const unlinked = runCli('--json', 'task', 'milestone', tid, 'none');
    expect(unlinked.status).toBe(0);
    expect(parseJson(unlinked.stdout)).toMatchObject({ id: tid, milestone: null });
    expect(readEntity(tid)).not.toMatch(/^milestone:/m);

    const relinked = runCli('task', 'milestone', tid, '2026-12-31');
    expect(relinked.status).toBe(0);
    expect(relinked.stdout).toContain('milestone 2026-12-31');
    expect(readEntity(tid)).toContain('milestone: 2026-12-31');
  }, 30_000);

  it('auto-completes when the last linked task is done, reopens to active (normal)', () => {
    const pid = setupProjectWithMilestone();
    const t1 = createTask(pid, 'Gate task 1');
    const t2 = createTask(pid, 'Gate task 2');
    expect(runCli('task', 'milestone', t1, '2026-12-31').status).toBe(0);
    expect(runCli('task', 'milestone', t2, '2026-12-31').status).toBe(0);

    expect(runCli('task', 'status', t1, 'done').status).toBe(0);
    expect(readEntity(pid)).toContain('- [ ] 2026-12-31: Quality gate');

    expect(runCli('task', 'status', t2, 'done').status).toBe(0);
    const raw = readEntity(pid);
    expect(raw).toContain('- [x] 2026-12-31: Quality gate');
    expect(raw).toContain('자동 변경됨');

    expect(runCli('task', 'status', t1, 'todo').status).toBe(0);
    expect(readEntity(pid)).toContain('- [>] 2026-12-31: Quality gate');
  }, 30_000);

  it('manual override stands until the next linked-task change (boundary)', () => {
    const pid = setupProjectWithMilestone();
    const tid = createTask(pid, 'Gate task');
    expect(runCli('task', 'milestone', tid, '2026-12-31').status).toBe(0);

    // Manual done while linked task is not done: not overwritten immediately.
    expect(runCli('milestone', 'update', pid, '0', 'done').status).toBe(0);
    expect(readEntity(pid)).toContain('- [x] 2026-12-31: Quality gate');
    expect(runCli('milestone', 'list', pid).stdout).toContain('● 2026-12-31');

    // Next linked-task change re-syncs from task state.
    expect(runCli('task', 'status', tid, 'in-progress').status).toBe(0);
    expect(readEntity(pid)).toContain('- [>] 2026-12-31: Quality gate');
  }, 30_000);

  it('rejects unknown and ambiguous refs with no partial writes (failure)', () => {
    const pid = setupProjectWithMilestone();
    expect(runCli('milestone', 'add', pid, '2026-12-31', 'Second gate').status).toBe(0);
    const tid = createTask(pid, 'Unlinked task');
    const before = snapshot();

    const unknown = runCli('--json', 'task', 'milestone', tid, '2027-01-01');
    expect(unknown.status).toBe(1);
    expect((parseJson(unknown.stdout) as Record<string, unknown>).error).toContain('not found');

    const ambiguous = runCli('--json', 'task', 'create', pid, 'Ambiguous', '--milestone', '2026-12-31');
    expect(ambiguous.status).toBe(1);
    expect((parseJson(ambiguous.stdout) as Record<string, unknown>).error).toContain('Ambiguous');

    expect(snapshot()).toEqual(before);

    // date:title disambiguates.
    const picked = runCli('--json', 'task', 'milestone', tid, '2026-12-31:Second gate');
    expect(picked.status).toBe(0);
    expect(parseJson(picked.stdout)).toMatchObject({ id: tid, milestone: '2026-12-31:Second gate' });
  }, 30_000);

  it('milestone date change rewrites linked refs; move to another project unlinks (boundary)', () => {
    const pid = setupProjectWithMilestone();
    const other = createProject('Other Project');
    const tid = createTask(pid, 'Gate task');
    expect(runCli('task', 'milestone', tid, '2026-12-31').status).toBe(0);

    expect(runCli('milestone', 'set-date', pid, '0', '2027-01-15', 'slipped').status).toBe(0);
    expect(readEntity(tid)).toContain('milestone: 2027-01-15');

    // Link still works after the date change.
    expect(runCli('task', 'status', tid, 'done').status).toBe(0);
    expect(readEntity(pid)).toContain('- [x] 2027-01-15: Quality gate');

    const moved = runCli('--json', 'task', 'move', tid, other);
    expect(moved.status).toBe(0);
    expect(parseJson(moved.stdout)).toMatchObject({ id: tid, project: other, milestone: null });
    expect(readEntity(tid)).not.toMatch(/^milestone:/m);
  }, 30_000);
});

describe('CLI risk commands (FR-34)', () => {
  function parseJson(stdout: string): unknown {
    return JSON.parse(stdout.trim());
  }

  function snapshot(): Map<string, string> {
    const files = new Map<string, string>();
    const walk = (d: string) => {
      for (const entry of readdirSync(d, { withFileTypes: true })) {
        const full = join(d, entry.name);
        if (entry.isDirectory()) walk(full);
        else files.set(full, readFileSync(full, 'utf-8'));
      }
    };
    walk(dir);
    return files;
  }

  it('adds, lists, and updates risks with persisted status (normal)', () => {
    const pid = createProject();

    const empty = runCli('--json', 'risk', 'list', pid);
    expect(empty.status).toBe(0);
    expect(parseJson(empty.stdout)).toEqual([]);

    const emptyText = runCli('risk', 'list', pid);
    expect(emptyText.stdout).toContain('No risks found.');

    // Severity input is case-insensitive, stored canonical.
    const added = runCli('--json', 'risk', 'add', pid, 'HIGH', '결제', 'API', '의존성');
    expect(added.status).toBe(0);
    expect(parseJson(added.stdout)).toEqual({
      projectId: pid, index: 0, severity: 'high', status: 'open', description: '결제 API 의존성',
    });
    expect(readEntity(pid)).toContain('- [ ] High: 결제 API 의존성');

    const addedText = runCli('risk', 'add', pid, 'low', 'CI 속도');
    expect(addedText.status).toBe(0);
    expect(addedText.stdout).toContain(`Added risk to ${pid}: low CI 속도`);

    const listed = runCli('risk', 'list', pid);
    expect(listed.stdout).toContain('[0] ○ High: 결제 API 의존성');
    expect(listed.stdout).toContain('[1] ○ Low: CI 속도');

    const progress = runCli('--json', 'risk', 'update', pid, '0', 'progress');
    expect(progress.status).toBe(0);
    expect(parseJson(progress.stdout)).toMatchObject({ index: 0, status: 'progress' });
    expect(readEntity(pid)).toContain('- [p] High: 결제 API 의존성');

    // Skipping a step forward is allowed; same status is a no-op success.
    expect(runCli('risk', 'update', pid, '0', 'closed').status).toBe(0);
    expect(runCli('risk', 'update', pid, '0', 'closed').status).toBe(0);
    expect(readEntity(pid)).toContain('- [x] High: 결제 API 의존성');

    const listedJson = runCli('risk', 'list', pid, '--json');
    expect(parseJson(listedJson.stdout)).toEqual([
      { projectId: pid, index: 0, severity: 'high', status: 'closed', description: '결제 API 의존성' },
      { projectId: pid, index: 1, severity: 'low', status: 'open', description: 'CI 속도' },
    ]);
  }, 30_000);

  it('rejects invalid severity/status/backward transition with no partial write (failure)', () => {
    const pid = createProject();
    expect(runCli('risk', 'add', pid, 'medium', '디자이너 리소스 부족').status).toBe(0);
    expect(runCli('risk', 'update', pid, '0', 'closed').status).toBe(0);
    const before = snapshot();

    const badSeverity = runCli('--json', 'risk', 'add', pid, 'critical', 'nope');
    expect(badSeverity.status).toBe(1);
    expect((parseJson(badSeverity.stdout) as Record<string, unknown>).error).toContain('Invalid severity');
    expect(badSeverity.stderr).toBe('');

    const badStatus = runCli('--json', 'risk', 'update', pid, '0', 'done');
    expect(badStatus.status).toBe(1);
    expect((parseJson(badStatus.stdout) as Record<string, unknown>).error).toContain('Invalid status');

    const backward = runCli('--json', 'risk', 'update', pid, '0', 'open');
    expect(backward.status).toBe(1);
    expect((parseJson(backward.stdout) as Record<string, unknown>).error).toContain('forward-only');

    const backwardText = runCli('risk', 'update', pid, '0', 'progress');
    expect(backwardText.status).toBe(1);
    expect(backwardText.stderr).toContain('forward-only');

    const noProject = runCli('--json', 'risk', 'list', 'proj-nope00');
    expect(noProject.status).toBe(1);
    expect((parseJson(noProject.stdout) as Record<string, unknown>).error).toContain('not found');

    const noIndex = runCli('--json', 'risk', 'update', pid, '9', 'progress');
    expect(noIndex.status).toBe(1);
    expect((parseJson(noIndex.stdout) as Record<string, unknown>).error).toContain('Risk index 9 not found');

    const badIndex = runCli('--json', 'risk', 'update', pid, '-1', 'progress');
    expect(badIndex.status).toBe(1);

    expect(snapshot()).toEqual(before);
  }, 30_000);
});

describe('CLI task priority (requirements 1.4)', () => {
  it('creates with --priority, changes and clears it, JSON field present', () => {
    const pid = createProject();
    const created = runCli('--json', 'task', 'create', pid, 'Urgent', '--priority', 'high');
    expect(created.status).toBe(0);
    const task = parseJson(created.stdout) as Record<string, unknown>;
    expect(task.priority).toBe('high');
    const tid = task.id as string;
    expect(readEntity(tid)).toContain('priority: high');

    const plain = runCli('--json', 'task', 'create', pid, 'Plain');
    expect((parseJson(plain.stdout) as Record<string, unknown>).priority).toBeNull();

    const lowered = runCli('--json', 'task', 'priority', tid, 'low');
    expect(lowered.status).toBe(0);
    expect((parseJson(lowered.stdout) as Record<string, unknown>).priority).toBe('low');

    const cleared = runCli('task', 'priority', tid, 'none');
    expect(cleared.status).toBe(0);
    expect(readEntity(tid)).not.toMatch(/^priority:/m);
  }, 30_000);

  it('rejects invalid priority and missing task without writing', () => {
    const pid = createProject();
    const tid = createTask(pid);
    const before = readEntity(tid);

    const badCreate = runCli('--json', 'task', 'create', pid, 'Nope', '--priority', 'urgent');
    expect(badCreate.status).toBe(1);
    expect((parseJson(badCreate.stdout) as Record<string, unknown>).error).toContain('Invalid priority');

    const badLevel = runCli('--json', 'task', 'priority', tid, 'urgent');
    expect(badLevel.status).toBe(1);
    expect((parseJson(badLevel.stdout) as Record<string, unknown>).error).toContain('Invalid priority');

    const missing = runCli('--json', 'task', 'priority', 'task-nope00', 'high');
    expect(missing.status).toBe(1);
    expect(readEntity(tid)).toBe(before);
  }, 30_000);
});

describe('CLI project status (requirements 1.4)', () => {
  it('creates with --status, changes it, list and JSON show it', () => {
    const created = runCli('--json', 'project', 'create', 'Old Stuff', '--status', 'archived');
    expect(created.status).toBe(0);
    const project = parseJson(created.stdout) as Record<string, unknown>;
    expect(project.status).toBe('archived');
    const pid = project.id as string;
    expect(readEntity(pid)).toContain('status: archived');

    const plain = runCli('--json', 'project', 'create', 'Fresh');
    expect((parseJson(plain.stdout) as Record<string, unknown>).status).toBeNull();

    const listed = runCli('project', 'list');
    expect(listed.stdout).toContain('[archived]');
    expect(listed.stdout).toContain('[active]');

    const revived = runCli('--json', 'project', 'status', pid, 'active');
    expect(revived.status).toBe(0);
    expect((parseJson(revived.stdout) as Record<string, unknown>).status).toBe('active');
    expect(readEntity(pid)).toContain('status: active');
  }, 30_000);

  it('rejects invalid status and missing project without writing', () => {
    const pid = createProject();
    const before = readEntity(pid);
    const bad = runCli('--json', 'project', 'status', pid, 'paused');
    expect(bad.status).toBe(1);
    expect((parseJson(bad.stdout) as Record<string, unknown>).error).toContain('Invalid status');
    const badCreate = runCli('--json', 'project', 'create', 'Nope', '--status', 'paused');
    expect(badCreate.status).toBe(1);
    const missing = runCli('--json', 'project', 'status', 'proj-nope00', 'done');
    expect(missing.status).toBe(1);
    expect(readEntity(pid)).toBe(before);
  }, 30_000);
});
