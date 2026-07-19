import type { Milestone, Risk, TaskStatus } from '../../core/types.ts';
import type { StatusPhase } from '../theme.ts';

export function phaseSym(phase: StatusPhase): string {
  if (phase === 'done') return '\u25CF';
  if (phase === 'progress') return '\u25D0';
  return '\u25CB';
}

export function taskStatusSym(status: TaskStatus): string {
  if (status === 'done') return '\u25CF';
  if (status === 'in-progress') return '\u25D0';
  return '\u25CB';
}

export function milestoneSym(status: 'future' | 'active' | 'done'): string {
  if (status === 'done') return '\u25CF';
  if (status === 'active') return '\u25D0';
  return '\u25CB';
}

export function riskSym(status: 'open' | 'progress' | 'closed'): string {
  if (status === 'closed') return '\u25CF';
  if (status === 'progress') return '\u25D0';
  return '\u25CB';
}

export function formatMilestoneLine(m: Milestone): string {
  return `  ${milestoneSym(m.status)} ${m.date.slice(5)} ${m.title}`;
}

export function formatRiskLine(r: Risk): string {
  const sev = r.severity.charAt(0).toUpperCase() + r.severity.slice(1);
  return `  ${riskSym(r.status)} ${sev}: ${r.description}`;
}
