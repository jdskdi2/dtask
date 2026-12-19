import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { render as renderInk } from 'ink-testing-library';
import { resetStore } from '../../src/core/store.ts';
import { App } from '../../src/tui/App.tsx';

type AppInstance = ReturnType<typeof renderInk>;

export interface Harness {
  readonly instance: AppInstance;
  frame(): string;
  press(...keys: readonly string[]): Promise<string>;
  waitForFrame(predicate: (frame: string) => boolean, timeoutMs?: number): Promise<string>;
  readFile(id: string): string;
  fileExists(id: string): boolean;
  listFiles(): readonly string[];
  dispose(): void;
}

const tick = (): Promise<void> => new Promise<void>(resolve => setImmediate(resolve));

/**
 * Boots the real App against an isolated markdown directory in os.tmpdir().
 * The store is a process singleton, so it must be reset before and after use.
 */
export function bootApp(fixtures: Readonly<Record<string, string>>): Harness {
  const dir = mkdtempSync(join(tmpdir(), 'dtask-e2e-'));
  for (const [name, content] of Object.entries(fixtures)) {
    writeFileSync(join(dir, name), content, 'utf8');
  }

  const previousDir = process.env.DTASK_PROJECTS_DIR;
  process.env.DTASK_PROJECTS_DIR = dir;
  resetStore();

  const instance = renderInk(<App />);
  const frame = (): string => instance.lastFrame() ?? '';
  const scanFiles = (): string[] => {
    const out: string[] = [];
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      if (entry.endsWith('.md')) {
        out.push(full);
      } else {
        try {
          for (const child of readdirSync(full)) {
            if (child.endsWith('.md')) out.push(join(full, child));
          }
        } catch {
          // not a directory
        }
      }
    }
    return out;
  };
  const fileIdOf = (path: string): string => {
    const match = /^id:\s*(.+)$/m.exec(readFileSync(path, 'utf8'));
    return match ? (match[1] ?? '').trim() : '';
  };
  const filePath = (id: string): string =>
    scanFiles().find(path => fileIdOf(path) === id) ?? join(dir, `${id}.md`);

  return {
    instance,

    frame,

    async press(...keys: readonly string[]): Promise<string> {
      for (const key of keys) {
        instance.stdin.write(key);
        await tick();
      }
      return frame();
    },

    async waitForFrame(predicate: (value: string) => boolean, timeoutMs = 1000): Promise<string> {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        const current = frame();
        if (predicate(current)) return current;
        await tick();
      }
      throw new Error(`Timed out waiting for frame. Last frame:\n${frame()}`);
    },

    readFile: (id: string): string => readFileSync(filePath(id), 'utf8'),
    fileExists: (id: string): boolean => existsSync(filePath(id)),
    listFiles: (): readonly string[] => scanFiles().map(fileIdOf).filter(Boolean),

    dispose(): void {
      instance.unmount();
      instance.cleanup();
      resetStore();
      if (previousDir === undefined) {
        delete process.env.DTASK_PROJECTS_DIR;
      } else {
        process.env.DTASK_PROJECTS_DIR = previousDir;
      }
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

/** Fixtures mirror the frontmatter/body format used by projects/*.md. */
export const FIXTURES: Readonly<Record<string, string>> = {
  'proj-e2e-one.md': [
    '---',
    'id: proj-e2e-one',
    'created: 2026-01-01',
    'modified: 2026-01-01',
    'tags: [project]',
    '---',
    '',
    '# Alpha Project',
    '',
    '## Description',
    'First project for e2e',
    '',
    '## Milestones',
    '- [ ] 2026-02-01: Ship alpha',
    '',
    '## Tasks',
    '- [[task-e2e-a]]',
    '- [[task-e2e-b]]',
    '',
  ].join('\n'),

  'task-e2e-a.md': [
    '---',
    'id: task-e2e-a',
    'created: 2026-01-01',
    'modified: 2026-01-01',
    'status: todo',
    'tags: [task, focus]',
    'project: proj-e2e-one',
    '---',
    '',
    '# Write parser tests',
    '',
    '## Description',
    'Cover frontmatter parsing',
    '',
  ].join('\n'),

  'task-e2e-b.md': [
    '---',
    'id: task-e2e-b',
    'created: 2026-01-01',
    'modified: 2026-01-01',
    'status: in-progress',
    'tags: [task]',
    'project: proj-e2e-one',
    '---',
    '',
    '# Review dashboard',
    '',
    '## Description',
    'Check layout',
    '',
  ].join('\n'),
};
