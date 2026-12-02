import { useState, useEffect, useSyncExternalStore } from 'react';
import { Box, Text, useInput, useStdout } from 'ink';
import type { Store } from '../../core/store.ts';
import type { Task } from '../../core/types.ts';
import { spawnSync } from 'node:child_process';
import { TaskTreeItem } from '../components/TaskTreeItem.tsx';
import { projectFilePath } from '../../storage/crud.ts';
import { DetailPanel } from '../components/DetailPanel.tsx';
import { ProjectDetail, countProjectDetailLines } from '../components/ProjectDetail.tsx';
import { colors } from '../theme.ts';

interface ExplorerProps {
  store: Store;
  target?: { projectId: string; taskId?: string } | null;
  onTargetHandled?: () => void;
}

interface FlatItem {
  type: 'project' | 'task';
  id: string;
  depth: number;
  parentId?: string;
}

export function Explorer({ store, target, onTargetHandled }: ExplorerProps) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [focusIdx, setFocusIdx] = useState(0);
  const [selectedTask, setSelectedTask] = useState<Task | undefined>(undefined);
  const [detailScroll, setDetailScroll] = useState(0);
  const [editing, setEditing] = useState<{ taskId: string; value: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<FlatItem | null>(null);
  const { stdout } = useStdout();
  useSyncExternalStore(store.subscribe, store.getVersion);

  useEffect(() => {
    if (!target) return;
    const { projectId, taskId } = target;

    const projs = store.getProjects();
    const pIdx = projs.findIndex(p => p.id === projectId);
    if (pIdx < 0) return;

    setExpanded(prev => new Set(prev).add(projectId));

    if (taskId) {
      const tasks = store.getTasks(projectId);
      const tIdx = tasks.findIndex(t => t.id === taskId);
      if (tIdx >= 0) {
        setFocusIdx(pIdx + 1 + tIdx);
        const task = tasks[tIdx];
        if (task) setSelectedTask(task);
      }
    } else {
      setFocusIdx(pIdx);
      setSelectedTask(undefined);
    }

    onTargetHandled?.();
  }, [target]);

  const projects = store.getProjects();

  const flatItems: FlatItem[] = [];
  for (const p of projects) {
    flatItems.push({ type: 'project', id: p.id, depth: 0 });
    if (expanded.has(p.id)) {
      const tasks = store.getTasks(p.id);
      for (const t of tasks) {
        flatItems.push({ type: 'task', id: t.id, depth: 1, parentId: p.id });
      }
    }
  }

  useEffect(() => {
    const item = flatItems[focusIdx];
    if (item?.type === 'project') setSelectedTask(undefined);
    setDetailScroll(0);
  }, [focusIdx, expanded]);

  const toggleExpand = (id: string) => {
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  function openExternalEditor(id: string): void {
    const editor = process.env.EDITOR || (process.platform === 'win32' ? 'notepad' : 'vi');
    spawnSync(editor, [projectFilePath(id)], { stdio: 'inherit' });
    store.refreshFromDisk();
  }

  useInput((_input: string, key) => {
    if (editing) {
      if (key.escape) { setEditing(null); return; }
      if (key.return) { store.updateTaskTitle(editing.taskId, editing.value); setEditing(null); return; }
      if (key.backspace || key.delete) { setEditing(e => e ? { ...e, value: e.value.slice(0, -1) } : e); return; }
      if (_input.length === 1 && _input >= ' ') { setEditing(e => e ? { ...e, value: e.value + _input } : e); return; }
      return;
    }

    if (confirmDelete) {
      if (_input === 'y') {
        if (confirmDelete.type === 'project') store.deleteProject(confirmDelete.id);
        else store.deleteTask(confirmDelete.id);
        setSelectedTask(undefined);
      }
      setConfirmDelete(null);
      return;
    }

    if (key.ctrl && _input === 'e') {
      const item = flatItems[focusIdx];
      if (item) openExternalEditor(item.id);
      return;
    }

    if (key.downArrow || _input === 'j') {
      setFocusIdx(i => Math.min(i + 1, flatItems.length - 1));
    } else if (key.upArrow || _input === 'k') {
      setFocusIdx(i => Math.max(i - 1, 0));
    } else if (key.rightArrow || _input === 'l') {
      const item = flatItems[focusIdx];
      if (item && item.type === 'project') toggleExpand(item.id);
    } else if (key.leftArrow || _input === 'h') {
      const item = flatItems[focusIdx];
      if (item && item.type === 'project' && expanded.has(item.id)) toggleExpand(item.id);
    } else if (key.return) {
      const item = flatItems[focusIdx];
      if (item) {
        if (item.type === 'project') toggleExpand(item.id);
        else {
          const task = store.getTask(item.id);
          if (task) setSelectedTask(task);
        }
      }
    } else if (_input === ' ') {
      const item = flatItems[focusIdx];
      if (item && item.type === 'task') {
        store.cycleTaskStatus(item.id);
      }
    } else if (_input === 'n') {
      const item = flatItems[focusIdx];
      if (item && item.parentId) {
        store.createTask(item.parentId, 'New task');
      }
    } else if (_input === 'e') {
      const item = flatItems[focusIdx];
      if (item && item.type === 'task') {
        const task = store.getTask(item.id);
        if (task) setEditing({ taskId: task.id, value: task.title });
      }
    } else if (_input === 'd') {
      const item = flatItems[focusIdx];
      if (item) setConfirmDelete(item);
    } else if (key.pageUp || key.pageDown) {
      const item = flatItems[focusIdx];
      if (item && item.type === 'project') {
        const proj = store.getProject(item.id);
        const maxScroll = proj
          ? Math.max(0, countProjectDetailLines(proj, { showDescription: true, tasks: store.getTasks(proj.id) }) - detailVisibleLines)
          : 0;
        if (key.pageUp) setDetailScroll(s => Math.max(0, s - 1));
        else setDetailScroll(s => Math.min(s + 1, maxScroll));
      }
    }
  });

  const chromeLines = 6;
  const detailVisibleLines = Math.max(8, stdout.rows - chromeLines);

  const focusedItem = flatItems[focusIdx];
  const displayTask = selectedTask || (focusedItem?.type === 'task' ? store.getTask(focusedItem.id) : undefined);
  const displayProject = focusedItem?.type === 'project' ? store.getProject(focusedItem.id) : undefined;

  const twoCol = stdout.columns >= 60;

  return (
    <Box flexDirection={twoCol ? 'row' : 'column'} flexGrow={1}>
      <Box minWidth={twoCol ? 30 : undefined} flexDirection="column" paddingX={1}>
        <Text bold color={colors.textMuted}>Project Tree</Text>
        {flatItems.length === 0 && (
          <Text color={colors.textMuted}>No projects</Text>
        )}
        {flatItems.map((item, i) => {
          if (item.type === 'project') {
            const p = store.getProject(item.id);
            const isExpanded = expanded.has(item.id);
            const sym = isExpanded ? '\u25BC' : '\u25B6';
            return (
              <Text key={item.id} backgroundColor={i === focusIdx ? colors.selected : undefined} color={colors.text}>
                {'  '.repeat(item.depth)}{sym} {p?.title || item.id}
              </Text>
            );
          }
          const t = store.getTask(item.id);
          if (!t) return null;
          return (
            <TaskTreeItem
              key={t.id}
              task={t}
              depth={item.depth}
              selected={i === focusIdx}
            />
          );
        })}
      </Box>

      {editing && (
        <Box paddingX={1}>
          <Text color={colors.primary}>edit title: {editing.value}</Text>
          <Text color={colors.textMuted}>  (Enter 저장 / Esc 취소)</Text>
        </Box>
      )}
      {confirmDelete && (
        <Box paddingX={1}>
          <Text color={colors.danger}>Delete {confirmDelete.type} {confirmDelete.id}? y/n</Text>
        </Box>
      )}

      <Box flexGrow={1} paddingLeft={1}>
        {displayTask ? (
          <DetailPanel task={displayTask} store={store} />
        ) : displayProject ? (
          <ProjectDetail
            project={displayProject}
            showDescription
            tasks={store.getTasks(displayProject.id)}
            scrollOffset={detailScroll}
            visibleLines={detailVisibleLines}
          />
        ) : (
          <Box paddingX={2} paddingY={1}>
            <Text color={colors.textMuted}>Select a project or task to view details</Text>
          </Box>
        )}
      </Box>
    </Box>
  );
}
