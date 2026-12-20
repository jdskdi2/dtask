import type { Project, ProjectStatus, Task, TaskPriority, TaskStatus, StoreData, MilestoneStatus, Milestone, Risk, RiskSeverity, RiskStatus } from './types.ts';
import { generateId, type ParseError } from '../storage/parser.ts';
import { loadAllFromDisk, writeProjectToDisk, writeTaskToDisk, deleteFileFromDisk, externalChangeError } from '../storage/crud.ts';

function today(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}


/**
 * Milestone reference resolution (requirements 1.4). A task's `milestone`
 * frontmatter is `YYYY-MM-DD` or `YYYY-MM-DD:title` within its project.
 * Exactly one matching milestone resolves; zero is not-found, more than
 * one (same date, no title given) is ambiguous.
 */
export type MilestoneRefResolution =
  | { status: 'ok'; index: number }
  | { status: 'not-found' }
  | { status: 'ambiguous' };

export function resolveMilestoneRef(project: Project, ref: string): MilestoneRefResolution {
  const match = /^(\d{4}-\d{2}-\d{2})(?::(.*))?$/.exec(ref.trim());
  if (!match) return { status: 'not-found' };
  const date = match[1] as string;
  const title = match[2]?.trim() || undefined;
  const indexes = project.milestones
    .map((m, index) => ({ m, index }))
    .filter(({ m }) => m.date === date && (title === undefined || m.title === title))
    .map(({ index }) => index);
  if (indexes.length === 0) return { status: 'not-found' };
  if (indexes.length > 1) return { status: 'ambiguous' };
  return { status: 'ok', index: indexes[0] as number };
}

function createStore(initial: StoreData, initialErrors: ParseError[] = []) {
  const data: StoreData = initial;
  let loadErrors: ParseError[] = [...initialErrors];
  let saveError: string | undefined;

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

  /**
   * Preflight concurrent-edit check (requirements 1.4): if any file in
   * this commit changed on disk since load, write nothing, record the
   * error for the status bar / CLI, and emit so the UI shows it. The
   * in-memory change stays until refreshFromDisk reloads from disk.
   */
  function commit(
    projectIds: readonly string[],
    taskIds: readonly string[],
    renameTaskIds: ReadonlySet<string> = new Set(),
  ): void {
    for (const id of [...projectIds, ...taskIds]) {
      const error = externalChangeError(id);
      if (error) {
        saveError = error;
        emit();
        return;
      }
    }
    saveError = undefined;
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


  function linkedTasks(project: Project, milestoneIndex: number): Task[] {
    return project.taskIds
      .map(id => data.tasks[id])
      .filter((t): t is Task => Boolean(t))
      .filter(t => {
        if (!t.milestone) return false;
        const resolved = resolveMilestoneRef(project, t.milestone);
        return resolved.status === 'ok' && resolved.index === milestoneIndex;
      });
  }

  /**
   * Auto completion (requirements 1.4): when at least one task links to a
   * milestone and all linked tasks are done, the milestone becomes done;
   * when a linked task is not done and the milestone is done, it returns
   * to active. With no linked tasks the status is left alone.
   *
   * Only called from linked-task state/link changes, never from manual
   * milestone updates, so a manual override stands until the next
   * linked-task change. Returns true when the project changed.
   */
  function syncMilestoneAutoStatus(project: Project, milestoneIndex: number): boolean {
    const milestone = project.milestones[milestoneIndex];
    if (!milestone) return false;
    const linked = linkedTasks(project, milestoneIndex);
    if (linked.length === 0) return false;
    const allDone = linked.every(t => t.status === 'done');
    if (allDone && milestone.status !== 'done') {
      project.milestoneChanges.push({
        date: today(),
        description: `${milestone.title}이(가) 연결된 task 전부 완료로 ${milestone.status}에서 done으로 자동 변경됨`,
      });
      milestone.status = 'done';
      return true;
    }
    if (!allDone && milestone.status === 'done') {
      project.milestoneChanges.push({
        date: today(),
        description: `${milestone.title}이(가) 연결된 task 미완료로 done에서 active로 자동 변경됨`,
      });
      milestone.status = 'active';
      return true;
    }
    return false;
  }

  /** Sync the milestone a task currently links to; returns project id if changed. */
  function syncTaskMilestone(task: Task): string[] {
    if (!task.project || !task.milestone) return [];
    const project = data.projects[task.project];
    if (!project) return [];
    const resolved = resolveMilestoneRef(project, task.milestone);
    if (resolved.status !== 'ok') return [];
    return syncMilestoneAutoStatus(project, resolved.index) ? [project.id] : [];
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

    /** Last refused write (concurrent edit), for status bar / CLI. */
    getSaveError(): string | undefined {
      return saveError;
    },

    getProjects(): Project[] {
      return data.projectOrder.map(id => data.projects[id]).filter(Boolean) as Project[];
    },

    getProject(id: string): Project | undefined {
      return data.projects[id];
    },

    createProject(title: string, description: string, status?: ProjectStatus): Project {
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
        status: status || undefined,
      };
      data.projects[id] = project;
      data.projectOrder.push(id);
      commit([id], []);
      return project;
    },

    /** Set project status (requirements 1.4). Archived hides on Dashboard. */
    setProjectStatus(id: string, status: ProjectStatus): Project | undefined {
      const p = data.projects[id];
      if (!p) return undefined;
      p.status = status;
      commit([id], []);
      return p;
    },

    deleteProject(id: string): void {
      const p = data.projects[id];
      if (!p) return;
      for (const entityId of [id, ...p.taskIds]) {
        const error = externalChangeError(entityId);
        if (error) { saveError = error; emit(); return; }
      }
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
      // Keep task-milestone links pointing at this milestone: rewrite refs
      // that resolved to it from the old date to the new date, preserving
      // any `:title` suffix. If another milestone already has the new
      // date, date-only refs become ambiguous and stop resolving until
      // disambiguated with `date:title` (documented limitation).
      const changedTaskIds: string[] = [];
      for (const taskId of p.taskIds) {
        const task = data.tasks[taskId];
        if (!task?.milestone) continue;
        const refMatch = /^(\d{4}-\d{2}-\d{2})(:.*)?$/.exec(task.milestone);
        if (!refMatch || refMatch[1] !== oldDate) continue;
        const suffix = refMatch[2] ?? '';
        if (suffix && suffix.slice(1).trim() !== milestone.title) continue;
        if (!suffix) {
          const sameDate = p.milestones.filter(m => m.date === oldDate);
          if (sameDate.length > 1) continue;
        }
        task.milestone = `${date}${suffix}`;
        changedTaskIds.push(task.id);
      }
      commit([projectId], changedTaskIds);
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

    updateRiskStatus(projectId: string, index: number, status: RiskStatus): Risk | undefined {
      const p = data.projects[projectId];
      const risk = p?.risks[index];
      if (!p || !risk) return undefined;
      risk.status = status;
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

    createTask(projectId: string, title: string, description?: string, dueDate?: string, milestone?: string, priority?: TaskPriority): Task {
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
        milestone: milestone || undefined,
        priority: priority || undefined,
        inlineSubtasks: [],
        fileSubtaskIds: [],
        project: projectId,
      };
      data.tasks[id] = task;

      const p = data.projects[projectId];
      if (p) p.taskIds.push(id);

      // A new (not-done) linked task can revert an auto-done milestone.
      const changedProjects = syncTaskMilestone(task);
      commit([...new Set([...(p ? [projectId] : []), ...changedProjects])], [id]);
      return task;
    },

    updateTaskStatus(id: string, status: TaskStatus): void {
      const t = data.tasks[id];
      if (!t) return;
      t.status = status;
      t.completedAt = status === 'done' ? new Date().toISOString() : undefined;
      commit(syncTaskMilestone(t), [id]);
    },

    cycleTaskStatus(id: string): TaskStatus {
      const t = data.tasks[id];
      if (!t) return 'todo';
      const cycle: TaskStatus[] = ['todo', 'in-progress', 'done'];
      const idx = cycle.indexOf(t.status);
      const next = cycle[(idx + 1) % 3] as TaskStatus;
      t.status = next;
      t.completedAt = next === 'done' ? new Date().toISOString() : undefined;
      commit(syncTaskMilestone(t), [id]);
      return next;
    },

    deleteTask(id: string): void {
      const t = data.tasks[id];
      if (!t) return;
      for (const entityId of [id, ...(t.project ? [t.project] : [])]) {
        const error = externalChangeError(entityId);
        if (error) { saveError = error; emit(); return; }
      }
      const deletedProject = t.project ? data.projects[t.project] : undefined;
      const deletedRef = t.milestone;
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
      // Removing the last not-done linked task can auto-complete.
      if (deletedProject && deletedRef) {
        const resolved = resolveMilestoneRef(deletedProject, deletedRef);
        if (resolved.status === 'ok') syncMilestoneAutoStatus(deletedProject, resolved.index);
      }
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

      const oldProject = t.project ? data.projects[t.project] : undefined;
      const oldRef = t.milestone;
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
      // A milestone ref only means something inside its own project:
      // moving to a different project (or orphan) unlinks it. The old
      // milestone then re-syncs from its remaining linked tasks.
      if (t.project !== oldProject?.id && oldRef) {
        delete t.milestone;
        if (oldProject) {
          const resolved = resolveMilestoneRef(oldProject, oldRef);
          if (resolved.status === 'ok') syncMilestoneAutoStatus(oldProject, resolved.index);
        }
      }
      // Projects commit before the task so the target folder exists when
      // the task file moves into it.
      commit(affectedProjectIds, [id]);
      return t;
    },

    /**
     * Link a task to a milestone in its project, or unlink with undefined
     * (requirements 1.4). Validates before mutating; returns undefined
     * when the task is missing/orphan or the ref does not resolve to
     * exactly one milestone.
     */
    linkTaskMilestone(id: string, ref: string | undefined): Task | undefined {
      const t = data.tasks[id];
      if (!t || !t.project) return undefined;
      const project = data.projects[t.project];
      if (!project) return undefined;
      let newIndex: number | undefined;
      if (ref !== undefined) {
        const resolved = resolveMilestoneRef(project, ref);
        if (resolved.status !== 'ok') return undefined;
        newIndex = resolved.index;
      }
      const oldRef = t.milestone;
      if (ref === undefined) {
        delete t.milestone;
      } else {
        t.milestone = ref;
      }
      // Sync both the milestone it left and the one it joined.
      if (oldRef) {
        const resolved = resolveMilestoneRef(project, oldRef);
        if (resolved.status === 'ok') syncMilestoneAutoStatus(project, resolved.index);
      }
      if (newIndex !== undefined) syncMilestoneAutoStatus(project, newIndex);
      commit([project.id], [id]);
      return t;
    },

    /** Set or clear (undefined) a task priority (requirements 1.4). */
    setTaskPriority(id: string, priority: TaskPriority | undefined): Task | undefined {
      const t = data.tasks[id];
      if (!t) return undefined;
      if (priority === undefined) {
        delete t.priority;
      } else {
        t.priority = priority;
      }
      commit([], [id]);
      return t;
    },

    updateTaskDescription(id: string, description: string): void {
      const t = data.tasks[id];
      if (!t) return;
      t.description = description;
      commit([], [id]);
    },

    refreshFromDisk(): void {
      saveError = undefined;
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
