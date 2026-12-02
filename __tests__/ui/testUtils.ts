import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { render } from 'ink-testing-library';
import type { Store } from '../../src/core/store.ts';
import { getStore, resetStore } from '../../src/core/store.ts';
import type { Project, Task } from '../../src/core/types.ts';

type Instance = ReturnType<typeof render>;

export interface TestEnv {
  dir: string;
  store: Store;
  project: (title: string, patch?: Partial<Project>) => Project;
  task: (projectId: string, title: string, patch?: Partial<Task>) => Task;
}

export function setupTestEnv(): TestEnv {
  const dir = mkdtempSync(join(tmpdir(), 'dtask-ui-'));
  process.env.DTASK_PROJECTS_DIR = dir;
  resetStore();
  const store = getStore();

  return {
    dir,
    store,
    project(title, patch = {}) {
      const created = store.createProject(title, patch.description ?? '');
      Object.assign(created, patch);
      return created;
    },
    task(projectId, title, patch = {}) {
      const created = store.createTask(projectId, title, patch.description ?? '');
      Object.assign(created, patch);
      return created;
    },
  };
}

export function teardownTestEnv(env: TestEnv): void {
  resetStore();
  delete process.env.DTASK_PROJECTS_DIR;
  rmSync(env.dir, { recursive: true, force: true });
}

const KEY_SEQUENCES = {
  tab: '\t',
  enter: '\r',
  escape: '\x1b',
  backspace: '\x7f',
  space: ' ',
  up: '\x1b[A',
  down: '\x1b[B',
  right: '\x1b[C',
  left: '\x1b[D',
  pageUp: '\x1b[5~',
  pageDown: '\x1b[6~',
} as const;

export type KeyName = keyof typeof KEY_SEQUENCES;

export function press(instance: Instance, key: KeyName | string): void {
  const seq = (KEY_SEQUENCES as Record<string, string>)[key] ?? key;
  instance.stdin.write(seq);
}

// Ink delivers a multi-character write as a single input event, which App ignores
// in search mode. Real typing sends one key press at a time, so mirror that here.
export function typeText(instance: Instance, text: string): void {
  for (const character of text) {
    instance.stdin.write(character);
  }
}

// Give React/Ink a chance to re-render between key presses. Some focus changes
// only alter colors, so there is no new text to wait for.
export async function settle(): Promise<void> {
  await new Promise<void>(resolve => setTimeout(resolve, 30));
}

export async function waitForFrame(
  instance: Instance,
  predicate: (frame: string) => boolean,
  timeoutMs = 1000,
): Promise<string> {
  const deadline = Date.now() + timeoutMs;
  let frame = instance.lastFrame() ?? '';
  while (!predicate(frame)) {
    if (Date.now() >= deadline) {
      throw new Error(`Timed out waiting for rendered frame. Last frame:\n${frame}`);
    }
    await new Promise<void>(resolve => setTimeout(resolve, 10));
    frame = instance.lastFrame() ?? '';
  }
  return frame;
}
