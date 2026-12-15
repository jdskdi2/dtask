import { describe, expect, it } from 'vitest';
import { bootApp, FIXTURES, type Harness } from './helpers.tsx';

const TAB = '\t';
const ENTER = '\r';
const EXPAND = 'l';
const DOWN = 'j';
const ESCAPE = '\x1b';
const BACKSPACE = '\x7f';

async function typeText(h: Harness, text: string): Promise<void> {
  for (const character of text) {
    await h.press(character);
  }
}

async function focusFirstTask(h: Harness): Promise<void> {
  await h.press(TAB, EXPAND, DOWN);
}

async function clearPromptValue(h: Harness, length: number): Promise<void> {
  for (let i = 0; i < length; i += 1) {
    await h.press(BACKSPACE);
  }
}

const MULTILINE_FIXTURES: Readonly<Record<string, string>> = {
  'proj-desc-one.md': [
    '---',
    'id: proj-desc-one',
    'created: 2026-01-01',
    'modified: 2026-01-01',
    'tags: [project]',
    '---',
    '',
    '# Desc Project',
    '',
    '## Description',
    'Project for description tests',
    '',
    '## Tasks',
    '- [[task-desc-multi]]',
    '',
  ].join('\n'),
  'task-desc-multi.md': [
    '---',
    'id: task-desc-multi',
    'created: 2026-01-01',
    'modified: 2026-01-01',
    'status: todo',
    'tags: [task]',
    'project: proj-desc-one',
    '---',
    '',
    '# Multi-line task',
    '',
    '## Description',
    'First line of description',
    'Second line of description',
    '',
  ].join('\n'),
};

describe('Explorer description editing (FR-23)', () => {
  it('E opens the description prompt prefilled and Enter persists the new description to the task file and detail frame', async () => {
    const h: Harness = bootApp(FIXTURES);
    try {
      await focusFirstTask(h);
      await h.press('E');
      const editing: string = await h.waitForFrame(frame =>
        frame.includes('edit description: Cover frontmatter parsing'),
      );
      expect(editing).toContain('Explorer');

      await typeText(h, ' revised');
      await h.press(ENTER);

      expect(h.readFile('task-e2e-a')).toContain('Cover frontmatter parsing revised');
      const frame: string = h.frame();
      expect(frame).toContain('Cover frontmatter parsing revised');
      expect(frame).not.toContain('edit description:');
    } finally {
      h.dispose();
    }
  });

  it('typing q in the description prompt lands in the value and does not exit', async () => {
    const h: Harness = bootApp(FIXTURES);
    try {
      await focusFirstTask(h);
      await h.press('E');
      await h.waitForFrame(frame => frame.includes('edit description:'));

      await h.press('q');
      const editing: string = await h.waitForFrame(frame =>
        frame.includes('edit description: Cover frontmatter parsingq'),
      );
      expect(editing).toContain('Explorer');

      await h.press(ENTER);
      expect(h.readFile('task-e2e-a')).toContain('Cover frontmatter parsingq');
    } finally {
      h.dispose();
    }
  });

  it('Esc cancels description editing and leaves the file byte-identical', async () => {
    const h: Harness = bootApp(FIXTURES);
    try {
      await focusFirstTask(h);
      const before: string = h.readFile('task-e2e-a');

      await h.press('E');
      await h.waitForFrame(frame => frame.includes('edit description:'));
      await typeText(h, ' discarded');
      await h.press(ESCAPE);

      expect(h.readFile('task-e2e-a')).toBe(before);
      const frame: string = await h.waitForFrame(f => !f.includes('edit description:'));
      expect(frame).toContain('Cover frontmatter parsing');
    } finally {
      h.dispose();
    }
  });

  it('saving an empty description clears it', async () => {
    const h: Harness = bootApp(FIXTURES);
    try {
      await focusFirstTask(h);
      await h.press('E');
      await h.waitForFrame(frame =>
        frame.includes('edit description: Cover frontmatter parsing'),
      );

      await clearPromptValue(h, 'Cover frontmatter parsing'.length);
      await h.press(ENTER);

      const saved: string = h.readFile('task-e2e-a');
      expect(saved).toContain('## Description\n\n');
      expect(saved).not.toContain('Cover frontmatter parsing');
      expect(h.frame()).not.toContain('Cover frontmatter parsing');
      expect(h.frame()).not.toContain('edit description:');
    } finally {
      h.dispose();
    }
  });

  it('E on a multi-line description shows a refusal notice and leaves the file byte-identical', async () => {
    const h: Harness = bootApp(MULTILINE_FIXTURES);
    try {
      await focusFirstTask(h);
      const before: string = h.readFile('task-desc-multi');

      await h.press('E');
      const frame: string = await h.waitForFrame(f =>
        f.includes('Multi-line descriptions') && f.includes('Ctrl+E'),
      );
      expect(frame).toContain('Obsidian');
      expect(frame).not.toContain('edit description:');
      expect(h.readFile('task-desc-multi')).toBe(before);
    } finally {
      h.dispose();
    }
  });

  it('help lists E as the description-edit key', async () => {
    const h: Harness = bootApp(FIXTURES);
    try {
      await h.press('?');
      const frame: string = await h.waitForFrame(f => f.includes('Keyboard Shortcuts'));
      expect(frame).toContain('Edit description');
      expect(frame).toContain('Edit title');
    } finally {
      h.dispose();
    }
  });
});
