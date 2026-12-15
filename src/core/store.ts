import type { Project, Task, TaskStatus, StoreData, MilestoneStatus, Milestone, Risk, RiskSeverity, RiskStatus } from './types.ts';
import { generateId } from '../storage/parser.ts';
import { loadAllFromDisk, writeProjectToDisk, writeTaskToDisk, deleteFileFromDisk } from '../storage/crud.ts';

function today(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function createStore(initial: StoreData) {
  const data: StoreData = initial;

  let version = 0;
  const listeners = new Set<() => void>();

  function emit(): void {
    version++;
    for (const listener of listeners) listener();
  }

  function persistProject(id: string): void {
    const p = data.projects[id];
    if (p) {
      p.modified = today();
      writeProjectToDisk(p);
    }
    emit();
  }

  function persistTask(id: string): void {
    const t = data.tasks[id];
    if (t) {
      t.modified = today();
      writeTaskToDisk(t);
    }
    emit();
  }

  function clearLinksToDeletedTasks(deletedIds: ReadonlySet<string>): void {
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
      if (changed) persistTask(task.id);
    }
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
      persistProject(id);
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
      clearLinksToDeletedTasks(deletedTaskIds);
      emit();
    },

    addMilestone(projectId: string, date: string, title: string): MilestoneStatus | undefined {
      const p = data.projects[projectId];
      if (!p) return undefined;
      p.milestones.push({ date, title, status: 'future' });
      persistProject(projectId);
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
      persistProject(projectId);
    },

    addRisk(projectId: string, severity: RiskSeverity, description: string, status: RiskStatus = 'open'): Risk | undefined {
      const p = data.projects[projectId];
      if (!p) return undefined;
      const risk: Risk = { severity, description, status };
      p.risks.push(risk);
      persistProject(projectId);
      return risk;
    },

    removeRisk(projectId: string, index: number): void {
      const p = data.projects[projectId];
      if (!p || index < 0 || index >= p.risks.length) return;
      p.risks.splice(index, 1);
      persistProject(projectId);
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

    createTask(projectId: string, title: string, description?: string): Task {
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
        dueDate: undefined,
        completedAt: undefined,
        inlineSubtasks: [],
        fileSubtaskIds: [],
        project: projectId,
      };
      data.tasks[id] = task;

      const p = data.projects[projectId];
      if (p) {
        p.taskIds.push(id);
        persistProject(projectId);
      }

      persistTask(id);
      return task;
    },

    updateTaskStatus(id: string, status: TaskStatus): void {
      const t = data.tasks[id];
      if (!t) return;
      t.status = status;
      t.completedAt = status === 'done' ? new Date().toISOString() : undefined;
      persistTask(id);
    },

    cycleTaskStatus(id: string): TaskStatus {
      const t = data.tasks[id];
      if (!t) return 'todo';
      const cycle: TaskStatus[] = ['todo', 'in-progress', 'done'];
      const idx = cycle.indexOf(t.status);
      const next = cycle[(idx + 1) % 3] as TaskStatus;
      t.status = next;
      t.completedAt = next === 'done' ? new Date().toISOString() : undefined;
      persistTask(id);
      return next;
    },

    deleteTask(id: string): void {
      const t = data.tasks[id];
      if (!t) return;
      if (t.project) {
        const p = data.projects[t.project];
        if (p) {
          p.taskIds = p.taskIds.filter(tid => tid !== id);
          persistProject(p.id);
        }
      }
      delete data.tasks[id];
      deleteFileFromDisk(id);
      clearLinksToDeletedTasks(new Set([id]));
      emit();
    },

    addInlineSubtask(taskId: string, text: string): void {
      const t = data.tasks[taskId];
      if (!t) return;
      t.inlineSubtasks.push({ text, done: false });
      persistTask(taskId);
    },

    toggleInlineSubtask(taskId: string, index: number): void {
      const t = data.tasks[taskId];
      if (!t || !t.inlineSubtasks[index]) return;
      const subtask = t.inlineSubtasks[index] as { text: string; done: boolean };
      subtask.done = !subtask.done;
      persistTask(taskId);
    },

    addFileSubtask(taskId: string, subtaskId: string): void {
      const t = data.tasks[taskId];
      if (!t) return;
      const child = data.tasks[subtaskId];
      if (child && child.parent && child.parent !== taskId) {
        const oldParent = data.tasks[child.parent];
        if (oldParent) {
          oldParent.fileSubtaskIds = oldParent.fileSubtaskIds.filter(sid => sid !== subtaskId);
          persistTask(oldParent.id);
        }
      }
      if (!t.fileSubtaskIds.includes(subtaskId)) {
        t.fileSubtaskIds.push(subtaskId);
        persistTask(taskId);
      }
      if (child) {
        child.parent = taskId;
        persistTask(subtaskId);
      }
    },

    updateTaskTitle(id: string, title: string): void {
      const t = data.tasks[id];
      if (!t) return;
      t.title = title;
      persistTask(id);
    },

    updateTaskDescription(id: string, description: string): void {
      const t = data.tasks[id];
      if (!t) return;
      t.description = description;
      persistTask(id);
    },

    refreshFromDisk(): void {
      const { projects, tasks } = loadAllFromDisk();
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

    createProjectFromDir(): void {
      const { projects, tasks } = loadAllFromDisk();
      for (const p of projects) {
        if (!data.projects[p.id]) {
          data.projects[p.id] = p;
          data.projectOrder.push(p.id);
        }
      }
      for (const t of tasks) {
        if (!data.tasks[t.id]) {
          data.tasks[t.id] = t;
        }
      }
      emit();
    },
  };
}

export type Store = ReturnType<typeof createStore>;

let instance: Store | undefined;

export function getStore(): Store {
  if (!instance) {
    const { projects, tasks } = loadAllFromDisk();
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
    instance = createStore(data);
  }
  return instance;
}

export function resetStore(): void {
  instance = undefined;
}
