export function fuzzyMatch(query: string, target: string): boolean {
  if (!query) return true;
  if (!target) return false;

  const q = query.toLowerCase();
  const t = target.toLowerCase();
  let qi = 0;

  for (let ti = 0; ti < t.length && qi < q.length; ti++) {
    if (t[ti] === q[qi]) {
      qi++;
    }
  }

  return qi === q.length;
}

export function fuzzyScore(query: string, target: string): number {
  if (!query) return 1;
  if (!target) return 0;
  if (!fuzzyMatch(query, target)) return 0;

  const q = query.toLowerCase();
  const t = target.toLowerCase();
  let score = 0;
  let qi = 0;
  let consecutive = 0;

  for (let ti = 0; ti < t.length && qi < q.length; ti++) {
    if (t[ti] === q[qi]) {
      consecutive++;
      score += 10 + consecutive * 5;
      if (ti === 0) score += 20;
      qi++;
    } else {
      consecutive = 0;
    }
  }

  return score;
}
