import { describe, it, expect, vi, afterEach } from 'vitest';
import { parseProject, parseTask, serializeProject, serializeTask, parseTaskStatus, detectFileType, generateId } from '../src/storage/parser.ts';
import type { Project, Task } from '../src/core/types.ts';

const SAMPLE_PROJECT = `---
id: proj-test
created: 2026-07-08
modified: 2026-07-08
tags: [project, test]
---

# Test Project

## Description
A test project

## Milestones
- [ ] 2026-07-15: Setup
- [x] 2026-07-01: Kickoff

## Tasks
- [[task-test-1]]
`;

const SAMPLE_TASK = `---
id: task-test-1
created: 2026-07-08
modified: 2026-07-09
status: in-progress
tags: [task, feature]
project: proj-test
---

# Test Task

## Description
A test task

## Subtasks
- [x] Subtask done
- [ ] Subtask pending
`;

const SAMPLE_TASK_NO_PROJECT = `---
id: task-no-proj
created: 2026-07-08
modified: 2026-07-09
status: todo
tags: [task]
---

# Orphan Task

## Description
No project assigned
`;

describe('parseProject', () => {
  it('parses a valid project file', () => {
    const result = parseProject(SAMPLE_PROJECT, 'proj-test');
    expect(result.errors).toHaveLength(0);
    expect(result.project).toBeDefined();
    expect(result.project!.id).toBe('proj-test');
    expect(result.project!.title).toBe('Test Project');
    expect(result.project!.description).toBe('A test project');
    expect(result.project!.milestones).toHaveLength(2);
    expect(result.project!.milestones[0]!.status).toBe('future');
    expect(result.project!.milestones[1]!.status).toBe('done');
    expect(result.project!.taskIds).toEqual(['task-test-1']);
  });

  it('returns error for missing frontmatter', () => {
    const result = parseProject('no frontmatter', 'bad-file');
    expect(result.errors).toHaveLength(1);
    expect(result.project).toBeUndefined();
  });
});

describe('parseTask', () => {
  it('parses a valid task file', () => {
    const result = parseTask(SAMPLE_TASK, 'task-test-1');
    expect(result.errors).toHaveLength(0);
    expect(result.task).toBeDefined();
    expect(result.task!.id).toBe('task-test-1');
    expect(result.task!.status).toBe('in-progress');
    expect(result.task!.project).toBe('proj-test');
    expect(result.task!.inlineSubtasks).toHaveLength(2);
    expect(result.task!.inlineSubtasks[0]!.done).toBe(true);
    expect(result.task!.inlineSubtasks[1]!.done).toBe(false);
  });

  it('parses project field from frontmatter', () => {
    const result = parseTask(SAMPLE_TASK, 'task-test-1');
    expect(result.task!.project).toBe('proj-test');
  });

  it('parses task without project field', () => {
    const result = parseTask(SAMPLE_TASK_NO_PROJECT, 'task-no-proj');
    expect(result.task!.project).toBeUndefined();
  });
});

describe('parseTaskStatus', () => {
  it('parses valid status strings', () => {
    expect(parseTaskStatus('todo')).toBe('todo');
    expect(parseTaskStatus('in-progress')).toBe('in-progress');
    expect(parseTaskStatus('in_progress')).toBe('in-progress');
    expect(parseTaskStatus('done')).toBe('done');
  });

  it('defaults to todo for invalid input', () => {
    expect(parseTaskStatus('invalid')).toBe('todo');
    expect(parseTaskStatus('')).toBe('todo');
    expect(parseTaskStatus(undefined)).toBe('todo');
  });
});

describe('serializeProject', () => {
  it('round-trips project data', () => {
    const parsed = parseProject(SAMPLE_PROJECT, 'proj-test');
    const serialized = serializeProject(parsed.project!);
    const reparsed = parseProject(serialized, 'proj-test');
    expect(reparsed.project!.id).toBe(parsed.project!.id);
    expect(reparsed.project!.title).toBe(parsed.project!.title);
    expect(reparsed.project!.milestones).toHaveLength(parsed.project!.milestones.length);
  });
});

describe('serializeTask', () => {
  it('round-trips task data', () => {
    const parsed = parseTask(SAMPLE_TASK, 'task-test-1');
    const serialized = serializeTask(parsed.task!);
    const reparsed = parseTask(serialized, 'task-test-1');
    expect(reparsed.task!.id).toBe(parsed.task!.id);
    expect(reparsed.task!.status).toBe(parsed.task!.status);
    expect(reparsed.task!.project).toBe(parsed.task!.project);
    expect(reparsed.task!.inlineSubtasks).toHaveLength(parsed.task!.inlineSubtasks.length);
  });

  it('serializes project field in frontmatter', () => {
    const parsed = parseTask(SAMPLE_TASK, 'task-test-1');
    const serialized = serializeTask(parsed.task!);
    expect(serialized).toContain('project: proj-test');
  });

  it('omits project field when undefined', () => {
    const task = parseTask(SAMPLE_TASK_NO_PROJECT, 'task-no-proj').task!;
    const serialized = serializeTask(task);
    expect(serialized).not.toContain('project:');
  });

  it('parses dueDate from frontmatter', () => {
    const content = SAMPLE_TASK.replace('---', '---\ndueDate: 2026-08-01');
    const result = parseTask(content, 'task-test-1');
    expect(result.task!.dueDate).toBe('2026-08-01');
  });

  it('parses completedAt from frontmatter', () => {
    const content = SAMPLE_TASK.replace('---', '---\ncompletedAt: 2026-07-10T14:00:00.000Z');
    const result = parseTask(content, 'task-test-1');
    expect(result.task!.completedAt).toBe('2026-07-10T14:00:00.000Z');
  });

  it('serializes dueDate in frontmatter', () => {
    const task = parseTask(SAMPLE_TASK, 'task-test-1').task!;
    task.dueDate = '2026-08-15';
    const serialized = serializeTask(task);
    expect(serialized).toContain('dueDate: 2026-08-15');
  });

  it('serializes completedAt in frontmatter', () => {
    const task = parseTask(SAMPLE_TASK, 'task-test-1').task!;
    task.completedAt = '2026-07-10T14:00:00.000Z';
    const serialized = serializeTask(task);
    expect(serialized).toContain('completedAt: 2026-07-10T14:00:00.000Z');
  });

  it('omits dueDate and completedAt when undefined', () => {
    const task = parseTask(SAMPLE_TASK, 'task-test-1').task!;
    const serialized = serializeTask(task);
    expect(serialized).not.toContain('dueDate:');
    expect(serialized).not.toContain('completedAt:');
  });

  it('round-trips dueDate and completedAt', () => {
    const task = parseTask(SAMPLE_TASK, 'task-test-1').task!;
    task.dueDate = '2026-09-01';
    task.completedAt = '2026-09-01T10:00:00.000Z';
    const serialized = serializeTask(task);
    const reparsed = parseTask(serialized, 'task-test-1');
    expect(reparsed.task!.dueDate).toBe('2026-09-01');
    expect(reparsed.task!.completedAt).toBe('2026-09-01T10:00:00.000Z');
  });
});

describe('parseProject boundaries', () => {
  it('falls back to the file id, today and empty collections for empty frontmatter', () => {
    const result = parseProject('---\n\n---\n', 'proj-fallback');
    expect(result.errors).toHaveLength(0);

    const project = result.project!;
    expect(project.id).toBe('proj-fallback');
    expect(project.title).toBe('proj-fallback');
    expect(project.created).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(project.modified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(project.tags).toEqual([]);
    expect(project.description).toBe('');
    expect(project.milestones).toEqual([]);
    expect(project.milestoneChanges).toEqual([]);
    expect(project.risks).toEqual([]);
    expect(project.taskIds).toEqual([]);
    expect(project.github).toBeUndefined();
    expect(project.localDir).toBeUndefined();
  });

  it('parses active milestones, change history, mixed-case risks and task links', () => {
    const content = `---
id: proj-edge
tags: [project, alpha]
---

# Edge

## Description
desc

## Milestones
- [ ] 2026-07-15: Setup
- [>] 2026-07-20: Rolling out
- [x] 2026-07-25: Finished

## Milestone Changes
- 2026-07-18: Setup delayed by two days

## Risk
- [ ] HIGH: API dependency
- [p] medium: Designer
- [x] Low: CI speed

## Tasks
- [[task-1]]
- [[task-2]]
`;
    const project = parseProject(content, 'proj-edge').project!;

    expect(project.milestones.map(milestone => milestone.status)).toEqual(['future', 'active', 'done']);
    expect(project.milestoneChanges).toEqual([
      { date: '2026-07-18', description: 'Setup delayed by two days' },
    ]);
    expect(project.risks).toEqual([
      { severity: 'high', description: 'API dependency', status: 'open' },
      { severity: 'medium', description: 'Designer', status: 'progress' },
      { severity: 'low', description: 'CI speed', status: 'closed' },
    ]);
    expect(project.taskIds).toEqual(['task-1', 'task-2']);
  });

  it('parses github and localDir from frontmatter', () => {
    const content = SAMPLE_PROJECT.replace(
      'tags: [project, test]',
      'tags: [project, test]\ngithub: acme/web\nlocalDir: /work/web',
    );
    const project = parseProject(content, 'proj-test').project!;

    expect(project.github).toBe('acme/web');
    expect(project.localDir).toBe('/work/web');
  });

  it('reports the given file id when frontmatter is missing', () => {
    const result = parseProject('# broken', 'proj-broken');

    expect(result.errors).toEqual([{ file: 'proj-broken', message: 'no frontmatter found' }]);
    expect(result.project).toBeUndefined();
  });
});

describe('parseTask boundaries', () => {
  it('parses parent, file subtasks and inline checklists as distinct fields', () => {
    const content = `---
id: task-child
status: todo
parent: task-parent
project: proj-a
tags: [task]
---

# Child

## Description
desc

## Subtasks
- [x] Inline done
- [ ] Inline open
- [[task-grandchild]]
`;
    const task = parseTask(content, 'task-child').task!;

    expect(task.parent).toBe('task-parent');
    expect(task.project).toBe('proj-a');
    expect(task.inlineSubtasks).toEqual([
      { text: 'Inline done', done: true },
      { text: 'Inline open', done: false },
    ]);
    expect(task.fileSubtaskIds).toEqual(['task-grandchild']);
  });

  it('treats an uppercase X as done and defaults frontmatter fields', () => {
    const result = parseTask('---\n\n---\n\n# Real Title\n\n## Subtasks\n- [X] Upper done\n', 'task-fallback');
    expect(result.errors).toHaveLength(0);

    const task = result.task!;
    expect(task.id).toBe('task-fallback');
    expect(task.title).toBe('Real Title');
    expect(task.status).toBe('todo');
    expect(task.created).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(task.parent).toBeUndefined();
    expect(task.project).toBeUndefined();
    expect(task.inlineSubtasks).toEqual([{ text: 'Upper done', done: true }]);
  });

  it('reports the given file id when frontmatter is missing', () => {
    const result = parseTask('no frontmatter', 'task-broken');

    expect(result.errors).toEqual([{ file: 'task-broken', message: 'no frontmatter found' }]);
    expect(result.task).toBeUndefined();
  });
});

describe('parseTaskStatus normalization', () => {
  it('trims whitespace and lowercases statuses', () => {
    expect(parseTaskStatus('  DONE  ')).toBe('done');
    expect(parseTaskStatus(' In_Progress ')).toBe('in-progress');
    expect(parseTaskStatus('  ')).toBe('todo');
  });
});

describe('serialize structure', () => {
  it('writes all project sections and round-trips them', () => {
    const project: Project = {
      id: 'proj-full',
      created: '2026-01-01',
      modified: '2026-01-02',
      tags: ['project', 'web'],
      title: 'Full',
      description: 'About',
      milestones: [{ date: '2026-02-01', title: 'Active', status: 'active' }],
      milestoneChanges: [{ date: '2026-01-05', description: 'moved' }],
      risks: [{ severity: 'medium', description: 'Risky', status: 'progress' }],
      taskIds: ['task-1'],
      github: 'acme/repo',
      localDir: '/tmp/repo',
    };

    const text = serializeProject(project);
    expect(text).toContain('github: acme/repo');
    expect(text).toContain('localDir: /tmp/repo');
    expect(text).toContain('- [>] 2026-02-01: Active');
    expect(text).toContain('## Milestone Changes');
    expect(text).toContain('- 2026-01-05: moved');
    expect(text).toContain('- [p] Medium: Risky');
    expect(text).toContain('- [[task-1]]');
    expect(parseProject(text, 'proj-full').project).toEqual(project);
  });

  it('writes parent, project, dates and subtasks and round-trips them', () => {
    const task: Task = {
      id: 'task-full',
      created: '2026-01-01',
      modified: '2026-01-02',
      tags: ['task', 'web'],
      title: 'Full task',
      description: 'Details',
      status: 'done',
      parent: 'task-parent',
      project: 'proj-a',
      dueDate: '2026-04-01',
      completedAt: '2026-01-03T10:00:00.000Z',
      inlineSubtasks: [{ text: 'Done', done: true }],
      fileSubtaskIds: ['task-child'],
    };

    const text = serializeTask(task);
    expect(text).toContain('status: done');
    expect(text).toContain('parent: task-parent');
    expect(text).toContain('project: proj-a');
    expect(text).toContain('dueDate: 2026-04-01');
    expect(text).toContain('completedAt: 2026-01-03T10:00:00.000Z');
    expect(text).toContain('- [x] Done');
    expect(text).toContain('- [[task-child]]');
    expect(parseTask(text, 'task-full').task).toEqual(task);
  });

  it('omits optional frontmatter fields and empty body sections', () => {
    const project: Project = makeMinimalProject();
    const task: Task = makeMinimalTask();

    const projectText = serializeProject(project);
    expect(projectText).not.toContain('github:');
    expect(projectText).not.toContain('localDir:');
    expect(projectText).not.toContain('## Milestones');
    expect(projectText).not.toContain('## Milestone Changes');
    expect(projectText).not.toContain('## Risk');
    expect(projectText).not.toContain('## Tasks');

    const taskText = serializeTask(task);
    expect(taskText).not.toContain('parent:');
    expect(taskText).not.toContain('project:');
    expect(taskText).not.toContain('dueDate:');
    expect(taskText).not.toContain('completedAt:');
    expect(taskText).not.toContain('## Subtasks');
  });
});

describe('detectFileType', () => {
  it('classifies section markers before frontmatter tags', () => {
    expect(detectFileType('## Milestones\n- [ ] 2026-01-01: x')).toBe('project');
    expect(detectFileType('## Subtasks\n- [ ] thing')).toBe('task');
    expect(detectFileType('status: todo')).toBe('task');
    expect(detectFileType('tags: [task]\n## Milestones')).toBe('project');
  });

  it('falls back to tags and returns unknown when nothing matches', () => {
    expect(detectFileType('tags: [project, web]')).toBe('project');
    expect(detectFileType('tags: [task, web]')).toBe('task');
    expect(detectFileType('tags: [web]\n# Plain')).toBe('unknown');
  });
});

describe('generateId', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('prefixes a random suffix and defaults to item', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const suffix = (0.5).toString(36).substring(2, 8);

    expect(generateId('proj')).toBe(`proj-${suffix}`);
    expect(generateId()).toBe(`item-${suffix}`);
  });
});

describe('round-trip preservation', () => {
  it('preserves unknown project frontmatter and sections verbatim', () => {
    const content = `---
id: proj-obsidian
created: 2026-01-01
modified: 2026-01-02
tags: [project]
aliases:
  - roadmap
cssclasses: [wide]
---
# Obsidian Project

## Description
Known description

## Notes
Loose note

- [ ] 2026-09-09: not a milestone
- 2026-09-10: not a change
- [ ] High: not a risk
- [[ghost-task]]

## Milestones
- [ ] 2026-02-01: Ship
- [x] 2026-01-15: Plan
`;

    const parsed = parseProject(content, 'proj-obsidian').project!;
    expect(parsed.description).toBe('Known description');
    expect(parsed.milestones).toEqual([
      { date: '2026-02-01', title: 'Ship', status: 'future' },
      { date: '2026-01-15', title: 'Plan', status: 'done' },
    ]);
    expect(parsed.milestoneChanges).toEqual([]);
    expect(parsed.risks).toEqual([]);
    expect(parsed.taskIds).toEqual([]);
    expect(parsed.preserved).toEqual({
      frontmatter: ['aliases:', '  - roadmap', 'cssclasses: [wide]'],
      sections: [
        '## Notes\nLoose note\n\n- [ ] 2026-09-09: not a milestone\n- 2026-09-10: not a change\n- [ ] High: not a risk\n- [[ghost-task]]',
      ],
    });

    const serialized = serializeProject(parsed);
    expect(serialized).toContain('aliases:\n  - roadmap\ncssclasses: [wide]');
    expect(serialized).toContain('## Notes\nLoose note');
    const reparsed = parseProject(serialized, 'proj-obsidian').project!;
    expect(reparsed).toEqual(parsed);
    expect(serializeProject(reparsed)).toBe(serialized);
  });

  it('preserves unknown task content and does not parse it as subtasks', () => {
    const content = `---
id: task-obsidian
created: 2026-01-01
modified: 2026-01-02
status: in-progress
tags: [task]
aliases: [keep-me]
---
# Obsidian Task

## Notes
- [x] fake inline
- [[fake-child]]

## Description
Known task description

## Subtasks
- [ ] Real inline
- [[real-child]]
`;

    const parsed = parseTask(content, 'task-obsidian').task!;
    expect(parsed.description).toBe('Known task description');
    expect(parsed.inlineSubtasks).toEqual([{ text: 'Real inline', done: false }]);
    expect(parsed.fileSubtaskIds).toEqual(['real-child']);
    expect(parsed.preserved).toEqual({
      frontmatter: ['aliases: [keep-me]'],
      sections: ['## Notes\n- [x] fake inline\n- [[fake-child]]'],
    });
    expect(parseTask(content.replace(/\n/g, '\r\n'), 'task-obsidian')).toEqual({ task: parsed, errors: [] });

    const serialized = serializeTask(parsed);
    expect(serialized).toContain('aliases: [keep-me]');
    expect(serialized).toContain('## Notes\n- [x] fake inline\n- [[fake-child]]');
    const reparsed = parseTask(serialized, 'task-obsidian').task!;
    expect(reparsed).toEqual(parsed);
    expect(serializeTask(reparsed)).toBe(serialized);
  });

  it('scopes known section patterns to their own sections', () => {
    const task = parseTask(
      '---\nid: task-scope\nstatus: todo\ntags: [task]\n---\n\n# Scope\n\n## Description\n- [ ] not subtask\n- [[not-link]]\n\n## Subtasks\n- [x] Real\n',
      'task-scope',
    ).task!;
    expect(task.inlineSubtasks).toEqual([{ text: 'Real', done: true }]);
    expect(task.fileSubtaskIds).toEqual([]);

    const project = parseProject(
      '---\nid: proj-scope\ntags: [project]\n---\n\n# Scope\n\n## Description\n- [ ] 2026-01-01: fake milestone\n- [ ] High: fake risk\n- [[fake-task]]\n\n## Milestones\n- [ ] 2026-02-01: Real\n',
      'proj-scope',
    ).project!;
    expect(project.milestones).toEqual([{ date: '2026-02-01', title: 'Real', status: 'future' }]);
    expect(project.risks).toEqual([]);
    expect(project.taskIds).toEqual([]);
  });

  it('parses CRLF and CR files the same as LF', () => {
    const lfProject = parseProject(SAMPLE_PROJECT, 'proj-test').project!;
    const crlfProject = parseProject(SAMPLE_PROJECT.replace(/\n/g, '\r\n'), 'proj-test');
    const crProject = parseProject(SAMPLE_PROJECT.replace(/\n/g, '\r'), 'proj-test');
    expect(crlfProject.errors).toEqual([]);
    expect(crlfProject.project).toEqual(lfProject);
    expect(crProject.project).toEqual(lfProject);
    expect(serializeProject(crlfProject.project!)).toBe(serializeProject(lfProject));

    const lfTask = parseTask(SAMPLE_TASK, 'task-test-1').task!;
    const crlfTask = parseTask(SAMPLE_TASK.replace(/\n/g, '\r\n'), 'task-test-1');
    const crTask = parseTask(SAMPLE_TASK.replace(/\n/g, '\r'), 'task-test-1');
    expect(crlfTask.errors).toEqual([]);
    expect(crlfTask.task).toEqual(lfTask);
    expect(crTask.task).toEqual(lfTask);
    expect(detectFileType(SAMPLE_PROJECT.replace(/\n/g, '\r\n'))).toBe('project');
    expect(detectFileType(SAMPLE_TASK.replace(/\n/g, '\r\n'))).toBe('task');
  });
});

function makeMinimalProject(): Project {
  return {
    id: 'proj-min',
    created: '2026-01-01',
    modified: '2026-01-01',
    tags: ['project'],
    title: 'Minimal',
    description: '',
    milestones: [],
    milestoneChanges: [],
    risks: [],
    taskIds: [],
  };
}

function makeMinimalTask(): Task {
  return {
    id: 'task-min',
    created: '2026-01-01',
    modified: '2026-01-01',
    tags: ['task'],
    title: 'Minimal',
    description: '',
    status: 'todo',
    inlineSubtasks: [],
    fileSubtaskIds: [],
  };
}

describe('task milestone ref round-trip (requirements 1.4)', () => {
  it('parses and serializes the milestone frontmatter field', () => {
    const task = { ...makeMinimalTask(), milestone: '2026-12-31' };
    const raw = serializeTask(task);
    expect(raw).toContain('milestone: 2026-12-31');
    const parsed = parseTask(raw, task.id).task!;
    expect(parsed.milestone).toBe('2026-12-31');
    expect(parsed.preserved).toBeUndefined();
  });

  it('keeps an unknown milestone ref as-is without crashing', () => {
    const raw = serializeTask({ ...makeMinimalTask(), milestone: '2099-01-01:없는 마일스톤' });
    const parsed = parseTask(raw, 'task-min');
    expect(parsed.errors).toEqual([]);
    expect(parsed.task!.milestone).toBe('2099-01-01:없는 마일스톤');
    expect(serializeTask(parsed.task!)).toContain('milestone: 2099-01-01:없는 마일스톤');
  });

  it('omits the field when unlinked', () => {
    expect(serializeTask(makeMinimalTask())).not.toMatch(/^milestone:/m);
  });
});

describe('task priority round-trip (requirements 1.4)', () => {
  it('parses and serializes the priority frontmatter field', () => {
    const task = { ...makeMinimalTask(), priority: 'high' as const };
    const raw = serializeTask(task);
    expect(raw).toContain('priority: high');
    const parsed = parseTask(raw, task.id).task!;
    expect(parsed.priority).toBe('high');
    expect(parsed.preserved).toBeUndefined();
  });

  it('omits the field when unset and ignores invalid values', () => {
    expect(serializeTask(makeMinimalTask())).not.toMatch(/^priority:/m);
    const raw = serializeTask(makeMinimalTask()).replace('status: todo', 'status: todo\npriority: urgent');
    expect(parseTask(raw, 'task-min').task!.priority).toBeUndefined();
  });
});

describe('project status round-trip (requirements 1.4)', () => {
  it('parses and serializes the status frontmatter field', () => {
    const project = { ...makeMinimalProject(), status: 'archived' as const };
    const raw = serializeProject(project);
    expect(raw).toContain('status: archived');
    const parsed = parseProject(raw, project.id).project!;
    expect(parsed.status).toBe('archived');
    expect(parsed.preserved).toBeUndefined();
    expect(detectFileType(raw)).toBe('project');
  });

  it('omits the field when unset and ignores invalid values', () => {
    expect(serializeProject(makeMinimalProject())).not.toMatch(/^status:/m);
    const raw = serializeProject(makeMinimalProject()).replace('tags: [project]', 'tags: [project]\nstatus: paused');
    expect(parseProject(raw, 'proj-min').project!.status).toBeUndefined();
  });

  it('still detects a done task as a task, not a project', () => {
    const raw = serializeTask({ ...makeMinimalTask(), status: 'done' as const });
    expect(detectFileType(raw)).toBe('task');
  });
});
