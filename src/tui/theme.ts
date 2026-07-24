export const colors = {
  primary: "#59C2FF",
  secondary: "#CAACFA",
  accent: "#86B300",
  onAccent: "#0A0E14",
  warning: "#FFB454",
  onWarning: "#0A0E14",
  danger: "#F07178",
  onDanger: "#0A0E14",
  text: "#B3B1AD",
  textMuted: "#62656A",
  bg: "#0A0E14",
  bgPanel: "#11151C",
  border: "#2A2F3A",
  selected: "#1B2632",
  statusTodo: "#62656A",
  statusInProgress: "#59C2FF",
  statusDone: "#86B300",
  helpBg: "#11151C",
  searchBg: "#0A0E14",
} as const;

export type TaskStatus = "todo" | "in-progress" | "done";
export type MilestoneStatus = "future" | "active" | "done";
export type RiskStatus = "open" | "progress" | "closed";

export type StatusPhase = "todo" | "progress" | "done";

const TASK_PHASE: Record<TaskStatus, StatusPhase> = {
  "todo": "todo",
  "in-progress": "progress",
  "done": "done",
};

const MILESTONE_PHASE: Record<MilestoneStatus, StatusPhase> = {
  "future": "todo",
  "active": "progress",
  "done": "done",
};

const RISK_PHASE: Record<RiskStatus, StatusPhase> = {
  "open": "todo",
  "progress": "progress",
  "closed": "done",
};

export function phaseColor(phase: StatusPhase): string {
  if (phase === "done") return colors.statusDone;
  if (phase === "progress") return colors.statusInProgress;
  return colors.statusTodo;
}

export function phaseSym(phase: StatusPhase): string {
  if (phase === "done") return '\u25CF';
  if (phase === "progress") return '\u25D0';
  return '\u25CB';
}

export function statusColor(status: TaskStatus): string {
  return phaseColor(TASK_PHASE[status]);
}

export function statusSym(status: TaskStatus): string {
  return phaseSym(TASK_PHASE[status]);
}

export function milestoneStatusColor(status: MilestoneStatus): string {
  return phaseColor(MILESTONE_PHASE[status]);
}

export function milestoneStatusSym(status: MilestoneStatus): string {
  return phaseSym(MILESTONE_PHASE[status]);
}

export function riskStatusColor(status: RiskStatus): string {
  return phaseColor(RISK_PHASE[status]);
}

export function riskStatusSym(status: RiskStatus): string {
  return phaseSym(RISK_PHASE[status]);
}
