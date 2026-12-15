import { Box, Text } from 'ink';
import type { Task } from '../../core/types.ts';
import type { Store } from '../../core/store.ts';
import { colors, statusColor as taskStatusColor, statusSym as taskStatusSym } from '../theme.ts';
import { SYM_DONE, SYM_TODO } from '../../core/symbols.ts';

interface DetailPanelProps {
  task: Task;
  store: Store;
}

export function DetailPanel({ task, store }: DetailPanelProps) {
  const statusSym = taskStatusSym(task.status);
  const statusColor = taskStatusColor(task.status);

  return (
    <Box flexDirection="column" paddingX={2} paddingY={1}>
      <Text bold color={colors.text}>{task.title}</Text>

      <Box marginTop={1}>
        <Text color={statusColor}>{statusSym} </Text>
        <Text color={statusColor}>{task.status}</Text>
        <Text color={colors.textMuted}>  created: {task.created}</Text>
        <Text color={colors.textMuted}>  modified: {task.modified}</Text>
      </Box>

      {task.tags.length > 0 && (
        <Box marginTop={1}>
          {task.tags.filter(t => t !== 'task').map((tag: string) => (
            <Text key={tag} color={colors.textMuted}> [{tag}]</Text>
          ))}
        </Box>
      )}

      {task.parent && (
        <Box marginTop={1}>
          <Text color={colors.textMuted}>Parent: </Text>
          <Text color={colors.primary}>{task.parent}</Text>
        </Box>
      )}

      {task.description && (
        <Box marginTop={1}>
          <Text color={colors.text}>{task.description}</Text>
        </Box>
      )}

      {(task.inlineSubtasks.length > 0 || task.fileSubtaskIds.length > 0) && (
        <Box marginTop={1} flexDirection="column">
          <Text bold color={colors.text}>Subtasks</Text>
          {task.inlineSubtasks.map((s, i) => (
            <Text key={`i-${i}`} color={s.done ? colors.statusDone : colors.text}>
              {' '}{s.done ? SYM_DONE : SYM_TODO} {s.text}
            </Text>
          ))}
          {task.fileSubtaskIds.map((sid: string) => {
            const child = store.getTask(sid);
            return (
              <Text key={sid} color={child ? colors.primary : colors.textMuted}>
                {' '}[{child ? child.title : sid}]
              </Text>
            );
          })}
        </Box>
      )}
    </Box>
  );
}
