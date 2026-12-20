import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, unlinkSync, rmdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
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

/**
 * File layout (requirements 1.4):
 *   <dataDir>/<project-folder>/project.md
 *   <dataDir>/<project-folder>/task-{id}-{title-slug}.md
 *   <dataDir>/task-{id}-{title-slug}.md        (orphan task, no project)
 * The old flat layout (<dataDir>/proj-*.md, <dataDir>/task-*.md) is still
 * read; saving such an entity migrates it to the new layout.
 * Entities are located by scanning for their frontmatter id, never by
 * reconstructing a filename from the title, so external renames are safe.
 */

const MAX_SLUG_LENGTH = 60;

export function slugifyTitle(title: string): string {
  const slug = title
    .trim()
    .replace(/[\\/:*?"<>|#[\]^`{}]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[.-]+|[.-]+$/g, '')
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/-+$/, '');
  return slug;
}

interface EntityFile {
  path: string;
  id: string;
  raw: string;
}

function frontmatterId(raw: string): string | undefined {
  const match = /^---\n([\s\S]*?)\n---/.exec(raw.replace(/\r\n?/g, '\n'));
  if (!match) return undefined;
  const idMatch = /^id:\s*(.+)$/m.exec(match[1] || '');
  return idMatch ? (idMatch[1] || '').trim() : undefined;
}

/** All .md files at the data root and one folder level below it. */
function listMarkdownFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    let isDir = false;
    try {
      isDir = statSync(full).isDirectory();
    } catch {
      continue;
    }
    if (isDir) {
      for (const child of readdirSync(full)) {
        if (child.endsWith('.md')) files.push(join(full, child));
      }
    } else if (entry.endsWith('.md')) {
      files.push(full);
    }
  }
  return files.sort();
}

function scanEntityFiles(): EntityFile[] {
  const result: EntityFile[] = [];
  for (const path of listMarkdownFiles(projectsDir())) {
    let raw: string;
    try {
      raw = readFileSync(path, 'utf-8');
    } catch {
      continue;
    }
    const stem = basename(path).replace(/\.md$/, '');
    result.push({ path, id: frontmatterId(raw) ?? stem, raw });
  }
  return result;
}

function findEntityFile(id: string, files: EntityFile[] = scanEntityFiles()): EntityFile | undefined {
  return files.find(f => f.id === id);
}

/**
 * Concurrent-edit protection (requirements 1.4): the raw content seen at
 * load (or last written by us) is the baseline per entity. Before writing
 * or deleting, the file on disk must still match the baseline; an external
 * edit (Obsidian, another CLI) refuses the write instead of overwriting.
 * A pure external rename (same content, new path) is allowed.
 * Entities with no baseline (never loaded, e.g. direct crud calls) write
 * as before. Baselines reset when the data directory changes.
 */
export class ConcurrentEditError extends Error {
  readonly entityId: string;
  readonly path: string;
  constructor(entityId: string, path: string) {
    super(`Concurrent edit: ${path} changed on disk since it was loaded; refusing to overwrite. Refresh (r) and retry.`);
    this.name = 'ConcurrentEditError';
    this.entityId = entityId;
    this.path = path;
  }
}

let baselineDir: string | undefined;
const baseline = new Map<string, { path: string; raw: string }>();

function ensureBaselineDir(): void {
  const dir = projectsDir();
  if (baselineDir !== dir) {
    baseline.clear();
    baselineDir = dir;
  }
}

/** Error message when the entity changed on disk since load, else undefined. */
export function externalChangeError(id: string, files: EntityFile[] = scanEntityFiles()): string | undefined {
  ensureBaselineDir();
  const known = baseline.get(id);
  if (!known) return undefined;
  const existing = findEntityFile(id, files);
  if (!existing) {
    return `Concurrent edit: ${known.path} was deleted on disk since it was loaded; refusing to overwrite. Refresh (r) and retry.`;
  }
  if (existing.raw !== known.raw) {
    return new ConcurrentEditError(id, existing.path).message;
  }
  return undefined;
}

function assertUnchanged(id: string, files: EntityFile[]): void {
  const error = externalChangeError(id, files);
  if (error) {
    const existing = findEntityFile(id, files);
    throw new ConcurrentEditError(id, existing?.path ?? baseline.get(id)?.path ?? id);
  }
}

/** Current on-disk path of an entity, or the old flat path if not found. */
export function projectFilePath(id: string): string {
  return findEntityFile(id)?.path ?? join(projectsDir(), `${id}.md`);
}

function isInSubfolder(path: string): boolean {
  return dirname(path) !== projectsDir();
}

function shortId(id: string): string {
  return id.replace(/^(proj|task)-/, '').slice(0, 6);
}

/** Folder for a new project, avoiding collisions with existing folders. */
function newProjectFolder(project: Project, files: EntityFile[]): string {
  const dir = projectsDir();
  const base = slugifyTitle(project.title) || project.id;
  const taken = new Set(
    files.filter(f => isInSubfolder(f.path)).map(f => basename(dirname(f.path))),
  );
  // Also avoid clashing with a folder that exists but holds no .md yet.
  if (existsSync(dir)) {
    for (const entry of readdirSync(dir)) {
      try {
        if (statSync(join(dir, entry)).isDirectory()) taken.add(entry);
      } catch {
        // ignore unreadable entries
      }
    }
  }
  if (!taken.has(base)) return join(dir, base);
  const withId = `${base}-${shortId(project.id)}`;
  if (!taken.has(withId)) return join(dir, withId);
  return join(dir, `${base}-${project.id}`);
}

function taskFileName(task: Task): string {
  const slug = slugifyTitle(task.title);
  return slug ? `${task.id}-${slug}.md` : `${task.id}.md`;
}

function writeAndMigrate(targetPath: string, content: string, existingPath: string | undefined): void {
  mkdirSync(dirname(targetPath), { recursive: true });
  writeFileSync(targetPath, content, 'utf-8');
  if (existingPath && existingPath !== targetPath && existsSync(existingPath)) {
    unlinkSync(existingPath);
    pruneEmptyFolder(dirname(existingPath));
  }
}

function pruneEmptyFolder(folder: string): void {
  if (folder === projectsDir()) return;
  try {
    if (readdirSync(folder).length === 0) rmdirSync(folder);
  } catch {
    // folder already gone or not empty; nothing to do
  }
}

export function writeProjectToDisk(p: Project): void {
  ensureProjectsDir();
  ensureBaselineDir();
  const files = scanEntityFiles();
  assertUnchanged(p.id, files);
  const existing = findEntityFile(p.id, files);
  // Already in a project folder: keep that path (external renames survive).
  // Old flat layout or new project: move into <slug>/project.md.
  const target = existing && isInSubfolder(existing.path)
    ? existing.path
    : join(newProjectFolder(p, files), 'project.md');
  const content = serializeProject(p);
  writeAndMigrate(target, content, existing?.path);
  baseline.set(p.id, { path: target, raw: content });
}

export function writeTaskToDisk(t: Task, options: { renameFile?: boolean } = {}): void {
  ensureProjectsDir();
  ensureBaselineDir();
  const files = scanEntityFiles();
  assertUnchanged(t.id, files);
  const existing = findEntityFile(t.id, files);

  let targetDir = projectsDir();
  if (t.project) {
    const projectFile = findEntityFile(t.project, files);
    if (projectFile && isInSubfolder(projectFile.path)) {
      targetDir = dirname(projectFile.path);
    } else if (projectFile) {
      // Project still in old flat layout; its folder is created when the
      // project itself is saved (store commits projects before tasks).
      // Derive the same folder name it will get so the task lands there.
      const projectTitle = /^# (.+)$/m.exec(projectFile.raw)?.[1]?.trim() ?? t.project;
      const base = slugifyTitle(projectTitle) || t.project;
      targetDir = join(projectsDir(), base);
    }
    // Project not on disk at all: keep the task at the root rather than
    // inventing a folder; it migrates once the project exists and saves.
  }

  // Already in the right folder: keep the filename (external renames survive),
  // unless the title changed through the app and the slug must follow (FR-33).
  const target = existing && dirname(existing.path) === targetDir && !options.renameFile
    ? existing.path
    : join(targetDir, taskFileName(t));
  const content = serializeTask(t);
  writeAndMigrate(target, content, existing?.path);
  baseline.set(t.id, { path: target, raw: content });
}

export function deleteFileFromDisk(id: string): void {
  ensureBaselineDir();
  const files = scanEntityFiles();
  assertUnchanged(id, files);
  const existing = findEntityFile(id, files);
  baseline.delete(id);
  if (!existing) return;
  try {
    unlinkSync(existing.path);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
    return;
  }
  pruneEmptyFolder(dirname(existing.path));
}

export function loadAllFromDisk(): { projects: Project[]; tasks: Task[]; errors: ParseError[] } {
  ensureProjectsDir();
  ensureBaselineDir();
  baseline.clear();
  for (const file of scanEntityFiles()) {
    baseline.set(file.id, { path: file.path, raw: file.raw });
  }
  const projects: Project[] = [];
  const tasks: Task[] = [];
  const errors: ParseError[] = [];

  for (const file of scanEntityFiles()) {
    const stem = basename(file.path).replace(/\.md$/, '');
    const type = detectFileType(file.raw);

    if (type === 'project') {
      const result = parseProject(file.raw, stem);
      errors.push(...result.errors);
      if (result.project) projects.push(result.project);
    } else if (type === 'task') {
      const result = parseTask(file.raw, stem);
      errors.push(...result.errors);
      if (result.task) tasks.push(result.task);
    }
  }

  return { projects, tasks, errors };
}
