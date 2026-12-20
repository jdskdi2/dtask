import type { Project, Task, TaskStatus, StoreData, MilestoneStatus, Milestone, Risk, RiskSeverity, RiskStatus } from './types.ts';
import { generateId, type ParseError } from '../storage/parser.ts';
import { loadAllFromDisk, writeProjectToDisk, writeTaskToDisk, deleteFileFromDisk } from '../storage/crud.ts';

function today(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function createStore(initial: StoreData, initialErrors: ParseError[] = []) {
  const data: StoreData = initial;
  let loadErrors: ParseError[] = [...initialErrors];

  let version = 0;
  const listeners = new Set<() => void>();

  function emit(): void {
    version++;
    for (const listener of listeners) listener();
  }

  function writeProject(id: string): void {
    const p = data.projects[id];
    if (!p) return;
    p.modified = today();
    writeProjectToDisk(p);
  }

  function writeTask(id: string, renameFile = false): void {
    const t = data.tasks[id];
    if (!t) return;
    t.modified = today();
    writeTaskToDisk(t, { renameFile });
  }

  function commit(
    projectIds: readonly string[],
    taskIds: readonly string[],
    renameTaskIds: ReadonlySet<string> = new Set(),
  ): void {
    const writtenProjects = new Set<string>();
    for (const id of projectIds) {
      if (writtenProjects.has(id)) continue;
      writtenProjects.add(id);
      writeProject(id);
    }
    const writtenTasks = new Set<string>();
    for (const id of taskIds) {
      if (writtenTasks.has(id)) continue;
      writtenTasks.add(id);
      writeTask(id, renameTaskIds.has(id));
    }
    emit();
  }

  function clearLinksToDeletedTasks(deletedIds: ReadonlySet<string>): string[] {
    const changedTaskIds: string[] = [];
    for (const task of Object.values(data.tasks)) {
      let changed = false;
      if (task.parent && deletedIds.has(task.parent)) {
        delete task.parent;
        changed = true;
      }
      const remaining = task.fileSubtaskIds.filter(id => !deletedIds.has(id));
      if (remaining.length !== task.fileSubtaskIds.length) {
        task.fileSubtaskIds = remaining;
        changed = true;
      }
      if (changed) changedTaskIds.push(task.id);
    }
    return changedTaskIds;
  }

  return {
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },

    getVersion(): number {
      return version;
    },

    getData(): StoreData {
      return data;
    },

    getLoadErrors(): ParseError[] {
      return [...loadErrors];
    },

    getProjects(): Project[] {
      return data.projectOrder.map(id => data.projects[id]).filter(Boolean) as Project[];
    },

    getProject(id: string): Project | undefined {
      return data.projects[id];
    },

    createProject(title: string, description: string): Project {
      const id = generateId('proj');
      const now = today();
      const project: Project = {
        id,
        created: now,
        modified: now,
        tags: ['project'],
        title,
        description,
        milestones: [],
        milestoneChanges: [],
        risks: [],
        taskIds: [],
      };
      data.projects[id] = project;
      data.projectOrder.push(id);
      commit([id], []);
      return project;
    },

    deleteProject(id: string): void {
      const p = data.projects[id];
      if (!p) return;
      const deletedTaskIds = new Set(p.taskIds);
      for (const taskId of deletedTaskIds) {
        delete data.tasks[taskId];
        deleteFileFromDisk(taskId);
      }
      delete data.projects[id];
      data.projectOrder = data.projectOrder.filter(pid => pid !== id);
      deleteFileFromDisk(id);
      const changedTaskIds = clearLinksToDeletedTasks(deletedTaskIds);
      commit([], changedTaskIds);
    },

    addMilestone(projectId: string, date: string, title: string): MilestoneStatus | undefined {
      const p = data.projects[projectId];
      if (!p) return undefined;
      p.milestones.push({ date, title, status: 'future' });
      commit([projectId], []);
      return 'future';
    },

    updateMilestoneStatus(projectId: string, index: number, status: MilestoneStatus): void {
      const p = data.projects[projectId];
      if (!p || !p.milestones[index]) return;
      const old = p.milestones[index] as Milestone;
      if (old.status !== status) {
        p.milestoneChanges.push({
          date: today(),
          description: `${old.title}이(가) ${old.status}에서 ${status}로 변경됨`,
        });
      }
      old.status = status;
      commit([projectId], []);
    },

    updateMilestoneDate(projectId: string, index: number, date: string, reason: string): boolean {
      const p = data.projects[projectId];
      if (!p || !p.milestones[index]) return false;
      const milestone = p.milestones[index] as Milestone;
      if (milestone.date === date) return true;
      const oldDate = milestone.date;
      milestone.date = date;
      p.milestoneChanges.push({
        date: today(),
        description: `${milestone.title} 일정이 ${oldDate}에서 ${date}로 변경됨 (사유: ${reason})`,
      });
      commit([projectId], []);
      return true;
    },

    addRisk(projectId: string, severity: RiskSeverity, description: string, status: RiskStatus = 'open'): Risk | undefined {
      const p = data.projects[projectId];
      if (!p) return undefined;
      const risk: Risk = { severity, description, status };
      p.risks.push(risk);
      commit([projectId], []);
      return risk;
    },

    removeRisk(projectId: string, index: number): void {
      const p = data.projects[projectId];
      if (!p || index < 0 || index >= p.risks.length) return;
      p.risks.splice(index, 1);
      commit([projectId], []);
    },

    getTasks(projectId?: string): Task[] {
      if (projectId) {
        const p = data.projects[projectId];
        if (!p) return [];
        return p.taskIds.map(id => data.tasks[id]).filter(Boolean) as Task[];
      }
      return Object.values(data.tasks).filter(Boolean) as Task[];
    },

    getTask(id: string): Task | undefined {
      return data.tasks[id];
    },

    createTask(projectId: string, title: string, description?: string, dueDate?: string): Task {
      const id = generateId('task');
      const now = today();
      const task: Task = {
        id,
        created: now,
        modified: now,
        tags: ['task'],
        title,
        description: description || '',
        status: 'todo',
        dueDate: dueDate || undefined,
        completedAt: undefined,
        inlineSubtasks: [],
        fileSubtaskIds: [],
        project: projectId,
      };
      data.tasks[id] = task;

      const p = data.projects[projectId];
      if (p) p.taskIds.push(id);

      commit(p ? [projectId] : [], [id]);
      return task;
    },

    updateTaskStatus(id: string, status: TaskStatus): void {
      const t = data.tasks[id];
      if (!t) return;
      t.status = status;
      t.completedAt = status === 'done' ? new Date().toISOString() : undefined;
      commit([], [id]);
    },

    cycleTaskStatus(id: string): TaskStatus {
      const t = data.tasks[id];
      if (!t) return 'todo';
      const cycle: TaskStatus[] = ['todo', 'in-progress', 'done'];
      const idx = cycle.indexOf(t.status);
      const next = cycle[(idx + 1) % 3] as TaskStatus;
      t.status = next;
      t.completedAt = next === 'done' ? new Date().toISOString() : undefined;
      commit([], [id]);
      return next;
    },

    deleteTask(id: string): void {
      const t = data.tasks[id];
      if (!t) return;
      let projectId: string | undefined;
      if (t.project) {
        const p = data.projects[t.project];
        if (p) {
          p.taskIds = p.taskIds.filter(tid => tid !== id);
          projectId = p.id;
        }
      }
      delete data.tasks[id];
      deleteFileFromDisk(id);
      const changedTaskIds = clearLinksToDeletedTasks(new Set([id]));
      commit(projectId ? [projectId] : [], changedTaskIds);
    },

    addInlineSubtask(taskId: string, text: string): void {
      const t = data.tasks[taskId];
      if (!t) return;
      t.inlineSubtasks.push({ text, done: false });
      commit([], [taskId]);
    },

    toggleInlineSubtask(taskId: string, index: number): void {
      const t = data.tasks[taskId];
      if (!t || !t.inlineSubtasks[index]) return;
      const subtask = t.inlineSubtasks[index] as { text: string; done: boolean };
      subtask.done = !subtask.done;
      commit([], [taskId]);
    },

    addFileSubtask(taskId: string, subtaskId: string): void {
      const t = data.tasks[taskId];
      if (!t) return;
      const child = data.tasks[subtaskId];
      const affected: string[] = [];
      if (child && child.parent && child.parent !== taskId) {
        const oldParent = data.tasks[child.parent];
        if (oldParent) {
          oldParent.fileSubtaskIds = oldParent.fileSubtaskIds.filter(sid => sid !== subtaskId);
          affected.push(oldParent.id);
        }
      }
      if (!t.fileSubtaskIds.includes(subtaskId)) {
        t.fileSubtaskIds.push(subtaskId);
        affected.push(taskId);
      }
      if (child) {
        child.parent = taskId;
        affected.push(subtaskId);
      }
      if (affected.length > 0) commit([], affected);
    },

    updateTaskTitle(id: string, title: string): void {
      const t = data.tasks[id];
      if (!t) return;
      t.title = title;
      // Title changed through the app: filename slug follows (FR-33).
      // Id and [[wikilinks]] stay stable.
      commit([], [id], new Set([id]));
    },

    /**
     * Move a task to another project, or to orphan when projectId is
     * undefined (FR-33). Validates before mutating so a bad id leaves
     * every file untouched. Returns undefined when task/target missing.
     */
    moveTask(id: string, projectId: string | undefined): Task | undefined {
      const t = data.tasks[id];
      if (!t) return undefined;
      const target = projectId ? data.projects[projectId] : undefined;
      if (projectId && !target) return undefined;

      const affectedProjectIds: string[] = [];
      for (const p of Object.values(data.projects)) {
        if (p.taskIds.includes(id)) {
          p.taskIds = p.taskIds.filter(tid => tid !== id);
          affectedProjectIds.push(p.id);
        }
      }
      if (target) {
        target.taskIds.push(id);
        if (!affectedProjectIds.includes(target.id)) affectedProjectIds.push(target.id);
        t.project = target.id;
      } else {
        delete t.project;
      }
      // Projects commit before the task so the target folder exists when
      // the task file moves into it.
      commit(affectedProjectIds, [id]);
      return t;
    },

    updateTaskDescription(id: string, description: string): void {
      const t = data.tasks[id];
      if (!t) return;
      t.description = description;
      commit([], [id]);
    },

    refreshFromDisk(): void {
      const { projects, tasks, errors } = loadAllFromDisk();
      loadErrors = errors;
      data.projects = {};
      data.tasks = {};
      data.projectOrder = [];
      for (const p of projects) {
        data.projects[p.id] = p;
        data.projectOrder.push(p.id);
      }
      for (const t of tasks) {
        data.tasks[t.id] = t;
      }
      emit();
    },

  };
}

export type Store = ReturnType<typeof createStore>;

let instance: Store | undefined;

export function getStore(): Store {
  if (!instance) {
    const { projects, tasks, errors } = loadAllFromDisk();
    const data: StoreData = {
      projects: {},
      tasks: {},
      projectOrder: [],
    };
    for (const p of projects) {
      data.projects[p.id] = p;
      data.projectOrder.push(p.id);
    }
    for (const t of tasks) {
      data.tasks[t.id] = t;
    }
    instance = createStore(data, errors);
  }
  return instance;
}

export function resetStore(): void {
  instance = undefined;
}
