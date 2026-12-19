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
