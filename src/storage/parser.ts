import type { Project, ProjectStatus, Task, TaskPriority, TaskStatus, MilestoneStatus, InlineSubtask, Milestone, MilestoneChange, Risk, RiskSeverity, RiskStatus, PreservedMarkdown } from '../core/types.ts';

const FRONTMATTER_RE = /^---\n([\s\S]*?)\n---(?:\n([\s\S]*))?$/;
const ID_RE = /^id:\s*(.+)$/m;
const CREATED_RE = /^created:\s*(.+)$/m;
const MODIFIED_RE = /^modified:\s*(.+)$/m;
const TAGS_RE = /^tags:\s*\[(.*?)\]$/m;
const STATUS_RE = /^status:\s*(.+)$/m;
const PARENT_RE = /^parent:\s*(.+)$/m;
const PROJECT_RE = /^project:\s*(.+)$/m;
const DUE_DATE_RE = /^dueDate:\s*(.+)$/m;
const MILESTONE_REF_RE = /^milestone:\s*(.+)$/m;
const PRIORITY_RE = /^priority:\s*(.+)$/m;
const COMPLETED_AT_RE = /^completedAt:\s*(.+)$/m;
const GITHUB_RE = /^github:\s*(.+)$/m;
const LOCAL_DIR_RE = /^localDir:\s*(.+)$/m;
const H1_RE = /^# (.+)$/;
const SECTION_RE = /^## (.+)$/;
const MILESTONE_RE = /^-\s*\[([ x>])\]\s*(\d{4}-\d{2}-\d{2}):\s*(.+)$/;
const MS_CHANGE_RE = /^-\s*(\d{4}-\d{2}-\d{2}):\s*(.+)$/;
const TASK_LINK_RE = /^- \[\[(.+?)\]\]$/;
const RISK_RE = /^-\s*\[([ xp])\]\s*(High|Medium|Low):\s*(.+)$/i;
const SUBTASK_CHECK_RE = /^- \[([ xX])\] (.+)$/;
const SUBTASK_FILE_RE = /^- \[\[(.+?)\]\]$/;
const FRONTMATTER_KEY_RE = /^([^:\s]+)\s*:/;

const PROJECT_KEYS = new Set(['id', 'created', 'modified', 'tags', 'status', 'github', 'localDir']);
const TASK_KEYS = new Set([
  'id',
  'created',
  'modified',
  'tags',
  'status',
  'parent',
  'project',
  'dueDate',
  'completedAt',
  'milestone',
  'priority',
]);
const PROJECT_SECTIONS = new Set(['Description', 'Milestones', 'Milestone Changes', 'Risk', 'Tasks']);
const TASK_SECTIONS = new Set(['Description', 'Subtasks']);

function normalizeNewlines(content: string): string {
  return content.replace(/\r\n?/g, '\n');
}

function parseTags(raw: string): string[] {
  if (!raw) return [];
  return raw.split(',').map(t => t.trim()).filter(Boolean);
}

export interface ParseError {
  file: string;
  message: string;
}

export interface ParseResult {
  project?: Project;
  task?: Task;
  errors: ParseError[];
}

interface RawSection {
  heading: string;
  headingLine: string;
  lines: string[];
}

function splitBody(body: string): { preamble: string[]; sections: RawSection[] } {
  const preamble: string[] = [];
  const sections: RawSection[] = [];
  let current: RawSection | undefined;

  for (const line of body.split('\n')) {
    const heading = SECTION_RE.exec(line);
    if (heading) {
      current = {
        heading: (heading[1] || '').trim(),
        headingLine: line,
        lines: [],
      };
      sections.push(current);
    } else if (current) {
      current.lines.push(line);
    } else {
      preamble.push(line);
    }
  }

  return { preamble, sections };
}

function extractTitle(preamble: string[]): string | undefined {
  for (const line of preamble) {
    const match = H1_RE.exec(line);
    if (match) return (match[1] || '').trim();
  }
  return undefined;
}

function extractSectionText(lines: string[]): string {
  return lines.join('\n').trim();
}

function collectPreservedFrontmatter(fmBody: string, knownKeys: ReadonlySet<string>): string[] | undefined {
  const preserved: string[] = [];
  for (const line of fmBody.split('\n')) {
    if (line.trim() === '') continue;
    const keyMatch = FRONTMATTER_KEY_RE.exec(line);
    if (!keyMatch || !knownKeys.has(keyMatch[1] || '')) preserved.push(line);
  }
  return preserved.length > 0 ? preserved : undefined;
}

function collectPreservedSections(sections: RawSection[], knownSections: ReadonlySet<string>): string[] | undefined {
  const preserved: string[] = [];
  for (const section of sections) {
    if (knownSections.has(section.heading)) continue;
    const lines = [...section.lines];
    while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
    preserved.push([section.headingLine, ...lines].join('\n'));
  }
  return preserved.length > 0 ? preserved : undefined;
}

function buildPreserved(frontmatter: string[] | undefined, sections: string[] | undefined): PreservedMarkdown | undefined {
  if (!frontmatter && !sections) return undefined;
  const preserved: PreservedMarkdown = {};
  if (frontmatter) preserved.frontmatter = frontmatter;
  if (sections) preserved.sections = sections;
  return preserved;
}

function extractField(text: string | undefined, re: RegExp): string | undefined {
  if (!text) return undefined;
  const m = re.exec(text);
  return m ? (m[1] || '').trim() : undefined;
}

function today(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseProject(content: string, fileId: string): ParseResult {
  const errors: ParseError[] = [];
  const fm = FRONTMATTER_RE.exec(normalizeNewlines(content));

  if (!fm) {
    errors.push({ file: fileId, message: 'no frontmatter found' });
    return { errors };
  }

  const fmBody = fm[1] || '';
  const body = fm[2] || '';
  const id = extractField(fmBody, ID_RE) || fileId;
  const created = extractField(fmBody, CREATED_RE) || today();
  const modified = extractField(fmBody, MODIFIED_RE) || today();
  const tags = parseTags(extractField(fmBody, TAGS_RE) || '');

  const { preamble, sections } = splitBody(body);
  const title = extractTitle(preamble) || fileId;
  let description: string | undefined;

  const milestones: Milestone[] = [];
  const milestoneChanges: MilestoneChange[] = [];
  const risks: Risk[] = [];
  const taskIds: string[] = [];

  for (const section of sections) {
    if (section.heading === 'Description') {
      if (description === undefined) description = extractSectionText(section.lines);
      continue;
    }

    if (section.heading === 'Milestones') {
      for (const line of section.lines) {
        const match = MILESTONE_RE.exec(line);
        if (!match) continue;
        const symbol = match[1] || '';
        const status: MilestoneStatus = symbol === 'x' ? 'done' : symbol === '>' ? 'active' : 'future';
        milestones.push({
          status,
          date: match[2] || '',
          title: match[3] || '',
        });
      }
      continue;
    }

    if (section.heading === 'Milestone Changes') {
      for (const line of section.lines) {
        const match = MS_CHANGE_RE.exec(line);
        if (!match) continue;
        milestoneChanges.push({
          date: match[1] || '',
          description: match[2] || '',
        });
      }
      continue;
    }

    if (section.heading === 'Risk') {
      for (const line of section.lines) {
        const match = RISK_RE.exec(line);
        if (!match) continue;
        const statusSym = match[1] || ' ';
        const status: RiskStatus = statusSym === 'x' ? 'closed' : statusSym === 'p' ? 'progress' : 'open';
        risks.push({
          severity: (match[2] || '').toLowerCase() as RiskSeverity,
          description: match[3] || '',
          status,
        });
      }
      continue;
    }

    if (section.heading === 'Tasks') {
      for (const line of section.lines) {
        const match = TASK_LINK_RE.exec(line);
        if (match) taskIds.push(match[1] || '');
      }
    }
  }

  const status = parseProjectStatus(extractField(fmBody, STATUS_RE));
  const github = extractField(fmBody, GITHUB_RE) || undefined;
  const localDir = extractField(fmBody, LOCAL_DIR_RE) || undefined;

  const project: Project = {
    id,
    created,
    modified,
    tags,
    title,
    description: description ?? '',
    milestones,
    milestoneChanges,
    risks,
    taskIds,
    status,
    github,
    localDir,
  };

  const preserved = buildPreserved(
    collectPreservedFrontmatter(fmBody, PROJECT_KEYS),
    collectPreservedSections(sections, PROJECT_SECTIONS),
  );
  if (preserved) project.preserved = preserved;

  return { project, errors };
}

export function parseTask(content: string, fileId: string): ParseResult {
  const errors: ParseError[] = [];
  const fm = FRONTMATTER_RE.exec(normalizeNewlines(content));

  if (!fm) {
    errors.push({ file: fileId, message: 'no frontmatter found' });
    return { errors };
  }

  const fmBody = fm[1] || '';
  const body = fm[2] || '';
  const id = extractField(fmBody, ID_RE) || fileId;
  const created = extractField(fmBody, CREATED_RE) || today();
  const modified = extractField(fmBody, MODIFIED_RE) || today();
  const tags = parseTags(extractField(fmBody, TAGS_RE) || '');
  const status: TaskStatus = parseTaskStatus(extractField(fmBody, STATUS_RE));
  const parent = extractField(fmBody, PARENT_RE) || undefined;
  const project = extractField(fmBody, PROJECT_RE) || undefined;
  const dueDate = extractField(fmBody, DUE_DATE_RE) || undefined;
  const completedAt = extractField(fmBody, COMPLETED_AT_RE) || undefined;
  const milestone = extractField(fmBody, MILESTONE_REF_RE) || undefined;
  const priority = parseTaskPriority(extractField(fmBody, PRIORITY_RE));

  const { preamble, sections } = splitBody(body);
  const title = extractTitle(preamble) || fileId;
  let description: string | undefined;

  const inlineSubtasks: InlineSubtask[] = [];
  const fileSubtaskIds: string[] = [];

  for (const section of sections) {
    if (section.heading === 'Description') {
      if (description === undefined) description = extractSectionText(section.lines);
      continue;
    }

    if (section.heading === 'Subtasks') {
      for (const line of section.lines) {
        const checkMatch = SUBTASK_CHECK_RE.exec(line);
        if (checkMatch) {
          inlineSubtasks.push({
            done: (checkMatch[1] || '').toLowerCase() === 'x',
            text: checkMatch[2] || '',
          });
          continue;
        }
        const fileMatch = SUBTASK_FILE_RE.exec(line);
        if (fileMatch) fileSubtaskIds.push(fileMatch[1] || '');
      }
    }
  }

  const task: Task = {
    id,
    created,
    modified,
    tags,
    title,
    description: description ?? '',
    status,
    parent,
    project,
    dueDate,
    completedAt,
    milestone,
    priority,
    inlineSubtasks,
    fileSubtaskIds,
  };

  const preserved = buildPreserved(
    collectPreservedFrontmatter(fmBody, TASK_KEYS),
    collectPreservedSections(sections, TASK_SECTIONS),
  );
  if (preserved) task.preserved = preserved;

  return { task, errors };
}

export function parseProjectStatus(s: string | undefined): ProjectStatus | undefined {
  if (!s) return undefined;
  const v = s.trim().toLowerCase();
  if (v === 'active' || v === 'done' || v === 'archived') return v;
  return undefined;
}

export function parseTaskPriority(s: string | undefined): TaskPriority | undefined {
  if (!s) return undefined;
  const v = s.trim().toLowerCase();
  if (v === 'high' || v === 'medium' || v === 'low') return v;
  return undefined;
}

export function parseTaskStatus(s: string | undefined): TaskStatus {
  if (!s) return 'todo';
  const v = s.trim().toLowerCase();
  if (v === 'in-progress' || v === 'in_progress') return 'in-progress';
  if (v === 'done') return 'done';
  return 'todo';
}

export function serializeProject(p: Project): string {
  const lines: string[] = [];
  lines.push('---');
  lines.push(`id: ${p.id}`);
  lines.push(`created: ${p.created}`);
  lines.push(`modified: ${p.modified}`);
  lines.push(`tags: [${p.tags.join(', ')}]`);
  if (p.status) lines.push(`status: ${p.status}`);
  if (p.github) lines.push(`github: ${p.github}`);
  if (p.localDir) lines.push(`localDir: ${p.localDir}`);
  if (p.preserved?.frontmatter) lines.push(...p.preserved.frontmatter);
  lines.push('---');
  lines.push('');
  lines.push(`# ${p.title}`);
  lines.push('');
  lines.push('## Description');
  lines.push(p.description);
  lines.push('');

  if (p.milestones.length > 0) {
    lines.push('## Milestones');
    for (const m of p.milestones) {
      const sym = m.status === 'done' ? 'x' : m.status === 'active' ? '>' : ' ';
      lines.push(`- [${sym}] ${m.date}: ${m.title}`);
    }
    lines.push('');
  }

  if (p.milestoneChanges.length > 0) {
    lines.push('## Milestone Changes');
    for (const c of p.milestoneChanges) {
      lines.push(`- ${c.date}: ${c.description}`);
    }
    lines.push('');
  }

  if (p.risks.length > 0) {
    lines.push('## Risk');
    for (const r of p.risks) {
      const severity = r.severity.charAt(0).toUpperCase() + r.severity.slice(1);
      const sym = r.status === 'closed' ? 'x' : r.status === 'progress' ? 'p' : ' ';
      lines.push(`- [${sym}] ${severity}: ${r.description}`);
    }
    lines.push('');
  }

  if (p.taskIds.length > 0) {
    lines.push('## Tasks');
    for (const tid of p.taskIds) {
      lines.push(`- [[${tid}]]`);
    }
    lines.push('');
  }

  for (const section of p.preserved?.sections ?? []) {
    lines.push(section);
    lines.push('');
  }

  return lines.join('\n');
}

export function serializeTask(t: Task): string {
  const lines: string[] = [];
  lines.push('---');
  lines.push(`id: ${t.id}`);
  lines.push(`created: ${t.created}`);
  lines.push(`modified: ${t.modified}`);
  lines.push(`status: ${t.status}`);
  lines.push(`tags: [${t.tags.join(', ')}]`);
  if (t.parent) {
    lines.push(`parent: ${t.parent}`);
  }
  if (t.project) {
    lines.push(`project: ${t.project}`);
  }
  if (t.dueDate) {
    lines.push(`dueDate: ${t.dueDate}`);
  }
  if (t.completedAt) {
    lines.push(`completedAt: ${t.completedAt}`);
  }
  if (t.milestone) {
    lines.push(`milestone: ${t.milestone}`);
  }
  if (t.priority) {
    lines.push(`priority: ${t.priority}`);
  }
  if (t.preserved?.frontmatter) lines.push(...t.preserved.frontmatter);
  lines.push('---');
  lines.push('');
  lines.push(`# ${t.title}`);
  lines.push('');
  lines.push('## Description');
  lines.push(t.description);
  lines.push('');

  if (t.inlineSubtasks.length > 0 || t.fileSubtaskIds.length > 0) {
    lines.push('## Subtasks');
    for (const s of t.inlineSubtasks) {
      lines.push(`- [${s.done ? 'x' : ' '}] ${s.text}`);
    }
    for (const sid of t.fileSubtaskIds) {
      lines.push(`- [[${sid}]]`);
    }
    lines.push('');
  }

  for (const section of t.preserved?.sections ?? []) {
    lines.push(section);
    lines.push('');
  }

  return lines.join('\n');
}

export function generateId(prefix: string = 'item'): string {
  const rand = Math.random().toString(36).substring(2, 8);
  return `${prefix}-${rand}`;
}

export function detectFileType(content: string): 'project' | 'task' | 'unknown' {
  const normalized = normalizeNewlines(content);
  if (/^## Milestones\s*$/m.test(normalized)) return 'project';
  if (/^tags:\s*\[.*?\bproject\b.*?\]/m.test(normalized)) return 'project';
  if (/^tags:\s*\[.*?\btask\b.*?\]/m.test(normalized)) return 'task';
  if (/^## Subtasks\s*$/m.test(normalized)) return 'task';
  // `done` is both a task and a project status; active/archived are project-only.
  if (/^status:\s*(active|archived)\s*$/m.test(normalized)) return 'project';
  if (/^status:/m.test(normalized)) return 'task';
  return 'unknown';
}
