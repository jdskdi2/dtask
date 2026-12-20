import { describe, it, expect } from 'vitest';
import { isToday, isThisWeek, isLastWeek, isDoneWithinLast7Days, startOfWeek, endOfWeek, startOfLastWeek, endOfLastWeek } from '../src/core/dateUtils.ts';

describe('startOfWeek', () => {
  it('returns Monday for a Wednesday', () => {
    const d = new Date('2026-07-22T12:00:00'); // Wednesday
    const sw = startOfWeek(d);
    expect(sw.getDay()).toBe(1);
    expect(sw.getDate()).toBe(20);
  });

  it('returns Monday for a Monday', () => {
    const d = new Date('2026-07-20T12:00:00');
    const sw = startOfWeek(d);
    expect(sw.getDay()).toBe(1);
    expect(sw.getDate()).toBe(20);
  });

  it('returns previous Monday for Sunday', () => {
    const d = new Date('2026-07-26T12:00:00'); // Sunday
    const sw = startOfWeek(d);
    expect(sw.getDay()).toBe(1);
    expect(sw.getDate()).toBe(20);
  });
});

describe('endOfWeek', () => {
  it('returns Sunday of same week', () => {
    const d = new Date('2026-07-22T12:00:00'); // Wednesday
    const ew = endOfWeek(d);
    expect(ew.getDay()).toBe(0);
    expect(ew.getDate()).toBe(26);
  });
});

describe('isToday', () => {
  it('returns true for a date string that is today', () => {
    const now = new Date();
    const iso = now.toISOString();
    expect(isToday(iso)).toBe(true);
  });

  it('returns false for yesterday', () => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    expect(isToday(d.toISOString())).toBe(false);
  });
});

describe('isThisWeek', () => {
  it('returns true for today', () => {
    expect(isThisWeek(new Date().toISOString())).toBe(true);
  });

  it('returns false for a date last month', () => {
    expect(isThisWeek('2026-01-15T12:00:00.000Z')).toBe(false);
  });
});

describe('isLastWeek', () => {
  it('returns true for a date 7 days ago', () => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    expect(isLastWeek(d.toISOString())).toBe(true);
  });

  it('returns false for a date in the current week', () => {
    expect(isLastWeek(new Date().toISOString())).toBe(false);
  });

  it('returns true for a date inside the previous ISO week', () => {
    const midLastWeek = new Date(startOfLastWeek().getTime() + 2 * 24 * 60 * 60 * 1000);
    expect(isLastWeek(midLastWeek.toISOString())).toBe(true);
  });
});

describe('startOfLastWeek / endOfLastWeek', () => {
  it('returns the previous Monday and the preceding Sunday at end of day', () => {
    const wednesday = new Date('2026-07-22T12:00:00');

    const start = startOfLastWeek(wednesday);
    expect(start.getDay()).toBe(1);
    expect(start.getDate()).toBe(13);
    expect(start.getHours()).toBe(0);

    const end = endOfLastWeek(wednesday);
    expect(end.getDay()).toBe(0);
    expect(end.getDate()).toBe(19);
    expect(end.getHours()).toBe(23);
    expect(end.getMinutes()).toBe(59);
    expect(end.getSeconds()).toBe(59);
    expect(end.getMilliseconds()).toBe(999);
  });
});

describe('isDoneWithinLast7Days (requirements 1.4)', () => {
  const now = new Date('2026-12-20T12:00:00');
  it('includes done tasks completed within 7 days, boundary inclusive', () => {
    expect(isDoneWithinLast7Days({ status: 'done', completedAt: '2026-12-20T09:00:00', modified: '2026-12-20' }, now)).toBe(true);
    expect(isDoneWithinLast7Days({ status: 'done', completedAt: '2026-12-13T12:00:00', modified: '2026-12-13' }, now)).toBe(true);
  });
  it('excludes older done and non-done tasks', () => {
    expect(isDoneWithinLast7Days({ status: 'done', completedAt: '2026-12-13T11:59:59', modified: '2026-12-13' }, now)).toBe(false);
    expect(isDoneWithinLast7Days({ status: 'done', completedAt: '2026-11-01T09:00:00', modified: '2026-11-01' }, now)).toBe(false);
    expect(isDoneWithinLast7Days({ status: 'todo', modified: '2026-12-20' }, now)).toBe(false);
  });
  it('falls back to modified date when completedAt is missing', () => {
    expect(isDoneWithinLast7Days({ status: 'done', modified: '2026-12-18' }, now)).toBe(true);
    expect(isDoneWithinLast7Days({ status: 'done', modified: '2026-12-01' }, now)).toBe(false);
  });
});
