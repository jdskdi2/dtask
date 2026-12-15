import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, unlinkSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import type { Project, Task } from '../core/types.ts';
import { parseProject, parseTask, serializeProject, serializeTask, detectFileType, type ParseError } from './parser.ts';

export interface ProjectsDirOptions {
  cwd?: string;
  env?: NodeJS.ProcessEnv;
  home?: string;
}

export function resolveProjectsDir(options: ProjectsDirOptions = {}): string {
  const cwd = options.cwd ?? process.cwd();
  const env = options.env ?? process.env;
  const home = options.home ?? homedir();

  const envDir = env.DTASK_PROJECTS_DIR;
  if (envDir) return resolve(cwd, envDir);

  const localDir = resolve(cwd, 'projects');
  if (existsSync(localDir)) return localDir;

  const xdgConfigHome = env.XDG_CONFIG_HOME;
  const configHome = xdgConfigHome ? resolve(cwd, xdgConfigHome) : join(home, '.config');
  return join(configHome, 'dtask', 'projects');
}

function projectsDir(): string {
  return resolveProjectsDir();
}

export function ensureProjectsDir(): void {
  const dir = projectsDir();
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
}

export function projectFilePath(id: string): string {
  return join(projectsDir(), `${id}.md`);
}

export function readProjectFromDisk(id: string): Project | undefined {
  const fp = projectFilePath(id);
  if (!existsSync(fp)) return undefined;
  const raw = readFileSync(fp, 'utf-8');
  const result = parseProject(raw, id);
  return result.project;
}

export function writeProjectToDisk(p: Project): void {
  ensureProjectsDir();
  const content = serializeProject(p);
  writeFileSync(projectFilePath(p.id), content, 'utf-8');
}

export function readTaskFromDisk(id: string): Task | undefined {
  const fp = projectFilePath(id);
  if (!existsSync(fp)) return undefined;
  const raw = readFileSync(fp, 'utf-8');
  const result = parseTask(raw, id);
  return result.task;
}

export function writeTaskToDisk(t: Task): void {
  ensureProjectsDir();
  const content = serializeTask(t);
  writeFileSync(projectFilePath(t.id), content, 'utf-8');
}

export function deleteFileFromDisk(id: string): void {
  try {
    unlinkSync(projectFilePath(id));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
  }
}

export function listMarkdownFiles(): string[] {
  ensureProjectsDir();
  const files = readdirSync(projectsDir());
  return files.filter(f => f.endsWith('.md')).map(f => f.replace(/\.md$/, ''));
}

export function loadAllFromDisk(): { projects: Project[]; tasks: Task[]; errors: ParseError[] } {
  ensureProjectsDir();
  const dir = projectsDir();
  const files = readdirSync(dir).filter(f => f.endsWith('.md'));
  const projects: Project[] = [];
  const tasks: Task[] = [];
  const errors: ParseError[] = [];

  for (const file of files) {
    const fp = join(dir, file);
    const raw = readFileSync(fp, 'utf-8');
    const id = file.replace(/\.md$/, '');
    const type = detectFileType(raw);

    if (type === 'project') {
      const result = parseProject(raw, id);
      errors.push(...result.errors);
      if (result.project) projects.push(result.project);
    } else if (type === 'task') {
      const result = parseTask(raw, id);
      errors.push(...result.errors);
      if (result.task) tasks.push(result.task);
    }
  }

  return { projects, tasks, errors };
}
