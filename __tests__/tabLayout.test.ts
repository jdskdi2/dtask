import { describe, it, expect } from 'vitest';
import { calcTabSlice } from '../src/core/tabLayout.ts';

describe('calcTabSlice', () => {
  it('shows all tabs when they fit', () => {
    const result = calcTabSlice(['A', 'B', 'C'], 0, 100);
    expect(result.indices).toEqual([0, 1, 2]);
    expect(result.lastIdx).toBe(2);
  });

  it('shows subset when width is limited', () => {
    const result = calcTabSlice(['Recipe Manager', 'Clothing Storer', 'Third'], 0, 25);
    expect(result.indices).toEqual([0]);
    expect(result.lastIdx).toBe(0);
  });

  it('starts from given offset', () => {
    const titles = ['A', 'B', 'C', 'D', 'E'];
    const result = calcTabSlice(titles, 2, 100);
    expect(result.indices).toEqual([2, 3, 4]);
    expect(result.lastIdx).toBe(4);
  });

  it('returns empty for empty titles', () => {
    const result = calcTabSlice([], 0, 80);
    expect(result.indices).toEqual([]);
    expect(result.lastIdx).toBe(-1);
  });

  it('shows at least one tab even in very narrow width', () => {
    const result = calcTabSlice(['HelloWorld'], 0, 20);
    expect(result.indices).toEqual([0]);
    expect(result.lastIdx).toBe(0);
  });

  it('does not advance offset when all tabs fit', () => {
    expect(calcTabSlice(['A', 'B'], 0, 80).lastIdx).toBe(1);
    expect(calcTabSlice(['A', 'B'], 0, 80).indices).toEqual([0, 1]);
  });

  it('reports lastIdx correctly after offset shift', () => {
    const titles = ['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon'];
    const r1 = calcTabSlice(titles, 0, 40);
    // should show at least one tab; if all 5 don't fit, lastIdx < 4
    expect(r1.lastIdx).toBeLessThan(4);
    expect(r1.indices.length).toBeGreaterThanOrEqual(1);

    // after shifting offset past first group
    const nextOffset = r1.lastIdx;
    if (nextOffset < 4) {
      const r2 = calcTabSlice(titles, nextOffset, 40);
      expect(r2.indices.length).toBeGreaterThanOrEqual(1);
      expect(r2.lastIdx).toBeGreaterThanOrEqual(nextOffset);
    }
  });

  it('truncates long labels so more tabs fit in the same width', () => {
    const titles = [
      'A very long dashboard tab title',
      'Another extremely long tab title',
      'Third very long tab title',
      'Fourth long tab title',
    ];
    const result = calcTabSlice(titles, 0, 40);

    expect(result.indices).toEqual([0, 1, 2]);
    expect(result.labelLenLimit).toBe(7);
  });

  it('reserves space for the left arrow when starting from a non-zero offset', () => {
    const titles = ['One', 'Two', 'Three', 'Four', 'Five'];
    const fromStart = calcTabSlice(titles, 0, 40);
    const shifted = calcTabSlice(titles, 2, 40);

    expect(shifted.indices[0]).toBe(2);
    expect(shifted.indices.length).toBeGreaterThanOrEqual(1);
    expect(shifted.indices.length).toBeLessThanOrEqual(fromStart.indices.length);
  });

  it('reserves an extra column for the more arrow when trimming drops the last tab', () => {
    const result = calcTabSlice(['X', 'AAAA', 'BBBB', 'CCCCC'], 1, 30);

    expect(result.indices).toEqual([1, 2]);
    expect(result.labelLenLimit).toBe(6);
  });
});
