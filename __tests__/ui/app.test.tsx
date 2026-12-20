import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from 'ink-testing-library';
import { getStore, resetStore } from '../../src/core/store.ts';
import { App } from '../../src/tui/App.tsx';
import {
  press,
  settle,
  setupTestEnv,
  teardownTestEnv,
  typeText,
  waitForFrame,
  type TestEnv,
} from './testUtils.ts';

describe('App integration', () => {
  let env: TestEnv;

  beforeEach(() => {
    env = setupTestEnv();
    const project = env.project('Alpha Project', {
      description: 'Alpha description',
      milestones: [{ date: '2026-12-24', title: 'Ship it', status: 'active' }],
      risks: [{ severity: 'high', description: 'Deadline risk', status: 'open' }],
      localDir: 'C:/work/alpha',
    });
    env.task(project.id, 'Alpha Task', {
      description: 'Task body',
      tags: ['task', 'urgent'],
      status: 'in-progress',
      dueDate: '2026-12-05',
    });
    env.task(project.id, 'Beta Task', { status: 'todo' });
  });

  afterEach(() => {
    cleanup();
    teardownTestEnv(env);
    vi.restoreAllMocks();
  });

  it('renders the dashboard with header, project details, task panels and status hints', async () => {
    const ui = render(<App />);

    const frame = await waitForFrame(ui, f => f.includes('Alpha Task [12-05]'));

    expect(frame).toContain('DTASK');
    expect(frame).toContain('Dashboard');
    expect(frame).toContain('search: /');
    expect(frame).toContain('Projects');
    expect(frame).toContain('Alpha Project');
    expect(frame).toContain('C:/work/alpha');
    expect(frame).toContain('tasks: 0/2');
    expect(frame).toContain('Milestones (1)');
    expect(frame).toContain('Ship it');
    expect(frame).toContain('Risks (1)');
    expect(frame).toContain('High: Deadline risk');
    expect(frame).toContain('Today (1)');
    expect(frame).toContain('This Week (1)');
    expect(frame).toContain('Last Week (0)');
    expect(frame).toContain('Upcoming / In Progress (by DueDate) (2)');
    expect(frame).toContain('Tab:Switch');
    expect(frame).toContain('Enter:Open');
    expect(frame).toContain('r:Refresh');
  });

  it('Tab switches Dashboard and Explorer, updating header and status bar', async () => {
    const ui = render(<App />);
    await waitForFrame(ui, f => f.includes('Upcoming / In Progress'));

    press(ui, 'tab');
    const explorer = await waitForFrame(ui, f => f.includes('Project Tree'));
    expect(explorer).toContain('Explorer');
    expect(explorer).toContain('▶ Alpha Project');
    expect(explorer).toContain('←/h→/l:Fold');
    expect(explorer).toContain('e:Edit');
    expect(explorer).not.toContain('r:Refresh');

    press(ui, 'tab');
    const dashboard = await waitForFrame(ui, f => f.includes('Upcoming / In Progress'));
    expect(dashboard).toContain('Dashboard');
    expect(dashboard).toContain('Projects');
    expect(dashboard).toContain('r:Refresh');
    expect(dashboard).not.toContain('Project Tree');
  });

  it('? opens the help modal and Escape closes it back to the dashboard', async () => {
    const ui = render(<App />);
    await waitForFrame(ui, f => f.includes('Alpha Task'));

    typeText(ui, '?');
    const help = await waitForFrame(ui, f => f.includes('Keyboard Shortcuts'));
    expect(help).toContain('Global');
    expect(help).toContain('Dashboard');
    expect(help).toContain('Explorer');
    expect(help).toContain('Ctrl+E');
    expect(help).toContain('New task');
    expect(help).toContain('Delete');
    expect(help).not.toContain('Project Tree');

    press(ui, 'escape');
    const closed = await waitForFrame(ui, f => !f.includes('Keyboard Shortcuts'));
    expect(closed).toContain('Alpha Task');
    expect(closed).toContain('Tab:Switch');

    typeText(ui, '?');
    await waitForFrame(ui, f => f.includes('Keyboard Shortcuts'));
    typeText(ui, '?');
    const toggled = await waitForFrame(ui, f => !f.includes('Keyboard Shortcuts'));
    expect(toggled).toContain('Alpha Task');
    expect(toggled).not.toContain('\\u2194');
    expect(toggled).not.toContain('\\u2191');
  });

  it('help renders real arrow glyphs and lists the creation keys', async () => {
    const ui = render(<App />);
    await waitForFrame(ui, f => f.includes('Alpha Task'));

    typeText(ui, '?');
    const help = await waitForFrame(ui, f => f.includes('Keyboard Shortcuts'));
    expect(help).toContain('↔');
    expect(help).toContain('↑↓');
    expect(help).toContain('←');
    expect(help).toContain('→');
    expect(help).not.toContain('\\u2194');
    expect(help).not.toContain('\\u2191');
    expect(help).toContain('New project');
  });

  it('typing q/r while editing a title goes to the editor instead of global shortcuts', async () => {
    const alphaTask = env.store.getTasks()[0];
    const ui = render(<App />);
    await waitForFrame(ui, f => f.includes('Alpha Task'));

    press(ui, 'tab');
    await waitForFrame(ui, f => f.includes('Project Tree'));
    press(ui, 'right');
    await waitForFrame(ui, f => f.includes('Alpha Task'));
    press(ui, 'down');
    await settle();
    press(ui, 'e');
    await waitForFrame(ui, f => f.includes('edit title:'));

    ui.stdin.write('q');
    await settle();
    ui.stdin.write('r');
    await settle();
    const stillEditing = await waitForFrame(ui, f => f.includes('edit title:'));
    expect(stillEditing).toContain('Explorer');
    expect(env.store.getTask(alphaTask!.id)?.title).toBe('Alpha Task');

    press(ui, 'enter');
    await vi.waitFor(() => {
      expect(env.store.getTask(alphaTask!.id)?.title).toBe('Alpha Taskqr');
    });
  });

  it('shows load errors from malformed files in the status bar instead of hiding them', async () => {
    writeFileSync(join(env.dir, 'proj-broken.md'), 'tags: [project]\nno frontmatter here\n', 'utf8');
    resetStore();
    env.store = getStore();

    const ui = render(<App />);
    const frame = await waitForFrame(ui, f => f.includes('ERROR'));
    expect(frame).toContain('proj-broken');
    expect(frame).toContain('no frontmatter found');
  });

  it('/ activates search, typed characters filter matches, and Escape clears the query', async () => {
    const project = env.project('Zebra Project', { description: 'zebra notes' });
    env.task(project.id, 'Zebra Report', { tags: ['task', 'zebra'] });
    const ui = render(<App />);
    await waitForFrame(ui, f => f.includes('Alpha Task'));

    typeText(ui, '/');
    const active = await waitForFrame(ui, f => f.includes('search>'));
    expect(active).toContain('search active');
    expect(active).toContain('Esc:clear');
    expect(active).not.toContain('Tab:Switch');

    typeText(ui, 'Zebra');
    const results = await waitForFrame(ui, f => f.includes('search> Zebra_'));
    expect(results).toContain('Tasks (1)');
    expect(results).toContain('Projects (1)');
    expect(results).toContain('Zebra Project/Zebra Report');
    expect(results).toContain('[zebra]');
    expect(results).toContain('2 matches');

    press(ui, 'escape');
    const cleared = await waitForFrame(ui, f => f.includes('DTASK'));
    expect(cleared).not.toContain('search active');
    expect(cleared).toContain('Alpha Project');
    expect(cleared).toContain('r:Refresh');
  });

  it('backspace edits the search query and restores the matching results', async () => {
    const project = env.project('Quartz Project');
    env.task(project.id, 'Quartz Task');
    const ui = render(<App />);
    await waitForFrame(ui, f => f.includes('Alpha Task'));

    typeText(ui, '/');
    await waitForFrame(ui, f => f.includes('search>'));
    typeText(ui, 'Quartz');
    await waitForFrame(ui, f => f.includes('search> Quartz_'));

    press(ui, 'backspace');
    const shortened = await waitForFrame(ui, f => f.includes('search> Quart_'));
    expect(shortened).toContain('Quartz Project/Quartz Task');
    expect(shortened).not.toContain('search> Quartz_');

    typeText(ui, 'z');
    const restored = await waitForFrame(ui, f => f.includes('search> Quartz_'));
    expect(restored).toContain('Quartz Project/Quartz Task');
    expect(restored).toContain('2 matches');
  });

  it('Enter on a search result opens Explorer with the selected task in the detail panel', async () => {
    const project = env.project('Orbit Project');
    env.task(project.id, 'Unique Quest', {
      status: 'in-progress',
      description: 'Quest details',
      tags: ['task', 'quest'],
    });
    const ui = render(<App />);
    await waitForFrame(ui, f => f.includes('Alpha Task'));

    typeText(ui, '/');
    await waitForFrame(ui, f => f.includes('search>'));
    typeText(ui, 'Unique Quest');
    await waitForFrame(ui, f => f.includes('search> Unique Quest_'));

    press(ui, 'enter');
    const explorer = await waitForFrame(ui, f => f.includes('Project Tree'));
    expect(explorer).toContain('Explorer');
    expect(explorer).toContain('▼ Orbit Project');
    expect(explorer).toContain('Unique Quest');
    expect(explorer).toContain('Quest details');
    expect(explorer).toContain('[quest]');
    expect(explorer).toContain('in-progress');
    expect(explorer).not.toContain('search active');
  });

  it('r asks the store to reload data from disk', async () => {
    const refresh = vi.spyOn(env.store, 'refreshFromDisk');
    const ui = render(<App />);
    await waitForFrame(ui, f => f.includes('Alpha Task'));

    press(ui, 'r');
    await vi.waitFor(() => {
      expect(refresh).toHaveBeenCalled();
    });
  });

  it('renders empty states when the store has no projects or tasks', async () => {
    for (const project of env.store.getProjects()) {
      env.store.deleteProject(project.id);
    }
    const ui = render(<App />);

    const dashboard = await waitForFrame(ui, f => f.includes('No projects'));
    expect(dashboard).toContain('Today (0)');
    expect(dashboard).toContain('This Week (0)');
    expect(dashboard).toContain('Last Week (0)');
    expect(dashboard).toContain('Upcoming / In Progress (by DueDate) (0)');
    expect(dashboard).toContain('Select a project');

    press(ui, 'tab');
    const explorer = await waitForFrame(ui, f => f.includes('Project Tree'));
    expect(explorer).toContain('No projects');
    expect(explorer).toContain('Select a project or task to view details');

    typeText(ui, '/');
    const search = await waitForFrame(ui, f => f.includes('No matches'));
    expect(search).toContain('search active');
  });
});

describe('App concurrent edit protection (requirements 1.4)', () => {
  let env: TestEnv;
  beforeEach(() => { env = setupTestEnv(); });
  afterEach(() => { cleanup(); teardownTestEnv(env); vi.restoreAllMocks(); });

  it('shows a status bar error and keeps the external edit when saving', async () => {
    const project = env.project('Guarded');
    const task = env.task(project.id, 'GuardedTask', { status: 'in-progress' });
    const ui = render(<App />);
    await waitForFrame(ui, f => f.includes('GuardedTask'));

    // Simulate an Obsidian edit between load and save.
    const { readdirSync, readFileSync } = await import('node:fs');
    const { join } = await import('node:path');
    const folder = join(env.dir, readdirSync(env.dir)[0]!);
    const file = readdirSync(folder).find(n => readFileSync(join(folder, n), 'utf-8').includes(`id: ${task.id}`))!;
    const path = join(folder, file);
    const external = readFileSync(path, 'utf-8').replace('GuardedTask', 'EditedOutside');
    writeFileSync(path, external, 'utf-8');

    press(ui, 'space');
    const frame = await waitForFrame(ui, f => f.includes('Concurrent edit'));
    expect(frame).toContain('ERROR:');
    expect(readFileSync(path, 'utf-8')).toBe(external);
  });
});
