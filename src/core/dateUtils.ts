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

export function isLastWeek(isoString: string): boolean {
  const d = new Date(isoString);
  const sw = startOfLastWeek();
  const ew = endOfLastWeek();
  return d >= sw && d <= ew;
}

export function formatDue(dueDate: string): string {
  return dueDate.slice(5);
}
