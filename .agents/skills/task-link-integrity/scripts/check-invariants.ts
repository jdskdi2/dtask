import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getStore, resetStore, type Store } from '../../../../src/core/store.ts';
import type { StoreData, TaskStatus } from '../../../../src/core/types.ts';

interface Violation {
  invariant: string;
  detail: string;
}

const STATUSES: readonly TaskStatus[] = ['todo', 'in-progress', 'done'];
const NEXT_STATUS: Readonly<Record<TaskStatus, TaskStatus>> = {
  todo: 'in-progress',
  'in-progress': 'done',
  done: 'todo',
};

function checkInvariants(data: StoreData): Violation | undefined {
  for (const p of Object.values(data.projects)) {
    if (new Set(p.taskIds).size !== p.taskIds.length) {
      return { invariant: 'project-taskids-unique', detail: `project ${p.id} has duplicate taskIds` };
    }
    for (const tid of p.taskIds) {
      const t = data.tasks[tid];
      if (!t) {
        return { invariant: 'project-taskids-exist', detail: `project ${p.id} lists missing task ${tid}` };
      }
      if (t.project !== p.id) {
        return {
          invariant: 'project-task-bidirectional',
          detail: `project ${p.id} lists task ${tid} but task.project is ${t.project ?? '(unset)'}`,
        };
      }
    }
  }

  for (const t of Object.values(data.tasks)) {
    if (!STATUSES.includes(t.status)) {
      return { invariant: 'task-status-enum', detail: `task ${t.id} has status ${String(t.status)}` };
    }
    if ((t.status === 'done') !== Boolean(t.completedAt)) {
      return {
        invariant: 'completedat-iff-done',
        detail: `task ${t.id} status=${t.status} completedAt=${t.completedAt ?? '(unset)'}`,
      };
    }
    if (t.project) {
      const p = data.projects[t.project];
      if (!p) {
        return { invariant: 'task-project-exists', detail: `task ${t.id} references missing project ${t.project}` };
      }
      if (!p.taskIds.includes(t.id)) {
        return {
          invariant: 'project-task-bidirectional',
          detail: `task ${t.id} has project=${t.project} but project does not list it`,
        };
      }
    }
    if (new Set(t.fileSubtaskIds).size !== t.fileSubtaskIds.length) {
      return { invariant: 'file-subtasks-unique', detail: `task ${t.id} has duplicate fileSubtaskIds` };
    }
    if (t.parent) {
      if (t.parent === t.id) {
        return { invariant: 'task-parent-not-self', detail: `task ${t.id} is its own parent` };
      }
      const parent = data.tasks[t.parent];
      if (!parent) {
        return { invariant: 'task-parent-exists', detail: `task ${t.id} references missing parent ${t.parent}` };
      }
      if (!parent.fileSubtaskIds.includes(t.id)) {
        return {
          invariant: 'parent-child-bidirectional',
          detail: `task ${t.id} has parent=${t.parent} but parent does not list it`,
        };
      }
    }
    for (const sid of t.fileSubtaskIds) {
      const child = data.tasks[sid];
      if (!child) {
        return { invariant: 'file-subtasks-exist', detail: `task ${t.id} lists missing subtask ${sid}` };
      }
      if (child.parent !== t.id) {
        return {
          invariant: 'parent-child-bidirectional',
          detail: `task ${t.id} lists subtask ${sid} but child.parent is ${child.parent ?? '(unset)'}`,
        };
      }
    }
  }
  return undefined;
}

interface Step {
  label: string;
  run: (s: Store) => void;
  post?: (s: Store) => Violation | undefined;
}

interface RunResult {
  label: string;
  violation?: Violation;
  history: string[];
}

function execute(label: string, maxSteps: number, provider: (s: Store, i: number) => Step | null): RunResult {
  const dir = mkdtempSync(join(tmpdir(), 'dtask-link-check-'));
  const prev = process.env.DTASK_PROJECTS_DIR;
  process.env.DTASK_PROJECTS_DIR = dir;
  const history: string[] = [];
  try {
    resetStore();
    let store = getStore();
    for (let i = 0; i < maxSteps; i++) {
      const step = provider(store, i);
      if (!step) break;
      step.run(store);
      history.push(step.label);
      resetStore();
      store = getStore();
      const post = step.post?.(store);
      if (post) return { label, violation: post, history };
      const v = checkInvariants(store.getData());
      if (v) return { label, violation: v, history };
    }
    return { label, history };
  } finally {
    resetStore();
    if (prev === undefined) delete process.env.DTASK_PROJECTS_DIR;
    else process.env.DTASK_PROJECTS_DIR = prev;
    rmSync(dir, { recursive: true, force: true });
  }
}

function fromSteps(steps: ReadonlyArray<readonly [string, (s: Store) => void]>): (s: Store, i: number) => Step | null {
  return (_s: Store, i: number) => {
    const step = steps[i];
    return step ? { label: step[0], run: step[1] } : null;
  };
}

function scenarioResults(): RunResult[] {
  const results: RunResult[] = [];

  {
    let pid = '', aid = '', bid = '';
    results.push(execute('delete-child', 10, fromSteps([
      ['createProject P', s => { pid = s.createProject('P', '').id; }],
      ['createTask A', s => { aid = s.createTask(pid, 'A').id; }],
      ['createTask B', s => { bid = s.createTask(pid, 'B').id; }],
      ['addFileSubtask A->B', s => s.addFileSubtask(aid, bid)],
      ['deleteTask B', s => s.deleteTask(bid)],
    ])));
  }

  {
    let pid = '', aid = '', bid = '';
    results.push(execute('delete-parent', 10, fromSteps([
      ['createProject P', s => { pid = s.createProject('P', '').id; }],
      ['createTask A', s => { aid = s.createTask(pid, 'A').id; }],
      ['createTask B', s => { bid = s.createTask(pid, 'B').id; }],
      ['addFileSubtask A->B', s => s.addFileSubtask(aid, bid)],
      ['deleteTask A', s => s.deleteTask(aid)],
    ])));
  }

  {
    let pid = '', aid = '', bid = '', cid = '';
    results.push(execute('reparent-child', 10, fromSteps([
      ['createProject P', s => { pid = s.createProject('P', '').id; }],
      ['createTask A', s => { aid = s.createTask(pid, 'A').id; }],
      ['createTask B', s => { bid = s.createTask(pid, 'B').id; }],
      ['createTask C', s => { cid = s.createTask(pid, 'C').id; }],
      ['addFileSubtask A->B', s => s.addFileSubtask(aid, bid)],
      ['addFileSubtask C->B', s => s.addFileSubtask(cid, bid)],
    ])));
  }

  {
    let p1 = '', p2 = '', aid = '', bid = '';
    results.push(execute('delete-project-of-parent', 10, fromSteps([
      ['createProject P1', s => { p1 = s.createProject('P1', '').id; }],
      ['createProject P2', s => { p2 = s.createProject('P2', '').id; }],
      ['createTask A in P1', s => { aid = s.createTask(p1, 'A').id; }],
      ['createTask B in P2', s => { bid = s.createTask(p2, 'B').id; }],
      ['addFileSubtask A->B', s => s.addFileSubtask(aid, bid)],
      ['deleteProject P1', s => s.deleteProject(p1)],
    ])));
  }

  {
    let pid = '', aid = '';
    results.push(execute('cycle-status', 10, fromSteps([
      ['createProject P', s => { pid = s.createProject('P', '').id; }],
      ['createTask A', s => { aid = s.createTask(pid, 'A').id; }],
      ['cycleTaskStatus A (todo->in-progress)', s => { s.cycleTaskStatus(aid); }],
      ['cycleTaskStatus A (in-progress->done)', s => { s.cycleTaskStatus(aid); }],
      ['cycleTaskStatus A (done->todo)', s => { s.cycleTaskStatus(aid); }],
    ])));
  }

  {
    let p1 = '', p2 = '', keep = '';
    results.push(execute('delete-project-cascade', 10, fromSteps([
      ['createProject P1', s => { p1 = s.createProject('P1', '').id; }],
      ['createProject P2', s => { p2 = s.createProject('P2', '').id; }],
      ['createTask gone in P1', s => { s.createTask(p1, 'gone'); }],
      ['createTask keep in P2', s => { keep = s.createTask(p2, 'keep').id; }],
      ['deleteProject P1', s => s.deleteProject(p1)],
      ['cycleTaskStatus keep', s => { s.cycleTaskStatus(keep); }],
    ])));
  }

  return results;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function argValue(args: readonly string[], flag: string, fallback: number): number {
  const i = args.indexOf(flag);
  const raw = i >= 0 ? args[i + 1] : undefined;
  const n = raw === undefined ? NaN : Number(raw);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}

function pick<T>(rng: () => number, xs: readonly T[]): T {
  return xs[Math.floor(rng() * xs.length)] as T;
}

function randomRun(seed: number, maxOps: number): RunResult {
  const rng = mulberry32(seed);
  return execute(`random seed=${seed}`, maxOps, s => {
    const data = s.getData();
    const projectIds = Object.keys(data.projects);
    const taskIds = Object.keys(data.tasks);
    const r = rng();

    if (projectIds.length === 0 || r < 0.12) {
      const title = `P-${seed}`;
      return { label: `createProject ${title}`, run: st => { st.createProject(title, ''); } };
    }
    if (taskIds.length === 0 || r < 0.35) {
      const pid = pick(rng, projectIds);
      return { label: `createTask ${pid} T`, run: st => { st.createTask(pid, 'T'); } };
    }
    if (r < 0.5) {
      const tid = pick(rng, taskIds);
      const before = data.tasks[tid]?.status ?? 'todo';
      const expected = NEXT_STATUS[before];
      return {
        label: `cycleTaskStatus ${tid} ${before}->${expected}`,
        run: st => { st.cycleTaskStatus(tid); },
        post: st => {
          const got = st.getTask(tid)?.status;
          return got === expected ? undefined : { invariant: 'cycle-transition', detail: `task ${tid} expected ${expected} got ${String(got)}` };
        },
      };
    }
    if (r < 0.6) {
      const tid = pick(rng, taskIds);
      const status = pick(rng, STATUSES);
      return {
        label: `updateTaskStatus ${tid} ${status}`,
        run: st => { st.updateTaskStatus(tid, status); },
        post: st => {
          const got = st.getTask(tid)?.status;
          return got === status ? undefined : { invariant: 'set-status-transition', detail: `task ${tid} expected ${status} got ${String(got)}` };
        },
      };
    }
    if (r < 0.75 && taskIds.length >= 2) {
      const parent = pick(rng, taskIds);
      const others = taskIds.filter(id => id !== parent);
      const child = pick(rng, others);
      return { label: `addFileSubtask ${parent}->${child}`, run: st => { st.addFileSubtask(parent, child); } };
    }
    if (r < 0.85) {
      const tid = pick(rng, taskIds);
      return { label: `deleteTask ${tid}`, run: st => { st.deleteTask(tid); } };
    }
    if (r < 0.9) {
      const pid = pick(rng, projectIds);
      return { label: `deleteProject ${pid}`, run: st => { st.deleteProject(pid); } };
    }
    const withInline = taskIds.filter(id => (data.tasks[id]?.inlineSubtasks.length ?? 0) > 0);
    if (r < 0.95 || withInline.length === 0) {
      const tid = pick(rng, taskIds);
      return { label: `addInlineSubtask ${tid}`, run: st => { st.addInlineSubtask(tid, 'sub'); } };
    }
    const tid = pick(rng, withInline);
    return { label: `toggleInlineSubtask ${tid} 0`, run: st => { st.toggleInlineSubtask(tid, 0); } };
  });
}

function printResult(result: RunResult): void {
  if (result.violation) {
    console.log(`FAIL ${result.label} [${result.violation.invariant}] ${result.violation.detail}`);
    console.log(`  history: ${result.history.join(' -> ')}`);
  } else {
    console.log(`PASS ${result.label} (${result.history.length} steps)`);
  }
}

const args = process.argv.slice(2);
if (args.includes('--scenarios')) {
  const results = scenarioResults();
  for (const result of results) printResult(result);
  const failed = results.filter(r => r.violation).length;
  console.log(`scenarios: ${results.length - failed}/${results.length} passed`);
  process.exitCode = failed > 0 ? 1 : 0;
} else {
  const baseSeed = argValue(args, '--seed', 1);
  const runs = Math.max(1, argValue(args, '--runs', 100));
  const ops = Math.max(1, argValue(args, '--ops', 30));
  let steps = 0;
  for (let i = 0; i < runs; i++) {
    const result = randomRun(baseSeed + i, ops);
    steps += result.history.length;
    if (result.violation) {
      printResult(result);
      console.log(`stopped at run ${i + 1}/${runs}; reproduce: npx tsx .agents/skills/task-link-integrity/scripts/check-invariants.ts --seed ${baseSeed + i} --runs 1 --ops ${ops}`);
      process.exitCode = 1;
      break;
    }
  }
  if (process.exitCode !== 1) {
    console.log(`PASS random runs=${runs} opsPerRun<${ops} steps=${steps} seeds=${baseSeed}..${baseSeed + runs - 1}`);
  }
}
