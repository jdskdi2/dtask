import { describe, it, expect } from 'vitest';
import { fuzzyMatch, fuzzyScore } from '../src/tui/utils/fuzzyMatch.ts';

describe('fuzzyMatch', () => {
  it('exact match returns true', () => {
    expect(fuzzyMatch('hello', 'hello')).toBe(true);
  });

  it('subsequence match returns true', () => {
    expect(fuzzyMatch('hlo', 'hello')).toBe(true);
  });

  it('out of order returns false', () => {
    expect(fuzzyMatch('lh', 'hello')).toBe(false);
  });

  it('empty query returns true', () => {
    expect(fuzzyMatch('', 'hello')).toBe(true);
  });

  it('empty target returns false', () => {
    expect(fuzzyMatch('a', '')).toBe(false);
  });

  it('case insensitive', () => {
    expect(fuzzyMatch('HE', 'hello')).toBe(true);
  });

  it('non-matching chars returns false', () => {
    expect(fuzzyMatch('xyz', 'hello')).toBe(false);
  });

  it('matches with gaps in target', () => {
    expect(fuzzyMatch('abc', 'aXbYc')).toBe(true);
  });
});

describe('fuzzyScore', () => {
  it('returns 0 for non-match', () => {
    expect(fuzzyScore('xyz', 'hello')).toBe(0);
  });

  it('returns 0 for empty target', () => {
    expect(fuzzyScore('a', '')).toBe(0);
  });

  it('returns 1 for empty query', () => {
    expect(fuzzyScore('', 'hello')).toBe(1);
  });

  it('consecutive chars score higher than non-consecutive', () => {
    const consecutive = fuzzyScore('ap', 'app');
    const nonConsecutive = fuzzyScore('ap', 'aXp');
    expect(consecutive).toBeGreaterThan(nonConsecutive);
  });

  it('starting match scores higher', () => {
    const startsEarly = fuzzyScore('he', 'hello');
    const startsLate = fuzzyScore('he', 'xhello');
    expect(startsEarly).toBeGreaterThan(startsLate);
  });

  it('consistent with fuzzyMatch', () => {
    const matched = fuzzyMatch('xyz', 'hello');
    const score = fuzzyScore('xyz', 'hello');
    expect(matched).toBe(score > 0);
  });
});
