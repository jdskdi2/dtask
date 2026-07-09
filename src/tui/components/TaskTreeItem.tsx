import { Text } from 'ink';
import type { Task } from '../../core/types.ts';

interface TaskTreeItemProps {
  task: Task;
  depth: number;
  selected: boolean;
}

export default function TaskTreeItem({ task, depth, selected }: TaskTreeItemProps) {
  const indent = '  '.repeat(depth);
  const sym = task.status === 'done' ? '\u2713' : '\u25CF';
  const bg = selected ? '#C8DFE8' : undefined;
  const tags = task.tags.length > 0 ? ` [${task.tags.filter(t => t !== 'task').join(', ')}]` : '';

  return (
    <Text backgroundColor={bg} color="#3A3A4A">
      {indent}{sym} {task.title}{tags}
    </Text>
  );
}
