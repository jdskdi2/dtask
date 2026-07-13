import { useState, useEffect } from 'react';
import { Box, Text, useInput, useStdout } from 'ink';
import type { Task, TaskStatus } from '../../core/types.ts';
import type { Store } from '../../core/store.ts';
import ProjectSummaryBar from '../components/ProjectSummaryBar.tsx';
import ProjectDetail from '../components/ProjectDetail.tsx';

interface DashboardProps {
  onError: (msg: string) => void;
  store: Store;
  searchQuery: string;
  onSelectProject?: (projectId: string) => void;
}

type Section = 'project-list' | 'in-progress' | 'upcoming' | 'done-this-week' | 'done-last-week';

export default function Dashboard({ onError: _onError, store, searchQuery, onSelectProject }: DashboardProps) {
  const [focusIdx, setFocusIdx] = useState(0);
  const [detailFocused, setDetailFocused] = useState(false);
  const [detailScroll, setDetailScroll] = useState(0);
  const { stdout } = useStdout();

  const projects = store.getProjects().filter(p => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return p.title.toLowerCase().includes(q) || p.description.toLowerCase().includes(q);
  });

  const allTasks = store.getTasks();
  const inProgress = allTasks
    .filter(t => t.status === 'in-progress')
    .filter(t => !searchQuery || t.title.toLowerCase().includes(searchQuery.toLowerCase()));
  const upcoming = allTasks
    .filter(t => t.status === 'todo')
    .filter(t => !searchQuery || t.title.toLowerCase().includes(searchQuery.toLowerCase()));
  const doneItems = allTasks
    .filter(t => t.status === 'done')
    .filter(t => !searchQuery || t.title.toLowerCase().includes(searchQuery.toLowerCase()));

  const cycle: TaskStatus[] = ['todo', 'in-progress', 'done'];

  const sections: { key: Section; len: number }[] = [
    { key: 'project-list', len: projects.length },
    { key: 'in-progress', len: inProgress.length },
    { key: 'upcoming', len: upcoming.length },
    { key: 'done-this-week', len: doneItems.length },
    { key: 'done-last-week', len: 0 },
  ];

  const totalItems = sections.reduce((a, s) => a + s.len, 0);

  function getSection(idx: number): Section {
    let acc = 0;
    for (const s of sections) {
      acc += s.len;
      if (idx < acc) return s.key;
    }
    return 'done-last-week';
  }

  function sectionOffset(idx: number): number {
    let acc = 0;
    for (const s of sections) {
      if (idx < acc + s.len) return idx - acc;
      acc += s.len;
    }
    return 0;
  }

  const selectedProject = projects.length > 0 ? projects[Math.min(focusIdx, projects.length - 1)] : null;
  const currentSection = getSection(focusIdx);

  const detailVisibleLines = Math.max(2, Math.floor((stdout.rows - 7) * 0.3) - 4);
  const detailTotalLines = selectedProject
    ? (() => {
        const msLen = selectedProject.milestones.length;
        const rLen = selectedProject.risks.length;
        const msLines = msLen > 0 ? 1 + msLen : 1;
        const rLines = 2 + (rLen > 0 ? rLen : 1);
        return msLines + rLines;
      })()
    : 1;
  const maxDetailScroll = Math.max(0, detailTotalLines - detailVisibleLines);

  useEffect(() => {
    setDetailScroll(0);
  }, [selectedProject?.id]);

  useInput((_input: string, key) => {
    if (detailFocused) {
      if (_input === 'h' || key.leftArrow) {
        setDetailFocused(false);
      } else if (key.downArrow || _input === 'j') {
        setDetailScroll(s => Math.min(s + 1, maxDetailScroll));
      } else if (key.upArrow || _input === 'k') {
        setDetailScroll(s => Math.max(s - 1, 0));
      }
      return;
    }

    if (key.downArrow || _input === 'j') {
      setFocusIdx(i => Math.min(i + 1, totalItems - 1));
    } else if (key.upArrow || _input === 'k') {
      setFocusIdx(i => Math.max(i - 1, 0));
    } else if (key.return) {
      if (currentSection === 'project-list') {
        const off = sectionOffset(focusIdx);
        const p = projects[off];
        if (p && onSelectProject) {
          onSelectProject(p.id);
        }
      }
    } else if (_input === 'l' || key.rightArrow) {
      if (currentSection === 'project-list' && projects.length > 0) {
        setDetailFocused(true);
      }
    } else if (_input === ' ') {
      const s = getSection(focusIdx);
      const off = sectionOffset(focusIdx);
      let task: Task | undefined;
      if (s === 'in-progress') task = inProgress[off];
      else if (s === 'upcoming') task = upcoming[off];
      else if (s === 'done-this-week') task = doneItems[off];
      if (task) {
        const idx = cycle.indexOf(task.status);
        const next: TaskStatus = idx >= 0 ? (cycle[(idx + 1) % 3] ?? 'todo') : 'todo';
        store.updateTaskStatus(task.id, next);
      }
    }
  });

  const projectIdx = currentSection === 'project-list' ? sectionOffset(focusIdx) : -1;

  return (
    <Box flexDirection="column" flexGrow={1} paddingX={1} paddingY={1}>
      <Box paddingBottom={1}>
        <ProjectSummaryBar projects={projects} />
      </Box>

      <Box flexDirection="row" flexGrow={projects.length > 0 ? 3 : 0}>
        <Box flexDirection="column" width={22} borderStyle="round" borderColor="#D8D0C8" paddingX={1} paddingY={1}>
          {projects.length === 0 && <Text color="#8A8A9A">No projects</Text>}
          {projects.map((p, i) => (
            <Text
              key={p.id}
              backgroundColor={currentSection === 'project-list' && projectIdx === i ? '#C8DFE8' : undefined}
              color="#3A3A4A"
            >
              {' '}{p.title}
            </Text>
          ))}
        </Box>

        <Box flexDirection="column" flexGrow={1} borderStyle="round" borderColor="#D8D0C8" marginLeft={1} paddingY={1}>
          <ProjectDetail project={selectedProject ?? null} scrollOffset={detailScroll} visibleLines={detailVisibleLines} />
        </Box>
      </Box>

      <Box flexDirection="row" flexGrow={7} marginTop={1} gap={1}>
        <Box flexDirection="column" flexGrow={1} borderStyle="round" borderColor="#D8D0C8" paddingX={1} paddingY={1}>
          <Text bold color="#8A8A9A"> In Progress ({inProgress.length})</Text>
          {inProgress.length === 0 && <Text color="#8A8A9A">  No tasks</Text>}
          {inProgress.map((t, i) => {
            const gi = projects.length + i;
            return <TaskListItem key={t.id} task={t} selected={focusIdx === gi} />;
          })}

          <Text color="#D8D0C8">{'─'.repeat(30)}</Text>

          <Text bold color="#8A8A9A"> Done This Week</Text>
          {doneItems.length === 0 && <Text color="#8A8A9A">  No tasks</Text>}
          {doneItems.map((t, i) => {
            const gi = projects.length + inProgress.length + upcoming.length + i;
            return <TaskListItem key={t.id} task={t} selected={focusIdx === gi} />;
          })}
        </Box>

        <Box flexDirection="column" flexGrow={1} borderStyle="round" borderColor="#D8D0C8" paddingX={1} paddingY={1}>
          <Text bold color="#8A8A9A"> Upcoming ({upcoming.length})</Text>
          {upcoming.length === 0 && <Text color="#8A8A9A">  No tasks</Text>}
          {upcoming.map((t, i) => {
            const gi = projects.length + inProgress.length + i;
            return <TaskListItem key={t.id} task={t} selected={focusIdx === gi} />;
          })}

          <Text color="#D8D0C8">{'─'.repeat(30)}</Text>

          <Text bold color="#8A8A9A"> Done Last Week</Text>
          <Text color="#8A8A9A">  No tasks</Text>
        </Box>
      </Box>
    </Box>
  );
}

function TaskListItem({ task, selected }: { task: Task; selected: boolean }) {
  const sym = task.status === 'done' ? '\u2713' : '\u25CF';
  const color = task.status === 'done' ? '#B8E0C4' : task.status === 'in-progress' ? '#B8D4E8' : '#D0D0D0';
  const bg = selected ? '#C8DFE8' : undefined;
  const tags = task.tags.filter(t => t !== 'task');

  return (
    <Text backgroundColor={bg} color="#3A3A4A">
      {' '}<Text color={color}>{sym}</Text> {task.title}
      {tags.length > 0 && <Text color="#8A8A9A"> [{tags.join(', ')}]</Text>}
    </Text>
  );
}
