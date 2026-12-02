import type { Project, Task, TaskStatus, MilestoneStatus, InlineSubtask, Milestone, MilestoneChange, Risk, RiskSeverity, RiskStatus } from '../core/types.ts';

const FM_RE = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/;
const ID_RE = /^id:\s*(.+)$/m;
const CREATED_RE = /^created:\s*(.+)$/m;
const MODIFIED_RE = /^modified:\s*(.+)$/m;
const TAGS_RE = /^tags:\s*\[(.*?)\]$/m;
const STATUS_RE = /^status:\s*(.+)$/m;
const PARENT_RE = /^parent:\s*(.+)$/m;
const PROJECT_RE = /^project:\s*(.+)$/m;
const DUE_DATE_RE = /^dueDate:\s*(.+)$/m;
const COMPLETED_AT_RE = /^completedAt:\s*(.+)$/m;
const GITHUB_RE = /^github:\s*(.+)$/m;
const LOCAL_DIR_RE = /^localDir:\s*(.+)$/m;
const H1_RE = /^# (.+)$/m;
const DESC_RE = /^## Description\n([\s\S]*?)(?=\n## |$)/m;
const MILESTONE_RE_G = /^-\s*\[([ x>])\]\s*(\d{4}-\d{2}-\d{2}):\s*(.+)$/gm;
const MS_CHANGE_RE_G = /^-\s*(\d{4}-\d{2}-\d{2}):\s*(.+)$/gm;
const TASK_LINK_RE_G = /^- \[\[(.+?)\]\]$/gm;
const RISK_RE_G = /^-\s*\[([ xp])\]\s*(High|Medium|Low):\s*(.+)$/gim;
const SUBTASK_CHECK_RE_G = /^- \[([ xX])\] (.+)$/gm;
const SUBTASK_FILE_RE_G = /^- \[\[(.+?)\]\]$/gm;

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
  const fm = FM_RE.exec(content);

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

  const title = extractField(body, H1_RE) || fileId;
  const description = extractField(body, DESC_RE) || '';

  const milestones: Milestone[] = [];
  let mm: RegExpExecArray | null;
  while ((mm = MILESTONE_RE_G.exec(body)) !== null) {
    const m1 = mm[1] || '';
    const status: MilestoneStatus = m1 === 'x' ? 'done' : m1 === '>' ? 'active' : 'future';
    milestones.push({
      status,
      date: mm[2] || '',
      title: mm[3] || '',
    });
  }

  const milestoneChanges: MilestoneChange[] = [];
  while ((mm = MS_CHANGE_RE_G.exec(body)) !== null) {
    milestoneChanges.push({
      date: mm[1] || '',
      description: mm[2] || '',
    });
  }

  const risks: Risk[] = [];
  while ((mm = RISK_RE_G.exec(body)) !== null) {
    const statusSym = mm[1] || ' ';
    const status: RiskStatus = statusSym === 'x' ? 'closed' : statusSym === 'p' ? 'progress' : 'open';
    risks.push({
      severity: (mm[2] || '').toLowerCase() as RiskSeverity,
      description: mm[3] || '',
      status,
    });
  }

  const taskIds: string[] = [];
  while ((mm = TASK_LINK_RE_G.exec(body)) !== null) {
    taskIds.push(mm[1] || '');
  }

  const github = extractField(fmBody, GITHUB_RE) || undefined;
  const localDir = extractField(fmBody, LOCAL_DIR_RE) || undefined;

  const project: Project = {
    id,
    created,
    modified,
    tags,
    title,
    description,
    milestones,
    milestoneChanges,
    risks,
    taskIds,
    github,
    localDir,
  };

  return { project, errors };
}

export function parseTask(content: string, fileId: string): ParseResult {
  const errors: ParseError[] = [];
  const fm = FM_RE.exec(content);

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

  const title = extractField(body, H1_RE) || fileId;
  const description = extractField(body, DESC_RE) || '';

  const inlineSubtasks: InlineSubtask[] = [];
  let sm: RegExpExecArray | null;
  while ((sm = SUBTASK_CHECK_RE_G.exec(body)) !== null) {
    inlineSubtasks.push({
      done: (sm[1] || '').toLowerCase() === 'x',
      text: sm[2] || '',
    });
  }

  const fileSubtaskIds: string[] = [];
  while ((sm = SUBTASK_FILE_RE_G.exec(body)) !== null) {
    fileSubtaskIds.push(sm[1] || '');
  }

  const task: Task = {
    id,
    created,
    modified,
    tags,
    title,
    description,
    status,
    parent,
    project,
    dueDate,
    completedAt,
    inlineSubtasks,
    fileSubtaskIds,
  };

  return { task, errors };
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
  if (p.github) lines.push(`github: ${p.github}`);
  if (p.localDir) lines.push(`localDir: ${p.localDir}`);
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

  return lines.join('\n');
}

export function generateId(prefix: string = 'item'): string {
  const rand = Math.random().toString(36).substring(2, 8);
  return `${prefix}-${rand}`;
}

export function detectFileType(content: string): 'project' | 'task' | 'unknown' {
  if (content.includes('## Milestones')) return 'project';
  if (content.includes('## Subtasks') || /^status:/m.test(content)) return 'task';
  if (/^tags:\s*\[.*?\bproject\b.*?\]/m.test(content)) return 'project';
  if (/^tags:\s*\[.*?\btask\b.*?\]/m.test(content)) return 'task';
  return 'unknown';
}
