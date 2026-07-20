import { useState } from 'react';
import { Box, Text, useInput, useStdout } from 'ink';
import type { Task, TaskStatus } from '../../core/types.ts';
import type { Store } from '../../core/store.ts';
import { ProjectMilestonesRisks } from '../components/ProjectDetail.tsx';
import { colors, statusColor as taskStatusColor } from '../theme.ts';
import { taskStatusSym } from '../utils/dashboardFormat.ts';

interface DashboardProps {
  onError: (msg: string) => void;
  store: Store;
  onSelectProject?: (projectId: string) => void;
}

export function Dashboard({ onError: _onError, store, onSelectProject }: DashboardProps) {
  const [focusIdx, setFocusIdx] = useState(0);
  const { stdout } = useStdout();

  const projects = store.getProjects();
  const allTasks = store.getTasks();
  const inProgress = allTasks.filter(t => t.status === 'in-progress');
  const upcoming = allTasks.filter(t => t.status === 'todo');
  const doneItems = allTasks.filter(t => t.status === 'done');

  const cycle: TaskStatus[] = ['todo', 'in-progress', 'done'];

  const selectedProject = projects.length > 0 ? projects[Math.min(focusIdx, projects.length - 1)] : null;

  useInput((_input: string, key) => {
    if (key.downArrow || _input === 'j') {
      setFocusIdx(i => Math.min(i + 1, Math.max(0, projects.length - 1)));
    } else if (key.upArrow || _input === 'k') {
      setFocusIdx(i => Math.max(i - 1, 0));
    } else if (key.return) {
      const p = projects[focusIdx];
      if (p && onSelectProject) {
        onSelectProject(p.id);
      }
    } else if (_input === ' ') {
      // cycle status of the focused project's first in-progress task (kept for compatibility)
      const t = inProgress[0];
      if (t) {
        const idx = cycle.indexOf(t.status);
        const next: TaskStatus = idx >= 0 ? (cycle[(idx + 1) % 3] ?? 'todo') : 'todo';
        store.updateTaskStatus(t.id, next);
      }
    }
  });

  const twoCol = stdout.columns >= 80;

  // Vertical divider between left/right panes (no card borders).
  // Ink renders an empty Box with borderLeft as nothing, so draw a literal
  // line char per row. Each '│' on its own line keeps the divider a single
  // column regardless of pane height.
  const Divider = () => (
    <Box flexDirection="column">
      {Array.from({ length: Math.max(1, stdout.rows - 6) }).map((_, i) => (
        <Text key={i} color={colors.border}>│</Text>
      ))}
    </Box>
  );

  return (
    <Box flexDirection="column" flexGrow={1} paddingX={1} paddingY={1}>
      {/* Top row — flex ratio 3 (of 3:7) */}
      <Box flexDirection={twoCol ? 'row' : 'column'} flexGrow={3} flexBasis={0}>
        {/* Top-Left: Project List — column ratio 4 (of 4:6) */}
        <Box flexDirection="column" flexGrow={4} flexBasis={0} paddingX={1}>
          <Text bold color={colors.textMuted}> Projects</Text>
          {projects.length === 0 && <Text color={colors.textMuted}>  No projects</Text>}
          {projects.map((p, i) => (
            <Text
              key={p.id}
              backgroundColor={i === focusIdx ? colors.selected : undefined}
              color={colors.text}
            >
              {' '}{p.title}
            </Text>
          ))}
        </Box>

        <Divider />

        {/* Top-Right: Project Milestones + Risk — column ratio 6 (of 4:6) */}
        <Box flexDirection="column" flexGrow={6} flexBasis={0} paddingX={1}>
          <ProjectMilestonesRisks project={selectedProject} />
        </Box>
      </Box>

      {/* Gap between top and bottom rows — no vertical divider here */}
      <Box height={2} />

      {/* Bottom row — flex ratio 7 (of 3:7) */}
      {/* Content of the bottom 2 panes is TBD — see requirements.md for the
          final task-section split. Temporarily showing Upcoming / Done. */}
      <Box flexDirection={twoCol ? 'row' : 'column'} flexGrow={7} flexBasis={0}>
        {/* Bottom-Left — column ratio 4 (of 4:6) */}
        <Box flexDirection="column" flexGrow={4} flexBasis={0} paddingX={1}>
          <Text bold color={colors.textMuted}> Upcoming ({upcoming.length})</Text>
          {upcoming.length === 0 && <Text color={colors.textMuted}>  No tasks</Text>}
          {upcoming.map((t) => (
            <TaskListItem key={t.id} task={t} selected={false} />
          ))}
        </Box>

        <Divider />

        {/* Bottom-Right — column ratio 6 (of 4:6) */}
        <Box flexDirection="column" flexGrow={6} flexBasis={0} paddingX={1}>
          <Text bold color={colors.textMuted}> Done This Week ({doneItems.length})</Text>
          {doneItems.length === 0 && <Text color={colors.textMuted}>  No tasks</Text>}
          {doneItems.map((t) => (
            <TaskListItem key={t.id} task={t} selected={false} />
          ))}
        </Box>
      </Box>
    </Box>
  );
}

function TaskListItem({ task, selected }: { task: Task; selected: boolean }) {
  const sym = taskStatusSym(task.status);
  const color = taskStatusColor(task.status);
  const bg = selected ? colors.selected : undefined;
  const tags = task.tags.filter(t => t !== 'task');

  return (
    <Text backgroundColor={bg} color={colors.text}>
      {' '}<Text color={color}>{sym}</Text> {task.title}
      {tags.length > 0 && <Text color={colors.textMuted}> [{tags.join(', ')}]</Text>}
    </Text>
  );
}
