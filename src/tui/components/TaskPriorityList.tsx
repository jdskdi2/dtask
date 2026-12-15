import { Box, Text } from 'ink';
import type { Task } from '../../core/types.ts';
import { colors, statusColor, statusSym as taskStatusSym } from '../theme.ts';

interface TaskPriorityListProps {
  tasks: Task[];
  selectedIdx?: number;
}

export function visibleTasksInOrder(tasks: Task[]): Task[] {
  const filtered = tasks.filter((t) => t.status !== 'done');

  return [...filtered].sort((a, b) => {
    if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
    if (a.dueDate && !b.dueDate) return -1;
    if (!a.dueDate && b.dueDate) return 1;
    return 0;
  });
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
          {t.dueDate && (
            <Text backgroundColor={i === selectedIdx ? colors.selected : undefined} color={colors.textMuted}> [{t.dueDate.slice(5)}]</Text>
          )}
        </Box>
      ))}
    </Box>
  );
}
