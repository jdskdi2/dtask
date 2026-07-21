import { describe, it, expect } from 'vitest';
import { isToday, isThisWeek, isLastWeek, startOfWeek, endOfWeek } from '../src/core/dateUtils.ts';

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
});
