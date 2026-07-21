import { Box, Text } from 'ink';
import type { Task } from '../../core/types.ts';
import { taskStatusSym } from '../utils/dashboardFormat.ts';
import { colors, statusColor } from '../theme.ts';

interface TaskPriorityListProps {
  tasks: Task[];
}

export function TaskPriorityList({ tasks }: TaskPriorityListProps) {
  const filtered = tasks.filter((t) => t.status !== 'done');

  const sorted = [...filtered].sort((a, b) => {
    if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
    if (a.dueDate && !b.dueDate) return -1;
    if (!a.dueDate && b.dueDate) return 1;
    return 0;
  });

  return (
    <Box flexDirection="column">
      <Text bold color={colors.textMuted}>
        Upcoming / In Progress (by DueDate) ({sorted.length})
      </Text>
      {sorted.length === 0 && (
        <Text color={colors.textMuted}>  No tasks</Text>
      )}
      {sorted.map((t) => (
        <Box key={t.id}>
          <Text color={statusColor(t.status)}>
            {' '}{taskStatusSym(t.status)}
          </Text>
          <Text color={colors.text}> {t.title}</Text>
          {t.dueDate && (
            <Text color={colors.textMuted}> [{t.dueDate.slice(5)}]</Text>
          )}
        </Box>
      ))}
    </Box>
  );
}
