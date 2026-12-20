import { describe, expect, it } from 'vitest';
import { bootApp, FIXTURES, type Harness } from './helpers.tsx';

const TAB = '\t';
const ENTER = '\r';
const DOWN = 'j';
const EXPAND = 'l';
const SPACE = ' ';

function taskFile(id: string, title: string, status: string, project: string, dueDate?: string): string {
  const lines = [
    '---',
    `id: ${id}`,
    'created: 2026-01-01',
    'modified: 2026-01-01',
    `status: ${status}`,
    'tags: [task]',
    `project: ${project}`,
  ];
  if (dueDate) lines.push(`dueDate: ${dueDate}`);
  lines.push('---', '', `# ${title}`, '', '## Description', `${title} details`, '');
  return lines.join('\n');
}

function projectFile(id: string, title: string, description: string, taskIds: string[]): string {
  return [
    '---',
    `id: ${id}`,
    'created: 2026-01-01',
    'modified: 2026-01-01',
    'tags: [project]',
    '---',
    '',
    `# ${title}`,
    '',
    '## Description',
    description,
    '',
    '## Tasks',
    ...taskIds.map(taskId => `- [[${taskId}]]`),
    '',
  ].join('\n');
}

/** Status-first order (1.4): second alpha (in-progress), alpha, beta (todo by due date). */
const TWO_PROJECT_FIXTURES: Readonly<Record<string, string>> = {
  'proj-ops-one.md': projectFile('proj-ops-one', 'Alpha Project', 'First ops project', ['task-ops-a', 'task-ops-b']),
  'proj-ops-two.md': projectFile('proj-ops-two', 'Beta Project', 'Second ops project', ['task-ops-c']),
  'task-ops-a.md': taskFile('task-ops-a', 'Alpha first job', 'todo', 'proj-ops-one', '2026-01-10'),
  'task-ops-b.md': taskFile('task-ops-b', 'Alpha second job', 'in-progress', 'proj-ops-one', '2026-01-20'),
  'task-ops-c.md': taskFile('task-ops-c', 'Beta only job', 'todo', 'proj-ops-two', '2026-01-15'),
};

async function typeText(h: Harness, text: string): Promise<void> {
  for (const character of text) {
    await h.press(character);
  }
}

describe('TUI operation safety e2e', () => {
  it('typing q/r while editing a title goes to the editor and saves to disk', async () => {
    const h: Harness = bootApp(FIXTURES);
    try {
      await h.press(TAB, EXPAND, DOWN);
      await h.press('e');
      await h.waitForFrame(frame => frame.includes('edit title: Write parser tests'));

      await h.press('q');
      await h.press('r');
      const editing: string = await h.waitForFrame(frame => frame.includes('edit title:'));
      expect(editing).toContain('Explorer');
      expect(h.readFile('task-e2e-a')).toContain('# Write parser tests');

      await h.press(ENTER);
      const saved: string = h.readFile('task-e2e-a');
      expect(saved).toContain('# Write parser testsqr');
      expect(h.frame()).toContain('Write parser testsqr');
    } finally {
      h.dispose();
    }
  });

  it('Dashboard Space cycles only the selected task and j moves the selection', async () => {
    const h: Harness = bootApp(TWO_PROJECT_FIXTURES);
    try {
      expect(h.frame()).toContain('Upcoming / In Progress (by DueDate) (3)');

      // In-progress task sorts first, so Space completes it.
      await h.press(SPACE);
      expect(h.readFile('task-ops-b')).toMatch(/^status: done$/m);
      expect(h.readFile('task-ops-a')).toMatch(/^status: todo$/m);
      expect(h.readFile('task-ops-c')).toMatch(/^status: todo$/m);

      await h.press(DOWN);
      await h.press(SPACE);
      expect(h.readFile('task-ops-c')).toMatch(/^status: in-progress$/m);
      expect(h.readFile('task-ops-a')).toMatch(/^status: todo$/m);
      expect(h.readFile('task-ops-b')).toMatch(/^status: done$/m);
    } finally {
      h.dispose();
    }
  });

  it('Enter from Dashboard focuses the chosen project and its selected task in Explorer', async () => {
    const h: Harness = bootApp(TWO_PROJECT_FIXTURES);
    try {
      await h.press(DOWN, DOWN);
      await h.press(ENTER);
      const explorer: string = await h.waitForFrame(frame =>
        frame.includes('▼ Beta Project') && frame.includes('Beta only job details'),
      );
      expect(explorer).toContain('Explorer');
      expect(explorer).toContain('Beta only job');
      expect(explorer).toContain('○ todo  created: 2026-01-01');
    } finally {
      h.dispose();
    }
  });

  it('N on Dashboard and n on a project row prompt for names and persist to disk', async () => {
    const h: Harness = bootApp(FIXTURES);
    try {
      await h.press('N');
      await h.waitForFrame(frame => frame.includes('new project'));
      expect(h.listFiles()).toHaveLength(3);

      await typeText(h, 'Gamma Project');
      await h.press(ENTER);

      const projectIds: readonly string[] = h.listFiles().filter(
        id => id.startsWith('proj-') && id !== 'proj-e2e-one',
      );
      expect(projectIds).toHaveLength(1);
      const projectId: string = projectIds[0] ?? '';
      expect(h.readFile(projectId)).toContain('# Gamma Project');

      await h.press(TAB);
      await h.waitForFrame(frame => frame.includes('Project Tree'));
      await h.press('n');
      await h.waitForFrame(frame => frame.includes('new task'));

      await typeText(h, 'Kickoff task');
      await h.press(ENTER);
      await h.waitForFrame(frame => frame.includes('due (YYYY-MM-DD, Enter=skip):'));
      await h.press(ENTER);

      const taskIds: readonly string[] = h.listFiles().filter(
        id => id.startsWith('task-') && id !== 'task-e2e-a' && id !== 'task-e2e-b',
      );
      expect(taskIds).toHaveLength(1);
      const taskId: string = taskIds[0] ?? '';
      expect(h.readFile(taskId)).toContain('# Kickoff task');
      expect(h.readFile(taskId)).toMatch(/^project: proj-e2e-one$/m);
      expect(h.readFile('proj-e2e-one')).toContain(`- [[${taskId}]]`);
    } finally {
      h.dispose();
    }
  });

  it('search navigation crosses the task/project boundary and Enter opens the project', async () => {
    const h: Harness = bootApp(FIXTURES);
    try {
      await h.press('/');
      await typeText(h, 'e');
      const results: string = await h.waitForFrame(frame => frame.includes('3 matches'));
      expect(results).toContain('Tasks (2)');
      expect(results).toContain('Projects (1)');

      await h.press(DOWN, DOWN);
      await h.press(ENTER);
      const explorer: string = await h.waitForFrame(frame => frame.includes('▼ Alpha Project'));
      expect(explorer).toContain('Explorer');
      expect(explorer).toContain('Write parser tests');
      expect(explorer).not.toContain('Cover frontmatter parsing');

      await h.press(EXPAND);
      const collapsed: string = await h.waitForFrame(frame => frame.includes('▶ Alpha Project'));
      expect(collapsed).toContain('Explorer');
    } finally {
      h.dispose();
    }
  });
});
