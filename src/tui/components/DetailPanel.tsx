import { Box, Text } from 'ink';
import type { Task } from '../../core/types.ts';
import type { Store } from '../../core/store.ts';

interface DetailPanelProps {
  task: Task;
  store: Store;
}

export default function DetailPanel({ task, store }: DetailPanelProps) {
  const statusSym = task.status === 'done' ? '\u2713' : '\u25CF';
  const statusColor = task.status === 'done' ? '#B8E0C4' : task.status === 'in-progress' ? '#B8D4E8' : '#D0D0D0';

  return (
    <Box flexDirection="column" paddingX={2} paddingY={1} backgroundColor="#FEFCF8">
      <Text bold color="#3A3A4A">{task.title}</Text>

      <Box marginTop={1}>
        <Text color={statusColor}>{statusSym} </Text>
        <Text color={statusColor}>{task.status}</Text>
        <Text color="#8A8A9A">  created: {task.created}</Text>
        <Text color="#8A8A9A">  modified: {task.modified}</Text>
      </Box>

      {task.tags.length > 0 && (
        <Box marginTop={1}>
          {task.tags.filter(t => t !== 'task').map((tag: string) => (
            <Text key={tag} color="#8A8A9A"> [{tag}]</Text>
          ))}
        </Box>
      )}

      {task.parent && (
        <Box marginTop={1}>
          <Text color="#8A8A9A">Parent: </Text>
          <Text color="#B4D8E7">{task.parent}</Text>
        </Box>
      )}

      {task.description && (
        <Box marginTop={1}>
          <Text color="#3A3A4A">{task.description}</Text>
        </Box>
      )}

      {(task.inlineSubtasks.length > 0 || task.fileSubtaskIds.length > 0) && (
        <Box marginTop={1} flexDirection="column">
          <Text bold color="#3A3A4A">Subtasks</Text>
          {task.inlineSubtasks.map((s, i) => (
            <Text key={`i-${i}`} color={s.done ? '#B8E0C4' : '#3A3A4A'}>
              {' '}{s.done ? '\u2713' : '\u25CB'} {s.text}
            </Text>
          ))}
          {task.fileSubtaskIds.map((sid: string) => {
            const child = store.getTask(sid);
            return (
              <Text key={sid} color="#B4D8E7">
                {' '}[{child ? child.title : sid}]
              </Text>
            );
          })}
        </Box>
      )}
    </Box>
  );
}
