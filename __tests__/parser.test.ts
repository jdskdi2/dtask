import { describe, it, expect } from 'vitest';
import { parseProject, parseTask, serializeProject, serializeTask, parseTaskStatus } from '../src/storage/parser.ts';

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
