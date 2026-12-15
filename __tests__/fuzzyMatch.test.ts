import { describe, it, expect } from 'vitest';
import { fuzzyMatch } from '../src/tui/utils/fuzzyMatch.ts';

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
