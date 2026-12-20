import { Box, Text } from 'ink';
import type { Task } from '../../core/types.ts';
import { colors, statusColor, statusSym as taskStatusSym } from '../theme.ts';
import { isToday, isThisWeek, isLastWeek } from '../../core/dateUtils.ts';
import { compareDashboardTasks } from './TaskPriorityList.tsx';

interface TaskPeriodSectionsProps {
  tasks: Task[];
}

interface PeriodSection {
  label: string;
  filter: (t: Task) => boolean;
}

const sections: PeriodSection[] = [
  {
    label: 'Today',
    filter: (t) => {
      if (t.status === 'in-progress') return true;
      if (t.status === 'done' && t.completedAt && isToday(t.completedAt)) return true;
      return false;
    },
  },
  {
    label: 'This Week',
    filter: (t) => {
      if (t.status === 'in-progress') return true;
      if (t.status === 'done' && t.completedAt && isThisWeek(t.completedAt)) return true;
      if (t.dueDate && isThisWeek(t.dueDate)) return true;
      return false;
    },
  },
  {
    label: 'Last Week',
    filter: (t) => {
      if (t.status !== 'done') return false;
      if (!t.completedAt) return false;
      return isLastWeek(t.completedAt);
    },
  },
];

export function TaskPeriodSections({ tasks }: TaskPeriodSectionsProps) {
  return (
    <Box flexDirection="column">
      {sections.map((s) => {
        const filtered = tasks.filter(s.filter).sort(compareDashboardTasks);
        return (
          <Box key={s.label} flexDirection="column">
            <Text bold color={colors.textMuted}>
              {s.label} ({filtered.length})
            </Text>
            {filtered.length === 0 && (
              <Text color={colors.textMuted}>  No tasks</Text>
            )}
            {filtered.map((t) => (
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
      })}
    </Box>
  );
}
