import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from 'ink-testing-library';
import { Explorer } from '../../src/tui/views/Explorer.tsx';
import { press, settle, setupTestEnv, teardownTestEnv, waitForFrame, type TestEnv } from './testUtils.ts';

describe('Explorer', () => {
  let env: TestEnv;
  let projectId: string;
  let taskId: string;

  beforeEach(() => {
    env = setupTestEnv();
    const project = env.project('Team');
    const task = env.task(project.id, 'Write tests', {
      status: 'in-progress',
      tags: ['task', 'urgent'],
      description: 'Covers the parser',
      inlineSubtasks: [{ text: 'first case', done: true }],
    });
    env.task(project.id, 'Review PR');
    projectId = project.id;
    taskId = task.id;
  });

  afterEach(() => {
    cleanup();
    teardownTestEnv(env);
    vi.restoreAllMocks();
  });

  it('shows an empty tree and a detail placeholder when the store is empty', async () => {
    for (const project of env.store.getProjects()) {
      env.store.deleteProject(project.id);
    }
    const ui = render(<Explorer store={env.store} />);

    const frame = await waitForFrame(ui, f => f.includes('Project Tree'));
    expect(frame).toContain('No projects');
    expect(frame).toContain('Select a project or task to view details');
  });

  it('renders collapsed projects and folds/unfolds them with l and h', async () => {
    const ui = render(<Explorer store={env.store} />);

    const collapsed = await waitForFrame(ui, f => f.includes('Project Tree'));
    expect(collapsed).toContain('▶ Team');
    expect(collapsed).not.toContain('Write tests');

    press(ui, 'right');
    const expanded = await waitForFrame(ui, f => f.includes('Write tests'));
    expect(expanded).toContain('▼ Team');
    expect(expanded).toContain('◐ Write tests [urgent]');
    expect(expanded).toContain('○ Review PR []');

    press(ui, 'left');
    const folded = await waitForFrame(ui, f => !f.includes('Write tests'));
    expect(folded).toContain('▶ Team');
  });

  it('j moves focus to a task and Enter renders its detail panel', async () => {
    const ui = render(<Explorer store={env.store} />);
    await waitForFrame(ui, f => f.includes('Project Tree'));

    press(ui, 'right');
    await waitForFrame(ui, f => f.includes('Write tests'));
    await settle();
    press(ui, 'j');
    await settle();
    press(ui, 'enter');

    const detail = await waitForFrame(ui, f => f.includes('Covers the parser'));
    expect(detail).toContain('Write tests');
    expect(detail).toContain('in-progress');
    expect(detail).toContain('[urgent]');
    expect(detail).toContain('created:');
    expect(detail).toContain('● first case');
  });

  it('Space on the focused task cycles its status in the store and in the output', async () => {
    const ui = render(<Explorer store={env.store} />);
    await waitForFrame(ui, f => f.includes('Project Tree'));
    press(ui, 'right');
    await waitForFrame(ui, f => f.includes('Write tests'));
    await settle();
    press(ui, 'j');
    await settle();

    press(ui, 'space');
    await vi.waitFor(() => {
      expect(env.store.getTask(taskId)?.status).toBe('done');
    });
    const updated = await waitForFrame(ui, f => f.includes('● Write tests'));
    expect(updated).toContain('done');
  });

  it('n creates a new task under the focused item and renders it after a refresh of focus', async () => {
    const ui = render(<Explorer store={env.store} />);
    await waitForFrame(ui, f => f.includes('Project Tree'));
    press(ui, 'right');
    await waitForFrame(ui, f => f.includes('Write tests'));
    await settle();
    press(ui, 'j');
    await settle();

    press(ui, 'n');
    await vi.waitFor(() => {
      expect(env.store.getTasks(projectId)).toHaveLength(3);
    });
    expect(env.store.getTasks(projectId).some(task => task.title === 'New task')).toBe(true);

    press(ui, 'j');
    const withNewTask = await waitForFrame(ui, f => f.includes('New task'));
    expect(withNewTask).toContain('○ New task');
  });

  it('target prop expands the project, selects the task and reports it as handled', async () => {
    const onTargetHandled = vi.fn();
    const ui = render(
      <Explorer
        store={env.store}
        target={{ projectId, taskId }}
        onTargetHandled={onTargetHandled}
      />,
    );

    const frame = await waitForFrame(ui, f => f.includes('Covers the parser'));
    expect(frame).toContain('▼ Team');
    expect(frame).toContain('Write tests');
    expect(frame).toContain('in-progress');
    await vi.waitFor(() => {
      expect(onTargetHandled).toHaveBeenCalledTimes(1);
    });
  });

  it('e edits the focused task title inline and persists it', async () => {
    const ui = render(<Explorer store={env.store} />);
    await waitForFrame(ui, f => f.includes('Project Tree'));
    press(ui, 'right');
    await waitForFrame(ui, f => f.includes('Write tests'));
    await settle();
    press(ui, 'j');
    await settle();

    press(ui, 'e');
    const editing = await waitForFrame(ui, f => f.includes('edit title:'));
    expect(editing).toContain('Write tests');

    ui.stdin.write('!');
    await settle();
    press(ui, 'enter');

    await vi.waitFor(() => {
      expect(env.store.getTask(taskId)?.title).toBe('Write tests!');
    });
  });

  it('d asks for confirmation before deleting the focused task', async () => {
    const ui = render(<Explorer store={env.store} />);
    await waitForFrame(ui, f => f.includes('Project Tree'));
    press(ui, 'right');
    await waitForFrame(ui, f => f.includes('Write tests'));
    await settle();
    press(ui, 'j');
    await settle();

    press(ui, 'd');
    const asking = await waitForFrame(ui, f => f.includes('Delete task'));
    expect(asking).toContain('y/n');
    // not deleted until confirmed
    expect(env.store.getTask(taskId)).toBeTruthy();

    ui.stdin.write('n');
    await settle();
    expect(env.store.getTask(taskId)).toBeTruthy();

    press(ui, 'd');
    await waitForFrame(ui, f => f.includes('y/n'));
    ui.stdin.write('y');
    await vi.waitFor(() => {
      expect(env.store.getTask(taskId)).toBeFalsy();
    });
  });
});
