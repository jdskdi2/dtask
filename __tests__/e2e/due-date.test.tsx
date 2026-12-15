import { describe, expect, it } from 'vitest';
import { bootApp, FIXTURES, type Harness } from './helpers.tsx';

const TAB = '\t';
const ENTER = '\r';
const DOWN = 'j';
const EXPAND = 'l';
const ESC = '\x1b';

async function typeText(h: Harness, text: string): Promise<void> {
  for (const character of text) {
    await h.press(character);
  }
}

async function openNewTaskDuePrompt(h: Harness, title: string): Promise<void> {
  await h.press(TAB, EXPAND, DOWN);
  await h.press('n');
  await h.waitForFrame(frame => frame.includes('new task'));
  await typeText(h, title);
  await h.press(ENTER);
  await h.waitForFrame(frame => frame.includes('due (YYYY-MM-DD, Enter=skip):'));
}

function createdTaskIds(h: Harness): readonly string[] {
  return h.listFiles().filter(
    id => id.startsWith('task-') && id !== 'task-e2e-a' && id !== 'task-e2e-b',
  );
}

describe('TUI new-task due date prompt', () => {
  it('creates a task with the entered due date', async () => {
    const h: Harness = bootApp(FIXTURES);
    try {
      await openNewTaskDuePrompt(h, 'Dated work');
      expect(h.listFiles()).toHaveLength(3);

      await typeText(h, '2026-09-01');
      await h.press(ENTER);

      const createdIds: readonly string[] = createdTaskIds(h);
      expect(createdIds).toHaveLength(1);
      const taskFile: string = h.readFile(createdIds[0] ?? '');
      expect(taskFile).toContain('# Dated work');
      expect(taskFile).toMatch(/^dueDate: 2026-09-01$/m);
      expect(taskFile).toMatch(/^project: proj-e2e-one$/m);
    } finally {
      h.dispose();
    }
  });

  it('creates a task without a dueDate line when the due prompt is empty', async () => {
    const h: Harness = bootApp(FIXTURES);
    try {
      await openNewTaskDuePrompt(h, 'Undated work');
      await h.press(ENTER);

      const createdIds: readonly string[] = createdTaskIds(h);
      expect(createdIds).toHaveLength(1);
      const taskFile: string = h.readFile(createdIds[0] ?? '');
      expect(taskFile).toContain('# Undated work');
      expect(taskFile).not.toMatch(/^dueDate:/m);
    } finally {
      h.dispose();
    }
  });

  it('Esc at the due step cancels creation without a task file', async () => {
    const h: Harness = bootApp(FIXTURES);
    try {
      await openNewTaskDuePrompt(h, 'Cancelled work');
      await typeText(h, '2026-09-01');
      await h.press(ESC);

      expect(h.listFiles()).toHaveLength(3);
      expect(createdTaskIds(h)).toHaveLength(0);
      const frame: string = await h.waitForFrame(f => !f.includes('due (YYYY-MM-DD, Enter=skip):'));
      expect(frame).toContain('Project Tree');
    } finally {
      h.dispose();
    }
  });

  it('invalid due input re-prompts with an error, creates nothing, and keeps the title', async () => {
    const h: Harness = bootApp(FIXTURES);
    try {
      await openNewTaskDuePrompt(h, 'Retry work');
      await typeText(h, '2026-02-30');
      await h.press(ENTER);

      const retryFrame: string = await h.waitForFrame(frame => frame.includes('Invalid date: 2026-02-30'));
      expect(retryFrame).toContain('due (YYYY-MM-DD, Enter=skip):');
      expect(h.listFiles()).toHaveLength(3);

      await typeText(h, '2026-03-01');
      await h.press(ENTER);

      const createdIds: readonly string[] = createdTaskIds(h);
      expect(createdIds).toHaveLength(1);
      const taskFile: string = h.readFile(createdIds[0] ?? '');
      expect(taskFile).toContain('# Retry work');
      expect(taskFile).toMatch(/^dueDate: 2026-03-01$/m);
    } finally {
      h.dispose();
    }
  });

  it('typing q in the due prompt does not trigger global shortcuts', async () => {
    const h: Harness = bootApp(FIXTURES);
    try {
      await openNewTaskDuePrompt(h, 'Guarded work');
      await h.press('q');

      const frame: string = await h.waitForFrame(
        frame => frame.includes('due (YYYY-MM-DD, Enter=skip): q'),
      );
      expect(frame).toContain('Explorer');
      expect(h.listFiles()).toHaveLength(3);

      await h.press(ESC);
      expect(h.listFiles()).toHaveLength(3);
    } finally {
      h.dispose();
    }
  });
});
