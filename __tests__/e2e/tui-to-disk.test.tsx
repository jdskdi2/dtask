import { describe, expect, it } from 'vitest';
import { bootApp, FIXTURES, type Harness } from './helpers.tsx';

/** Keys below are the ones actually handled by App/Explorer/Dashboard in src/tui. */
const TAB = '\t';
const ENTER = '\r';
const UP = 'k';
const DOWN = 'j';
const EXPAND = 'l';
const SPACE = ' ';

describe('TUI → screen → markdown e2e', () => {
  it('starts on dashboard, switches view, opens a task, cycles status twice and auto-saves', async () => {
    const h: Harness = bootApp(FIXTURES);
    try {
      const startup: string = h.frame();
      expect(startup).toContain('DTASK');
      expect(startup).toContain('Dashboard');
      expect(startup).toContain('Alpha Project');
      expect(startup).toContain('Write parser tests');
      expect(startup).toContain('Upcoming / In Progress (by DueDate) (2)');
      expect(startup).toContain('Tab:Switch  ↑↓/jk:Navigate');

      const explorer: string = await h.press(TAB);
      expect(explorer).toContain('Explorer');
      expect(explorer).toContain('Project Tree');
      expect(explorer).toContain('▶ Alpha Project');
      // Tree rows carry tags (e.g. [focus]); the detail pane's task list does not.
      expect(explorer).not.toContain('Write parser tests [focus]');

      const expanded: string = await h.press(EXPAND);
      expect(expanded).toContain('▼ Alpha Project');
      expect(expanded).toContain('○ Write parser tests [focus]');
      expect(expanded).toContain('◐ Review dashboard');

      const selected: string = await h.press(DOWN, ENTER);
      expect(selected).toContain('Write parser tests');
      expect(selected).toContain('○ todo  created: 2026-01-01');
      expect(selected).toContain('Cover frontmatter parsing');

      await h.press(SPACE);
      const inProgressFile: string = h.readFile('task-e2e-a');
      expect(inProgressFile).toMatch(/^status: in-progress$/m);
      expect(inProgressFile).not.toMatch(/^completedAt:/m);
      expect(inProgressFile).toContain('# Write parser tests');
      const inProgressScreen: string = await h.press(UP, DOWN);
      expect(inProgressScreen).toContain('◐ in-progress  created: 2026-01-01');
      expect(inProgressScreen).toContain('◐ Write parser tests [focus]');

      await h.press(SPACE);
      const doneFile: string = h.readFile('task-e2e-a');
      expect(doneFile).toMatch(/^status: done$/m);
      expect(doneFile).toMatch(/^completedAt: \d{4}-\d{2}-\d{2}T.+$/m);
      expect(doneFile).toContain('# Write parser tests');
      const doneScreen: string = await h.press(UP, DOWN);
      expect(doneScreen).toContain('● done  created: 2026-01-01');
      expect(doneScreen).toContain('● Write parser tests [focus]');
      expect(h.readFile('task-e2e-b')).toMatch(/^status: in-progress$/m);
    } finally {
      h.dispose();
    }
  });

  it('searches from the dashboard, jumps to the matched task and saves its status change', async () => {
    const h: Harness = bootApp(FIXTURES);
    try {
      const searchBar: string = await h.press('/');
      expect(searchBar).toContain('search> _');
      expect(searchBar).toContain('search active');
      expect(searchBar).toContain('No matches');

      for (const character of 'Review') {
        await h.press(character);
      }
      const results: string = h.frame();
      expect(results).toContain('search> Review_');
      expect(results).toContain('Tasks (1)');
      expect(results).toContain('Projects (0)');
      expect(results).toContain('Alpha Project/Review dashboard');
      expect(results).toContain('1 matches');

      await h.press(ENTER);
      const located: string = await h.waitForFrame(
        frame => frame.includes('Explorer') && frame.includes('in-progress  created: 2026-01-01'),
      );
      expect(located).toContain('Project Tree');
      expect(located).toContain('▼ Alpha Project');
      expect(located).toContain('Review dashboard');
      expect(located).toContain('Check layout');

      await h.press(SPACE);
      const saved: string = h.readFile('task-e2e-b');
      expect(saved).toMatch(/^status: done$/m);
      expect(saved).toMatch(/^completedAt: \d{4}-\d{2}-\d{2}T.+$/m);
      expect(saved).toContain('# Review dashboard');
      expect(h.readFile('task-e2e-a')).toMatch(/^status: todo$/m);

      const repainted: string = await h.press(UP, DOWN);
      expect(repainted).toContain('● done  created: 2026-01-01');
      expect(repainted).toContain('● Review dashboard');
    } finally {
      h.dispose();
    }
  });

  it('creates a task with n via a title prompt and persists both the task file and the project wikilink', async () => {
    const h: Harness = bootApp(FIXTURES);
    try {
      await h.press(TAB, EXPAND, DOWN);
      expect(h.frame()).toContain('○ Write parser tests [focus]');
      expect(h.listFiles()).toHaveLength(3);

      await h.press('n');
      const prompt: string = await h.waitForFrame(frame => frame.includes('new task'));
      expect(prompt).toContain('Write parser tests');
      expect(h.listFiles()).toHaveLength(3);

      for (const character of 'Planned work') {
        await h.press(character);
      }
      await h.press(ENTER);
      await h.waitForFrame(frame => frame.includes('due (YYYY-MM-DD, Enter=skip):'));
      await h.press(ENTER);

      const createdIds: readonly string[] = h.listFiles().filter(
        id => id.startsWith('task-') && id !== 'task-e2e-a' && id !== 'task-e2e-b',
      );
      expect(createdIds).toHaveLength(1);
      const createdId: string = createdIds[0] ?? '';
      expect(h.fileExists(createdId)).toBe(true);

      const taskFile: string = h.readFile(createdId);
      expect(taskFile).toContain(`id: ${createdId}`);
      expect(taskFile).toContain('# Planned work');
      expect(taskFile).toMatch(/^status: todo$/m);
      expect(taskFile).toMatch(/^project: proj-e2e-one$/m);
      expect(taskFile).toMatch(/^created: \d{4}-\d{2}-\d{2}$/m);
      expect(taskFile).not.toMatch(/^dueDate:/m);

      const projectFile: string = h.readFile('proj-e2e-one');
      expect(projectFile).toContain(`- [[${createdId}]]`);
      expect(projectFile).toContain('- [[task-e2e-a]]');
      expect(projectFile).toContain('- [[task-e2e-b]]');

      const repainted: string = await h.press(UP, DOWN);
      expect(repainted).toContain('○ Planned work');
    } finally {
      h.dispose();
    }
  });
});
