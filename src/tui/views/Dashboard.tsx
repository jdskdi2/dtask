import { useState, useEffect, useSyncExternalStore } from 'react';
import { Box, Text, useInput, useStdout } from 'ink';
import type { ReactElement } from 'react';
import type { Store } from '../../core/store.ts';
import { ProjectMilestonesRisks } from '../components/ProjectDetail.tsx';
import { TaskPeriodSections } from '../components/TaskPeriodSections.tsx';
import { TaskPriorityList, visibleTasksInOrder } from '../components/TaskPriorityList.tsx';
import { GitHubStats } from '../components/GitHubStats.tsx';
import { colors } from '../theme.ts';
import { calcTabSlice } from '../../core/tabLayout.ts';
import { isDoneWithinLast7Days } from '../../core/dateUtils.ts';

interface DashboardProps {
  store: Store;
  onSelectProject?: (projectId: string, taskId?: string) => void;
  onTextInputChange?: (active: boolean) => void;
}

export function Dashboard({ store, onSelectProject, onTextInputChange }: DashboardProps) {
  const [focusIdx, setFocusIdx] = useState(0);
  const [tabOffset, setTabOffset] = useState(0);
  const [taskIdx, setTaskIdx] = useState(0);
  const [creatingProject, setCreatingProject] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  useSyncExternalStore(store.subscribe, store.getVersion);
  const { stdout } = useStdout();

  // Archived projects (and their tasks) hide on Dashboard by default
  // (requirements 1.4); Explorer still shows everything.
  const projects = store.getProjects().filter(p => p.status !== 'archived');
  const archivedIds = new Set(
    store.getProjects().filter(p => p.status === 'archived').map(p => p.id),
  );
  const projectTasksAll = store.getTasks()
    .filter(t => !t.project || !archivedIds.has(t.project));
  // Done policy (1.4): older done tasks hide here, Explorer keeps them.
  // Project task counts below still use the unfiltered list.
  const allTasks = projectTasksAll
    .filter(t => t.status !== 'done' || isDoneWithinLast7Days(t));

  const visibleTasks = visibleTasksInOrder(allTasks);
  const selectedTaskIdx = visibleTasks.length === 0
    ? -1
    : Math.min(Math.max(taskIdx, 0), visibleTasks.length - 1);
  const selectedTask = selectedTaskIdx >= 0 ? visibleTasks[selectedTaskIdx] : undefined;

  const capturing = creatingProject !== null;
  useEffect(() => {
    onTextInputChange?.(capturing);
  }, [capturing, onTextInputChange]);
  useEffect(() => () => onTextInputChange?.(false), [onTextInputChange]);

  const selectedProject = projects.length > 0 ? projects[Math.min(focusIdx, projects.length - 1)] : null;

  const twoCol = stdout.columns >= 72;

  const flexBasis0 = twoCol ? 0 : undefined;
  const growTop = twoCol ? 5 : undefined;
  const growBotL = twoCol ? 4 : undefined;
  const growBotR = twoCol ? 6 : undefined;

  const projectTasks = selectedProject ? projectTasksAll.filter(t => t.project === selectedProject.id) : [];
  const doneCount = projectTasks.filter(t => t.status === 'done').length;

  function setProjectFocus(nf: number): void {
    setFocusIdx(nf);
    if (nf < tabOffset) {
      setTabOffset(nf);
      return;
    }
    const titles = projects.map(p => p.title);
    const { lastIdx } = calcTabSlice(titles, tabOffset, stdout.columns);
    if (nf > lastIdx) setTabOffset(tabOffset + 1);
  }

  function moveProjectFocus(nf: number): void {
    setProjectFocus(nf);
    setTaskIdx(visibleTasks.findIndex(t => t.project === projects[nf]?.id));
  }

  useInput((_input: string, key) => {
    if (creatingProject !== null) {
      if (key.escape) { setCreatingProject(null); onTextInputChange?.(false); return; }
      if (key.return) {
        const title = creatingProject.trim();
        if (title) store.createProject(title, '');
        setCreatingProject(null);
        onTextInputChange?.(false);
        return;
      }
      if (key.backspace || key.delete) { setCreatingProject(v => (v === null ? v : v.slice(0, -1))); return; }
      if (_input.length === 1 && _input >= ' ') { setCreatingProject(v => (v === null ? v : v + _input)); return; }
      return;
    }

    if (key.leftArrow || _input === 'h') {
      if (focusIdx > 0) moveProjectFocus(focusIdx - 1);
      return;
    }
    if (key.rightArrow || _input === 'l') {
      if (focusIdx < projects.length - 1) moveProjectFocus(focusIdx + 1);
      return;
    }
    if (key.downArrow || _input === 'j') {
      if (visibleTasks.length > 0) {
        const ni = Math.min(selectedTaskIdx + 1, visibleTasks.length - 1);
        setTaskIdx(ni);
        const task = visibleTasks[ni];
        if (task?.project) {
          const pi = projects.findIndex(p => p.id === task.project);
          if (pi >= 0) setProjectFocus(pi);
        }
      }
      return;
    }
    if (key.upArrow || _input === 'k') {
      if (visibleTasks.length > 0) {
        const ni = Math.max(selectedTaskIdx - 1, 0);
        setTaskIdx(ni);
        const task = visibleTasks[ni];
        if (task?.project) {
          const pi = projects.findIndex(p => p.id === task.project);
          if (pi >= 0) setProjectFocus(pi);
        }
      }
      return;
    }
    if (key.return) {
      const p = projects[focusIdx];
      if (p && onSelectProject) {
        if (selectedTask && selectedTask.project === p.id) onSelectProject(p.id, selectedTask.id);
        else onSelectProject(p.id);
      }
      return;
    }
    if (_input === ' ') {
      if (selectedTask) store.cycleTaskStatus(selectedTask.id);
      return;
    }
    if (_input === 'N') {
      setCreatingProject('');
      onTextInputChange?.(true);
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

      {creatingProject !== null && (
        <Box paddingX={1}>
          <Text color={colors.primary}>new project: {creatingProject}</Text>
          <Text color={colors.textMuted}>  (Enter / Esc)</Text>
        </Box>
      )}

      <Box flexDirection="column" flexGrow={1} paddingX={1} paddingY={1}>
        <Box flexDirection="column" flexGrow={3} flexBasis={0}>
          <Box flexDirection={twoCol ? 'row' : 'column'} flexGrow={1}>
            <Box flexDirection="column" flexGrow={growTop} flexBasis={flexBasis0} paddingX={1}>
              {projects.length === 0 && <Text color={colors.textMuted}>  No projects — press N to create a project</Text>}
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
            <TaskPriorityList tasks={allTasks} selectedIdx={selectedTaskIdx} />
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
