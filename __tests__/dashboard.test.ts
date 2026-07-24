import { describe, it, expect } from 'vitest';
import { phaseSym, statusSym, milestoneStatusSym, riskStatusSym } from '../src/tui/theme.ts';

describe('phaseSym', () => {
  it('returns open circle for todo phase', () => {
    expect(phaseSym('todo')).toBe('\u25CB');
  });

  it('returns half circle for progress phase', () => {
    expect(phaseSym('progress')).toBe('\u25D0');
  });

  it('returns filled circle for done phase', () => {
    expect(phaseSym('done')).toBe('\u25CF');
  });
});

describe('statusSym', () => {
  it('maps todo status', () => {
    expect(statusSym('todo')).toBe('\u25CB');
  });

  it('maps in-progress status', () => {
    expect(statusSym('in-progress')).toBe('\u25D0');
  });

  it('maps done status', () => {
    expect(statusSym('done')).toBe('\u25CF');
  });
});

describe('milestoneStatusSym', () => {
  it('maps future milestone', () => {
    expect(milestoneStatusSym('future')).toBe('\u25CB');
  });

  it('maps active milestone', () => {
    expect(milestoneStatusSym('active')).toBe('\u25D0');
  });

  it('maps done milestone', () => {
    expect(milestoneStatusSym('done')).toBe('\u25CF');
  });
});

describe('riskStatusSym', () => {
  it('maps open risk', () => {
    expect(riskStatusSym('open')).toBe('\u25CB');
  });

  it('maps progress risk', () => {
    expect(riskStatusSym('progress')).toBe('\u25D0');
  });

  it('maps closed risk', () => {
    expect(riskStatusSym('closed')).toBe('\u25CF');
  });
});
