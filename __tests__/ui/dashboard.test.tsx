import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from 'ink-testing-library';
import { Dashboard } from '../../src/tui/views/Dashboard.tsx';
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

  it('Space cycles the status of the first in-progress task and the output follows', async () => {
    const project = env.project('Work');
    const task = env.task(project.id, 'Running job', { status: 'in-progress' });

    const ui = render(<Dashboard store={env.store} />);
    await waitForFrame(ui, f => f.includes('◐ Running job'));

    press(ui, 'space');
    await vi.waitFor(() => {
      expect(env.store.getTask(task.id)?.status).toBe('done');
    });
    const updated = await waitForFrame(ui, f => f.includes('● Running job'));
    expect(updated).toContain('Upcoming / In Progress (by DueDate) (0)');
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
