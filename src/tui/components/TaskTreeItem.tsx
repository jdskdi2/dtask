import { Text } from 'ink';
import type { Task } from '../../core/types.ts';
import { colors, statusColor as taskStatusColor } from '../theme.ts';
import { taskStatusSym } from '../utils/dashboardFormat.ts';

interface TaskTreeItemProps {
  task: Task;
  depth: number;
  selected: boolean;
}

export function TaskTreeItem({ task, depth, selected }: TaskTreeItemProps) {
  const indent = '  '.repeat(depth);
  const sym = taskStatusSym(task.status);
  const color = taskStatusColor(task.status);
  const bg = selected ? colors.selected : undefined;
  const tags = task.tags.length > 0 ? ` [${task.tags.filter(t => t !== 'task').join(', ')}]` : '';

  return (
    <Text backgroundColor={bg} color={colors.text}>
      {indent}<Text color={color}>{sym}</Text> {task.title}{tags}
    </Text>
  );
}
