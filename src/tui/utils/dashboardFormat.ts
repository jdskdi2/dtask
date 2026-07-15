import type { Milestone, Risk, TaskStatus } from '../../core/types.ts';

export function milestoneSym(status: 'future' | 'active' | 'done'): string {
  if (status === 'done') return '\u2713';
  if (status === 'active') return '\u25CF';
  return '\u25CB';
}

export function riskSym(status: 'open' | 'progress' | 'closed'): string {
  if (status === 'closed') return '\u2714';
  if (status === 'progress') return '\u25B6';
  return '\u25A1';
}

export function formatMilestoneLine(m: Milestone): string {
  return `  ${milestoneSym(m.status)} ${m.date.slice(5)} ${m.title}`;
}

export function taskStatusSym(status: TaskStatus): string {
  if (status === 'done') return '\u2713';
  if (status === 'in-progress') return '\u25CF';
  return '\u25CB';
}

export function formatRiskLine(r: Risk): string {
  const sev = r.severity.charAt(0).toUpperCase() + r.severity.slice(1);
  return `  ${riskSym(r.status)} ${sev}: ${r.description}`;
}
