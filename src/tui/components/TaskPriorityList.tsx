import { Box, Text } from 'ink';
import type { Task } from '../../core/types.ts';
import { colors, statusColor, statusSym as taskStatusSym } from '../theme.ts';

interface TaskPriorityListProps {
  tasks: Task[];
  selectedIdx?: number;
}

const STATUS_RANK: Record<Task['status'], number> = {
  'in-progress': 0,
  todo: 1,
  done: 2,
};

const PRIORITY_RANK: Record<string, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

/**
 * Dashboard order within a section (requirements 1.4): status first
 * (in-progress before todo), then priority (high > medium > low > none),
 * then due date (earliest first, no due date last).
 */
export function compareDashboardTasks(a: Task, b: Task): number {
  const byStatus = STATUS_RANK[a.status] - STATUS_RANK[b.status];
  if (byStatus !== 0) return byStatus;
  const byPriority = (PRIORITY_RANK[a.priority ?? ''] ?? 3) - (PRIORITY_RANK[b.priority ?? ''] ?? 3);
  if (byPriority !== 0) return byPriority;
  if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
  if (a.dueDate && !b.dueDate) return -1;
  if (!a.dueDate && b.dueDate) return 1;
  return 0;
}

export function visibleTasksInOrder(tasks: Task[]): Task[] {
  return tasks.filter((t) => t.status !== 'done').sort(compareDashboardTasks);
}

export function TaskPriorityList({ tasks, selectedIdx }: TaskPriorityListProps) {
  const sorted = visibleTasksInOrder(tasks);

  return (
    <Box flexDirection="column">
      <Text bold color={colors.textMuted}>
        Upcoming / In Progress (by DueDate) ({sorted.length})
      </Text>
      {sorted.length === 0 && (
        <Text color={colors.textMuted}>  No tasks</Text>
      )}
      {sorted.map((t, i) => (
        <Box key={t.id}>
          <Text backgroundColor={i === selectedIdx ? colors.selected : undefined} color={statusColor(t.status)}>
            {' '}{taskStatusSym(t.status)}
          </Text>
          <Text backgroundColor={i === selectedIdx ? colors.selected : undefined} color={colors.text}> {t.title}</Text>
          {t.priority && (
            <Text backgroundColor={i === selectedIdx ? colors.selected : undefined} color={colors.textMuted}> [{t.priority}]</Text>
          )}
          {t.dueDate && (
            <Text backgroundColor={i === selectedIdx ? colors.selected : undefined} color={colors.textMuted}> [{t.dueDate.slice(5)}]</Text>
          )}
        </Box>
      ))}
    </Box>
  );
}
