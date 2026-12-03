import { useState, useSyncExternalStore } from 'react';
import { Box, Text, useInput, useStdout } from 'ink';
import type { ReactElement } from 'react';
import type { TaskStatus } from '../../core/types.ts';
import type { Store } from '../../core/store.ts';
import { ProjectMilestonesRisks } from '../components/ProjectDetail.tsx';
import { TaskPeriodSections } from '../components/TaskPeriodSections.tsx';
import { TaskPriorityList } from '../components/TaskPriorityList.tsx';
import { GitHubStats } from '../components/GitHubStats.tsx';
import { colors } from '../theme.ts';
import { calcTabSlice } from '../../core/tabLayout.ts';

interface DashboardProps {
  store: Store;
  onSelectProject?: (projectId: string) => void;
}

export function Dashboard({ store, onSelectProject }: DashboardProps) {
  const [focusIdx, setFocusIdx] = useState(0);
  const [tabOffset, setTabOffset] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);
  useSyncExternalStore(store.subscribe, store.getVersion);
  const { stdout } = useStdout();

  const projects = store.getProjects();
  const allTasks = store.getTasks();

  const selectedProject = projects.length > 0 ? projects[Math.min(focusIdx, projects.length - 1)] : null;

  const twoCol = stdout.columns >= 72;

  const flexBasis0 = twoCol ? 0 : undefined;
  const growTop = twoCol ? 5 : undefined;
  const growBotL = twoCol ? 4 : undefined;
  const growBotR = twoCol ? 6 : undefined;

  const projectTasks = selectedProject ? allTasks.filter(t => t.project === selectedProject.id) : [];
  const doneCount = projectTasks.filter(t => t.status === 'done').length;

  useInput((_input: string, key) => {
    if (key.leftArrow || _input === 'h') {
      if (focusIdx > 0) {
        const nf = focusIdx - 1;
        setFocusIdx(nf);
        if (nf < tabOffset) setTabOffset(nf);
      }
      return;
    }
    if (key.rightArrow || _input === 'l') {
      if (focusIdx < projects.length - 1) {
        const nf = focusIdx + 1;
        setFocusIdx(nf);
        const titles = projects.map(p => p.title);
        const { lastIdx } = calcTabSlice(titles, tabOffset, stdout.columns);
        if (nf > lastIdx) setTabOffset(tabOffset + 1);
      }
      return;
    }
    if (key.return) {
      const p = projects[focusIdx];
      if (p && onSelectProject) onSelectProject(p.id);
      return;
    }
    if (_input === ' ') {
      const inProgress = allTasks.filter(t => t.status === 'in-progress');
      const t = inProgress[0];
      if (t) {
        const cycle: TaskStatus[] = ['todo', 'in-progress', 'done'];
        const idx = cycle.indexOf(t.status);
        const next: TaskStatus = idx >= 0 ? (cycle[(idx + 1) % 3] ?? 'todo') : 'todo';
        store.updateTaskStatus(t.id, next);
      }
      return;
    }
    if (_input === 'r') {
      store.refreshFromDisk();
      setRefreshKey(k => k + 1);
      return;
    }
  });

  const Divider = () =>
    twoCol ? (
      <Box flexShrink={0}>
        <Text color={colors.border}>│</Text>
      </Box>
    ) : null;

  function tabNodes(): ReactElement[] {
    const titles = projects.map(p => p.title);
    const { indices, lastIdx, labelLenLimit } = calcTabSlice(titles, tabOffset, stdout.columns);
    const out: ReactElement[] = [];

    if (tabOffset > 0) out.push(<Text key="<" color={colors.textMuted}>{' <'}</Text>);
    indices.forEach((i) => {
      const p = projects[i];
      if (!p) return;
      const sel = i === focusIdx;
      const label = p.title.length > labelLenLimit
        ? p.title.slice(0, labelLenLimit - 1) + '\u2026'
        : p.title;
      out.push(
        <Text key={p.id} backgroundColor={sel ? colors.selected : undefined}>
          {label}{' '}
        </Text>,
      );
    });
    if (lastIdx + 1 < projects.length) out.push(<Text key=">" color={colors.textMuted}>{'>'}</Text>);
    return out;
  }

  const info = selectedProject ? (
    <Box flexDirection="column" paddingX={1}>
      {selectedProject.github && (
        <Box flexDirection="row">
          <Text color={colors.textMuted}>  gh: {selectedProject.github}</Text>
          <GitHubStats repo={selectedProject.github} refreshKey={refreshKey} />
        </Box>
      )}
      {selectedProject.localDir && (
        <Text color={colors.textMuted}>  {selectedProject.localDir}</Text>
      )}
      <Text color={colors.textMuted}>  tasks: {doneCount}/{projectTasks.length}</Text>
    </Box>
  ) : null;

  return (
    <Box flexDirection="column" flexGrow={1}>
      <Box paddingX={1}>
        <Text bold color={colors.textMuted} wrap="truncate">Projects {tabNodes()}</Text>
      </Box>

      <Box flexDirection="column" flexGrow={1} paddingX={1} paddingY={1}>
        <Box flexDirection="column" flexGrow={3} flexBasis={0}>
          <Box flexDirection={twoCol ? 'row' : 'column'} flexGrow={1}>
            <Box flexDirection="column" flexGrow={growTop} flexBasis={flexBasis0} paddingX={1}>
              {projects.length === 0 && <Text color={colors.textMuted}>  No projects</Text>}
              {info}
            </Box>

            <Divider />

            <Box flexDirection="column" flexGrow={growTop} flexBasis={flexBasis0} paddingX={1}>
              <ProjectMilestonesRisks project={selectedProject} />
            </Box>
          </Box>
        </Box>

        <Box height={2} />

        {/* Bottom section */}
        <Box flexDirection={twoCol ? 'row' : 'column'} flexGrow={7} flexBasis={0}>
          <Box flexDirection="column" flexGrow={growBotL} flexBasis={flexBasis0} paddingX={1}>
            <TaskPeriodSections tasks={allTasks} />
          </Box>

          <Divider />

          <Box flexDirection="column" flexGrow={growBotR} flexBasis={flexBasis0} paddingX={1}>
            <TaskPriorityList tasks={allTasks} />
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
