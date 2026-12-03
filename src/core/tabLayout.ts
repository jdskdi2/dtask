export interface TabSlice {
  indices: number[];
  lastIdx: number;
  labelLenLimit: number;
}

function computeSlice(
  titles: string[],
  offset: number,
  tabArea: number,
  labelLenLimit: number,
): { indices: number[]; lastIdx: number } {
  const indices: number[] = [];
  let used = 0;

  for (let i = offset; i < titles.length; i++) {
    const raw = titles[i];
    if (raw === undefined) break;
    const truncated =
      raw.length > labelLenLimit
        ? raw.slice(0, labelLenLimit - 1) + '\u2026'
        : raw;
    const w = truncated.length + 1;
    if (used + w > tabArea && i > offset) break;
    indices.push(i);
    used += w;
  }

  return {
    indices,
    lastIdx: indices[indices.length - 1] ?? -1,
  };
}

export function calcTabSlice(
  titles: string[],
  offset: number,
  columns: number,
): TabSlice {
  const baseArea = columns - 14;
  const labelLenLimit = Math.max(6, Math.floor(baseArea / 3) - 1);

  const rough = computeSlice(titles, offset, baseArea, labelLenLimit);

  let reserved = 0;
  if (offset > 0) reserved += 2;
  if (rough.lastIdx + 1 < titles.length) reserved += 1;

  let trimmed = computeSlice(titles, offset, baseArea - reserved, labelLenLimit);

  if (!(rough.lastIdx + 1 < titles.length) && (trimmed.lastIdx + 1 < titles.length)) {
    reserved += 1;
    trimmed = computeSlice(titles, offset, baseArea - reserved, labelLenLimit);
  }

  return {
    indices: trimmed.indices,
    lastIdx: trimmed.lastIdx,
    labelLenLimit,
  };
}
