export type TaskStatus = 'todo' | 'in-progress' | 'done';
export type TaskPriority = 'high' | 'medium' | 'low';
export type ProjectStatus = 'active' | 'done' | 'archived';
export type MilestoneStatus = 'future' | 'active' | 'done';

export interface InlineSubtask {
  text: string;
  done: boolean;
}

export interface Milestone {
  date: string;
  title: string;
  status: MilestoneStatus;
}

export interface MilestoneChange {
  date: string;
  description: string;
}

export type RiskSeverity = 'high' | 'medium' | 'low';
export type RiskStatus = 'open' | 'progress' | 'closed';

export interface Risk {
  severity: RiskSeverity;
  description: string;
  status: RiskStatus;
}

export interface PreservedMarkdown {
  frontmatter?: string[];
  sections?: string[];
}

export interface Project {
  id: string;
  created: string;
  modified: string;
  tags: string[];
  title: string;
  description: string;
  milestones: Milestone[];
  milestoneChanges: MilestoneChange[];
  risks: Risk[];
  taskIds: string[];
  status?: ProjectStatus;
  github?: string;
  localDir?: string;
  preserved?: PreservedMarkdown;
}

export interface Task {
  id: string;
  created: string;
  modified: string;
  tags: string[];
  title: string;
  description: string;
  status: TaskStatus;
  parent?: string;
  project?: string;
  /**
   * Milestone reference within the owning project (requirements 1.4).
   * Format: `YYYY-MM-DD` (milestone date, unique per project), or
   * `YYYY-MM-DD:title` to disambiguate same-date milestones. Milestones
   * have no id, so a manual title edit can break a `date:title` ref;
   * an unresolvable ref is kept as-is and simply does not link.
   */
  milestone?: string;
  priority?: TaskPriority;
  dueDate?: string;
  completedAt?: string;
  inlineSubtasks: InlineSubtask[];
  fileSubtaskIds: string[];
  preserved?: PreservedMarkdown;
}

export type StoreData = {
  projects: Record<string, Project>;
  tasks: Record<string, Task>;
  projectOrder: string[];
};
