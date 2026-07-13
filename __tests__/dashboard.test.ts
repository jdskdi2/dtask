import { describe, it, expect } from 'vitest';
import type { Project, Milestone, Risk } from '../src/core/types.ts';
import { formatProjectSummary, formatMilestoneLine, formatRiskLine } from '../src/tui/utils/dashboardFormat.ts';

describe('formatProjectSummary', () => {
  const baseProject = (overrides: Partial<Project>): Project => ({
    id: 'proj-test',
    created: '2026-07-01',
    modified: '2026-07-01',
    tags: ['project'],
    title: 'TestProject',
    description: '',
    milestones: [],
    milestoneChanges: [],
    risks: [],
    taskIds: [],
    ...overrides,
  });

  it('shows project name with empty symbols when no milestones or risks', () => {
    const result = formatProjectSummary([baseProject({ title: 'Alpha' })]);
    expect(result).toBe('Alpha ');
  });

  it('shows milestone status symbols for first 3 milestones', () => {
    const p = baseProject({
      title: 'Alpha',
      milestones: [
        { date: '2026-07-01', title: 'm1', status: 'done' },
        { date: '2026-07-15', title: 'm2', status: 'active' },
        { date: '2026-08-01', title: 'm3', status: 'future' },
      ],
    });
    const result = formatProjectSummary([p]);
    expect(result).toContain('\u2713');
    expect(result).toContain('\u25CF');
    expect(result).toContain('\u25CB');
    expect(result).toMatch(/Alpha/);
  });

  it('shows risk dot when project has risks', () => {
    const p = baseProject({
      title: 'Alpha',
      risks: [{ severity: 'high', description: 'API dep', status: 'open' }],
    });
    const result = formatProjectSummary([p]);
    expect(result).toContain('\u25CF');
  });

  it('separates projects with pipe', () => {
    const p1 = baseProject({ title: 'Alpha' });
    const p2 = baseProject({ title: 'Beta' });
    const result = formatProjectSummary([p1, p2]);
    expect(result).toBe('Alpha  \u2502 Beta ');
  });

  it('handles empty project list', () => {
    expect(formatProjectSummary([])).toBe('');
  });
});

describe('formatMilestoneLine', () => {
  it('formats future milestone', () => {
    const m: Milestone = { date: '2026-07-15', title: 'Catalog', status: 'future' };
    expect(formatMilestoneLine(m)).toBe('  \u25CB 07-15 Catalog');
  });

  it('formats active milestone', () => {
    const m: Milestone = { date: '2026-08-01', title: 'Launch', status: 'active' };
    expect(formatMilestoneLine(m)).toBe('  \u25CF 08-01 Launch');
  });

  it('formats done milestone', () => {
    const m: Milestone = { date: '2026-06-01', title: 'Kickoff', status: 'done' };
    expect(formatMilestoneLine(m)).toBe('  \u2713 06-01 Kickoff');
  });
});

describe('formatRiskLine', () => {
  it('formats open risk', () => {
    const r: Risk = { severity: 'high', description: 'API dep', status: 'open' };
    expect(formatRiskLine(r)).toBe('  \u25A1 High: API dep');
  });

  it('formats progress risk', () => {
    const r: Risk = { severity: 'medium', description: 'Resources', status: 'progress' };
    expect(formatRiskLine(r)).toBe('  \u25B6 Medium: Resources');
  });

  it('formats closed risk', () => {
    const r: Risk = { severity: 'low', description: 'UI polish', status: 'closed' };
    expect(formatRiskLine(r)).toBe('  \u2714 Low: UI polish');
  });
});
