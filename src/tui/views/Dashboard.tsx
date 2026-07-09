import { useState } from 'react';
import { Box, Text, useInput } from 'ink';
import type { Task, TaskStatus } from '../../core/types.ts';
import type { Store } from '../../core/store.ts';
import ProjectCard from '../components/ProjectCard.tsx';

interface DashboardProps {
  onError: (msg: string) => void;
  store: Store;
  searchQuery: string;
}

export default function Dashboard({ onError: _onError, store, searchQuery }: DashboardProps) {
  const [focusIdx, setFocusIdx] = useState(0);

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

  type SectionKey = 'projects' | 'in-progress' | 'upcoming' | 'done-week';
  const sections: { key: SectionKey; label: string; count: number }[] = [
    { key: 'projects', label: 'Projects', count: projects.length },
    { key: 'in-progress', label: 'In Progress', count: inProgress.length },
    { key: 'upcoming', label: 'Upcoming', count: upcoming.length },
    { key: 'done-week', label: 'Done', count: doneItems.length },
  ];

  const sectionStart: Record<SectionKey, number> = {
    'projects': 0,
    'in-progress': projects.length,
    'upcoming': projects.length + inProgress.length,
    'done-week': projects.length + inProgress.length + upcoming.length,
  };

  const totalItems = projects.length + inProgress.length + upcoming.length + doneItems.length;

  const cycle: TaskStatus[] = ['todo', 'in-progress', 'done'];

  useInput((_input: string, key) => {
    if (key.downArrow || _input === 'j') {
      setFocusIdx(i => Math.min(i + 1, totalItems - 1));
    } else if (key.upArrow || _input === 'k') {
      setFocusIdx(i => Math.max(i - 1, 0));
    } else if (key.return || _input === ' ') {
      let section: SectionKey = 'projects';
      for (const s of sections) {
        if (focusIdx >= sectionStart[s.key]) section = s.key;
      }
      if (section !== 'projects') {
        const offset = focusIdx - sectionStart[section];
        let tasks: Task[] = [];
        if (section === 'in-progress') tasks = inProgress;
        else if (section === 'upcoming') tasks = upcoming;
        else tasks = doneItems;
        const t = tasks[offset];
        if (t) {
          const idx = cycle.indexOf(t.status);
          const next = cycle[(idx + 1) % 3] as TaskStatus;
          store.updateTaskStatus(t.id, next);
        }
      }
    }
  });

  return (
    <Box flexDirection="row" flexGrow={1} paddingX={1}>
      <Box flexDirection="column" minWidth={32}>
        <Text bold color="#8A8A9A">Projects</Text>
        <Box flexDirection="row" flexWrap="wrap">
          {projects.length === 0 && (
            <Text color="#8A8A9A">No projects</Text>
          )}
          {projects.map((p, i) => (
            <ProjectCard
              key={p.id}
              project={p}
              selected={focusIdx === i}
            />
          ))}
        </Box>
      </Box>

      <Box flexDirection="column" flexGrow={1} paddingLeft={1}>
        <Text bold color="#8A8A9A">In Progress ({inProgress.length})</Text>
        {inProgress.length === 0 && (
          <Text color="#8A8A9A">No tasks</Text>
        )}
        {inProgress.map((t, i) => {
          const globalIdx = projects.length + i;
          return (
            <TaskListItem
              key={t.id}
              task={t}
              selected={focusIdx === globalIdx}
            />
          );
        })}

        <Box marginTop={1}>
          <Text bold color="#8A8A9A">Upcoming ({upcoming.length})</Text>
        </Box>
        {upcoming.length === 0 && (
          <Text color="#8A8A9A">No tasks</Text>
        )}
        {upcoming.map((t, i) => {
          const globalIdx = projects.length + inProgress.length + i;
          return (
            <TaskListItem
              key={t.id}
              task={t}
              selected={focusIdx === globalIdx}
            />
          );
        })}

        <Box marginTop={1}>
          <Text bold color="#8A8A9A">Done ({doneItems.length})</Text>
        </Box>
        {doneItems.length === 0 && (
          <Text color="#8A8A9A">No tasks</Text>
        )}
        {doneItems.map((t, i) => {
          const globalIdx = projects.length + inProgress.length + upcoming.length + i;
          return (
            <TaskListItem
              key={t.id}
              task={t}
              selected={focusIdx === globalIdx}
            />
          );
        })}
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
