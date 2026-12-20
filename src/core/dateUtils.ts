export function isValidDateString(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= (daysInMonth[month - 1] ?? 0);
}

export function startOfWeek(date: Date = new Date()): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function endOfWeek(date: Date = new Date()): Date {
  const d = startOfWeek(date);
  d.setDate(d.getDate() + 6);
  d.setHours(23, 59, 59, 999);
  return d;
}

export function startOfLastWeek(date: Date = new Date()): Date {
  const d = startOfWeek(date);
  d.setDate(d.getDate() - 7);
  return d;
}

export function endOfLastWeek(date: Date = new Date()): Date {
  const d = startOfWeek(date);
  d.setDate(d.getDate() - 1);
  d.setHours(23, 59, 59, 999);
  return d;
}

export function isToday(isoString: string): boolean {
  const d = new Date(isoString);
  const now = new Date();
  return d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
}

export function isThisWeek(isoString: string): boolean {
  const d = new Date(isoString);
  const sw = startOfWeek();
  const ew = endOfWeek();
  return d >= sw && d <= ew;
}

/**
 * Done display policy (requirements 1.4): Dashboard shows done tasks only
 * for the last 7 days; older done tasks appear only in Explorer. The
 * reference date is completedAt, falling back to modified (date only)
 * for done tasks recorded before completedAt existed.
 */
export function isDoneWithinLast7Days(
  task: { status: string; completedAt?: string; modified: string },
  now: Date = new Date(),
): boolean {
  if (task.status !== 'done') return false;
  const ref = task.completedAt ? new Date(task.completedAt) : new Date(`${task.modified}T23:59:59`);
  if (Number.isNaN(ref.getTime())) return false;
  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - 7);
  return ref >= cutoff;
}

export function isLastWeek(isoString: string): boolean {
  const d = new Date(isoString);
  const sw = startOfLastWeek();
  const ew = endOfLastWeek();
  return d >= sw && d <= ew;
}
