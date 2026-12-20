import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from 'ink-testing-library';
import { Dashboard } from '../../src/tui/views/Dashboard.tsx';
import { Explorer } from '../../src/tui/views/Explorer.tsx';
import { press, settle, setupTestEnv, teardownTestEnv, waitForFrame, type TestEnv } from './testUtils.ts';

describe('Dashboard', () => {
  let env: TestEnv;

  beforeEach(() => {
    env = setupTestEnv();
  });

  afterEach(() => {
    cleanup();
    teardownTestEnv(env);
    vi.restoreAllMocks();
  });

  it('renders empty sections when the store has no projects or tasks', async () => {
    const ui = render(<Dashboard store={env.store} />);

    const frame = await waitForFrame(ui, f => f.includes('No projects'));
    expect(frame).toContain('Projects');
    expect(frame).toContain('Select a project');
    expect(frame).toContain('Today (0)');
    expect(frame).toContain('This Week (0)');
    expect(frame).toContain('Last Week (0)');
    expect(frame).toContain('Upcoming / In Progress (by DueDate) (0)');
    expect(frame).toContain('No tasks');
  });

  it('renders the selected project info, milestones, risks and task panels', async () => {
    const project = env.project('Roadmap', {
      localDir: 'C:/repo/roadmap',
      milestones: [{ date: '2026-11-03', title: 'Alpha release', status: 'done' }],
      risks: [{ severity: 'medium', description: 'Scope creep', status: 'progress' }],
    });
    env.task(project.id, 'Blocked work', {
      status: 'in-progress',
      dueDate: '2026-10-01',
    });
    env.task(project.id, 'Finished work', {
      status: 'done',
      completedAt: new Date().toISOString(),
    });

    const ui = render(<Dashboard store={env.store} />);
    const frame = await waitForFrame(ui, f => f.includes('Blocked work'));

    expect(frame).toContain('Roadmap');
    expect(frame).toContain('C:/repo/roadmap');
    expect(frame).toContain('tasks: 1/2');
    expect(frame).toContain('Milestones (1)');
    expect(frame).toContain('● 2026-11-03: Alpha release');
    expect(frame).toContain('Risks (1)');
    expect(frame).toContain('◐ Medium: Scope creep');
    expect(frame).toContain('Today (2)');
    expect(frame).toContain('● Finished work');
    expect(frame).toContain('10-01');
    expect(frame).toContain('Upcoming / In Progress (by DueDate) (1)');
  });

  it('moves project focus with l/h and arrow keys and reports Enter selection', async () => {
    const first = env.project('First Project');
    const second = env.project('Second Project');
    const onSelectProject = vi.fn();

    const ui = render(
      <Dashboard store={env.store} onSelectProject={onSelectProject} />,
    );
    await waitForFrame(ui, f => f.includes('First Project'));

    press(ui, 'l');
    await settle();
    press(ui, 'enter');
    await vi.waitFor(() => {
      expect(onSelectProject).toHaveBeenCalledTimes(1);
    });
    expect(onSelectProject).toHaveBeenNthCalledWith(1, second.id);

    press(ui, 'left');
    await settle();
    press(ui, 'enter');
    await vi.waitFor(() => {
      expect(onSelectProject).toHaveBeenCalledTimes(2);
    });
    expect(onSelectProject).toHaveBeenNthCalledWith(2, first.id);
  });

  it('Space cycles only the selected task on the visible list and the output follows', async () => {
    const project = env.project('Work');
    const first = env.task(project.id, 'First job', { status: 'todo' });
    const second = env.task(project.id, 'Running job', { status: 'in-progress' });

    const ui = render(<Dashboard store={env.store} />);
    await waitForFrame(ui, f => f.includes('Running job'));

    // Status-first ordering (1.4): the in-progress task is selected first.
    press(ui, 'space');
    await vi.waitFor(() => {
      expect(env.store.getTask(second.id)?.status).toBe('done');
    });
    expect(env.store.getTask(first.id)?.status).toBe('todo');
    const updated = await waitForFrame(ui, f => f.includes('Upcoming / In Progress (by DueDate) (1)'));
    expect(updated).toContain('First job');
    expect(updated).not.toContain('Running job [');

    press(ui, 'space');
    await vi.waitFor(() => {
      expect(env.store.getTask(first.id)?.status).toBe('in-progress');
    });
    await waitForFrame(ui, f => f.includes('◐ First job'));
  });

  it('j/k move the task selection and Enter reports that task project and id', async () => {
    const first = env.project('First Project');
    env.task(first.id, 'First task');
    const second = env.project('Second Project');
    const secondTask = env.task(second.id, 'Second task');
    const onSelectProject = vi.fn();

    const ui = render(
      <Dashboard store={env.store} onSelectProject={onSelectProject} />,
    );
    await waitForFrame(ui, f => f.includes('First task'));

    press(ui, 'j');
    await settle();
    press(ui, 'enter');
    await vi.waitFor(() => {
      expect(onSelectProject).toHaveBeenCalledTimes(1);
    });
    expect(onSelectProject).toHaveBeenNthCalledWith(1, second.id, secondTask.id);

    press(ui, 'k');
    await settle();
    press(ui, 'enter');
    await vi.waitFor(() => {
      expect(onSelectProject).toHaveBeenCalledTimes(2);
    });
    expect(onSelectProject).toHaveBeenNthCalledWith(2, first.id, env.store.getTasks(first.id)[0]?.id);
  });

  it('N prompts for a project name, Enter creates it and Esc cancels', async () => {
    const ui = render(<Dashboard store={env.store} />);
    await waitForFrame(ui, f => f.includes('No projects'));

    press(ui, 'N');
    const prompt = await waitForFrame(ui, f => f.includes('new project'));
    expect(prompt).toContain('N');

    press(ui, 'escape');
    await settle();
    expect(env.store.getProjects()).toHaveLength(0);

    press(ui, 'N');
    await waitForFrame(ui, f => f.includes('new project'));
    for (const ch of 'Gamma') ui.stdin.write(ch);
    await settle();
    press(ui, 'enter');
    await vi.waitFor(() => {
      expect(env.store.getProjects().some(p => p.title === 'Gamma')).toBe(true);
    });
  });

  it('r triggers a refresh from disk', async () => {
    const refresh = vi.spyOn(env.store, 'refreshFromDisk');
    const ui = render(<Dashboard store={env.store} />);
    await waitForFrame(ui, f => f.includes('Projects'));

    press(ui, 'r');
    await vi.waitFor(() => {
      expect(refresh).toHaveBeenCalled();
    });
  });
});

describe('Dashboard task ordering (requirements 1.4)', () => {
  let env: TestEnv;
  beforeEach(() => { env = setupTestEnv(); });
  afterEach(() => { cleanup(); teardownTestEnv(env); vi.restoreAllMocks(); });

  it('sorts by status, then priority, then due date', async () => {
    const project = env.project('Order');
    env.task(project.id, 'TodoNone');
    env.task(project.id, 'TodoLow', { priority: 'low' });
    env.task(project.id, 'TodoHighLate', { priority: 'high', dueDate: '2026-12-31' });
    env.task(project.id, 'TodoHighEarly', { priority: 'high', dueDate: '2026-01-01' });
    env.task(project.id, 'DoingLow', { status: 'in-progress', priority: 'low' });
    env.task(project.id, 'TodoMedium', { priority: 'medium' });

    const ui = render(<Dashboard store={env.store} />);
    const frame = await waitForFrame(ui, f => f.includes('TodoNone'));
    const list = frame.slice(frame.indexOf('Upcoming'));
    const order = ['DoingLow', 'TodoHighEarly', 'TodoHighLate', 'TodoMedium', 'TodoLow', 'TodoNone'];
    const positions = order.map(t => list.indexOf(t));
    expect(positions.every(p => p >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    expect(list).toContain('[high]');
  });
});

describe('Dashboard archived projects (requirements 1.4)', () => {
  let env: TestEnv;
  beforeEach(() => { env = setupTestEnv(); });
  afterEach(() => { cleanup(); teardownTestEnv(env); vi.restoreAllMocks(); });

  it('hides archived projects and their tasks, keeps active and done', async () => {
    const active = env.project('ActiveProj');
    env.task(active.id, 'ActiveTask');
    const archived = env.project('ArchivedProj', { status: 'archived' });
    env.task(archived.id, 'ArchivedTask', { status: 'in-progress' });
    const done = env.project('DoneProj', { status: 'done' });
    env.task(done.id, 'DoneProjTask');

    const ui = render(<Dashboard store={env.store} />);
    const frame = await waitForFrame(ui, f => f.includes('ActiveTask'));
    expect(frame).toContain('ActiveProj');
    expect(frame).toContain('DoneProj');
    expect(frame).not.toContain('ArchivedProj');
    expect(frame).not.toContain('ArchivedTask');
  });
});

describe('Explorer archived projects (requirements 1.4)', () => {
  let env: TestEnv;
  beforeEach(() => { env = setupTestEnv(); });
  afterEach(() => { cleanup(); teardownTestEnv(env); vi.restoreAllMocks(); });

  it('still shows archived projects', async () => {
    env.project('ArchivedProj', { status: 'archived' });
    const ui = render(<Explorer store={env.store} />);
    const frame = await waitForFrame(ui, f => f.includes('ArchivedProj'));
    expect(frame).toContain('ArchivedProj');
  });
});

describe('Dashboard done display policy (requirements 1.4)', () => {
  let env: TestEnv;
  beforeEach(() => { env = setupTestEnv(); });
  afterEach(() => { cleanup(); teardownTestEnv(env); vi.restoreAllMocks(); });

  it('shows recent done, hides old done on Dashboard, Explorer keeps both', async () => {
    const project = env.project('DonePolicy');
    const recent = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
    const old = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    env.task(project.id, 'RecentDone', { status: 'done', completedAt: recent });
    env.task(project.id, 'OldDone', { status: 'done', completedAt: old });
    env.task(project.id, 'StillTodo');

    const ui = render(<Dashboard store={env.store} />);
    const frame = await waitForFrame(ui, f => f.includes('StillTodo'));
    // Recent done may land in This Week or Last Week depending on weekday;
    // either way it is on the Dashboard, old done is nowhere.
    expect(frame).toContain('RecentDone');
    expect(frame).not.toContain('OldDone');
    expect(frame).toContain('tasks: 2/3');
    cleanup();

    const explorer = render(<Explorer store={env.store} />);
    const exFrame = await waitForFrame(explorer, f => f.includes('OldDone'));
    expect(exFrame).toContain('RecentDone');
  });
});
