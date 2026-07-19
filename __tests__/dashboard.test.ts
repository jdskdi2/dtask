import { describe, it, expect } from 'vitest';
import type { Milestone, Risk } from '../src/core/types.ts';
import { formatMilestoneLine, formatRiskLine } from '../src/tui/utils/dashboardFormat.ts';

describe('formatMilestoneLine', () => {
  it('formats future milestone', () => {
    const m: Milestone = { date: '2026-07-15', title: 'Catalog', status: 'future' };
    expect(formatMilestoneLine(m)).toBe('  \u25CB 07-15 Catalog');
  });

  it('formats active milestone', () => {
    const m: Milestone = { date: '2026-08-01', title: 'Launch', status: 'active' };
    expect(formatMilestoneLine(m)).toBe('  \u25D0 08-01 Launch');
  });

  it('formats done milestone', () => {
    const m: Milestone = { date: '2026-06-01', title: 'Kickoff', status: 'done' };
    expect(formatMilestoneLine(m)).toBe('  \u25CF 06-01 Kickoff');
  });
});

describe('formatRiskLine', () => {
  it('formats open risk', () => {
    const r: Risk = { severity: 'high', description: 'API dep', status: 'open' };
    expect(formatRiskLine(r)).toBe('  \u25CB High: API dep');
  });

  it('formats progress risk', () => {
    const r: Risk = { severity: 'medium', description: 'Resources', status: 'progress' };
    expect(formatRiskLine(r)).toBe('  \u25D0 Medium: Resources');
  });

  it('formats closed risk', () => {
    const r: Risk = { severity: 'low', description: 'UI polish', status: 'closed' };
    expect(formatRiskLine(r)).toBe('  \u25CF Low: UI polish');
  });
});
