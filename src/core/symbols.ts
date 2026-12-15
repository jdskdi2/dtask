import type { TaskStatus, MilestoneStatus, RiskStatus } from './types.ts';

export const SYM_TODO = '\u25CB';
export const SYM_PROGRESS = '\u25D0';
export const SYM_DONE = '\u25CF';
export const SYM_EXPANDED = '\u25BC';
export const SYM_COLLAPSED = '\u25B6';
export const SYM_PR = '\u25C6';

export type StatusPhase = 'todo' | 'progress' | 'done';

const TASK_PHASE: Record<TaskStatus, StatusPhase> = {
  todo: 'todo',
  'in-progress': 'progress',
  done: 'done',
};

const MILESTONE_PHASE: Record<MilestoneStatus, StatusPhase> = {
  future: 'todo',
  active: 'progress',
  done: 'done',
};

const RISK_PHASE: Record<RiskStatus, StatusPhase> = {
  open: 'todo',
  progress: 'progress',
  closed: 'done',
};

export function phaseSym(phase: StatusPhase): string {
  if (phase === 'done') return SYM_DONE;
  if (phase === 'progress') return SYM_PROGRESS;
  return SYM_TODO;
}

export function statusSym(status: TaskStatus): string {
  return phaseSym(TASK_PHASE[status]);
}

export function milestoneStatusSym(status: MilestoneStatus): string {
  return phaseSym(MILESTONE_PHASE[status]);
}

export function riskStatusSym(status: RiskStatus): string {
  return phaseSym(RISK_PHASE[status]);
}
