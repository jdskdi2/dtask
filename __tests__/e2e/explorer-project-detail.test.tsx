import { describe, expect, it } from 'vitest';
import { bootApp, FIXTURES } from './helpers.tsx';

const TAB = '\t';
const ENTER = '\r';
const EXPAND = 'l';

async function typeText(h: ReturnType<typeof bootApp>, text: string): Promise<void> {
  for (const character of text) {
    await h.press(character);
  }
}

/** Visible detail content for the focused Alpha Project (see FIXTURES in helpers.tsx). */
function expectProjectDetail(frame: string): void {
  expect(frame).toContain('Description:');
  expect(frame).toContain('First project for e2e');
  expect(frame).toContain('Milestones (1):');
  expect(frame).toContain('Ship alpha');
  expect(frame).toContain('No risks');
  expect(frame).toContain('Tasks (2):');
  expect(frame).toContain('Write parser tests');
  expect(frame).toContain('Review dashboard');
}

describe('Explorer project detail pane (#21)', () => {
  it('shows project detail when a collapsed project row is focused, and still when expanded', async () => {
    const h = bootApp(FIXTURES);
    try {
      const collapsed: string = await h.press(TAB);
      expect(collapsed).toContain('▶ Alpha Project');
      expectProjectDetail(collapsed);

      const expanded: string = await h.press(EXPAND);
      expect(expanded).toContain('▼ Alpha Project');
      expectProjectDetail(expanded);
    } finally {
      h.dispose();
    }
  });

  it('shows project detail after a search jump to the project', async () => {
    const h = bootApp(FIXTURES);
    try {
      await h.press('/');
      await typeText(h, 'Alpha');
      const results: string = await h.waitForFrame(frame => frame.includes('Projects (1)'));
      expect(results).toContain('Tasks (0)');

      await h.press(ENTER);
      const explorer: string = await h.waitForFrame(frame => frame.includes('▼ Alpha Project'));
      expect(explorer).toContain('Explorer');
      expectProjectDetail(explorer);
    } finally {
      h.dispose();
    }
  });
});
