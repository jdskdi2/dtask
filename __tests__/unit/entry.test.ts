import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const ROOT = resolve(import.meta.dirname, '../..');
const BIN = join(ROOT, 'bin', 'dtask.mjs');

let workDir: string;
let foreignCwd: string;

beforeEach(() => {
  workDir = mkdtempSync(join(tmpdir(), 'dtask-entry-'));
  foreignCwd = join(workDir, 'cwd');
  mkdirSync(foreignCwd);
});

afterEach(() => {
  rmSync(workDir, { recursive: true, force: true });
});

function runDt(args: string[], envOverrides: Record<string, string | undefined> = {}) {
  const env: NodeJS.ProcessEnv = { ...process.env };
  delete env.DTASK_PROJECTS_DIR;
  delete env.XDG_CONFIG_HOME;
  for (const [key, value] of Object.entries(envOverrides)) {
    if (value === undefined) delete env[key];
    else env[key] = value;
  }
  return spawnSync(process.execPath, [BIN, ...args], {
    cwd: foreignCwd,
    env,
    input: '',
    encoding: 'utf-8',
    timeout: 20_000,
  });
}

describe('dtask launcher and entry point', () => {
  it('runs --help from a foreign cwd', () => {
    const result = runDt(['--help']);

    expect(result.error).toBeUndefined();
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('Usage: dtask [options] [command]');
    expect(result.stderr).toBe('');
  });

  it('prints help and exits 0 when bare dtask has no TTY', () => {
    const xdg = join(workDir, 'xdg');
    const result = runDt([], { XDG_CONFIG_HOME: xdg });

    expect(result.error).toBeUndefined();
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('Usage: dtask [options] [command]');
    expect(result.stderr).toBe('');
    expect(existsSync(join(foreignCwd, 'projects'))).toBe(false);
    expect(existsSync(xdg)).toBe(false);
  });

  it('reads DTASK_PROJECTS_DIR when run from a foreign cwd', () => {
    const dataDir = join(workDir, 'data');
    const xdg = join(workDir, 'xdg');
    const result = runDt(['project', 'list'], {
      DTASK_PROJECTS_DIR: dataDir,
      XDG_CONFIG_HOME: xdg,
    });

    expect(result.status).toBe(0);
    expect(result.stdout.trim()).toBe('No projects found.');
    expect(existsSync(dataDir)).toBe(true);
    expect(existsSync(join(foreignCwd, 'projects'))).toBe(false);
    expect(existsSync(xdg)).toBe(false);
  });

  it('creates and uses the XDG data directory when no data location exists', () => {
    const xdg = join(workDir, 'xdg');
    const home = join(workDir, 'home');
    const result = runDt(['project', 'list'], {
      XDG_CONFIG_HOME: xdg,
      HOME: home,
      USERPROFILE: home,
    });

    expect(result.status).toBe(0);
    expect(result.stdout.trim()).toBe('No projects found.');
    expect(existsSync(join(xdg, 'dtask', 'projects'))).toBe(true);
    expect(existsSync(join(foreignCwd, 'projects'))).toBe(false);
  });

  it('uses an existing ./projects directory in the current working directory', () => {
    const local = join(foreignCwd, 'projects');
    mkdirSync(local);
    writeFileSync(
      join(local, 'proj-local.md'),
      [
        '---',
        'id: proj-local',
        'created: 2026-01-01',
        'modified: 2026-01-01',
        'tags: [project]',
        '---',
        '',
        '# Local Project',
        '',
      ].join('\n'),
      'utf-8',
    );
    const xdg = join(workDir, 'xdg');
    const home = join(workDir, 'home');
    const result = runDt(['project', 'list'], {
      XDG_CONFIG_HOME: xdg,
      HOME: home,
      USERPROFILE: home,
    });

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('proj-local  Local Project');
    expect(existsSync(xdg)).toBe(false);
  });
});
