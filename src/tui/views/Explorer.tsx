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
import { SYM_COLLAPSED, SYM_EXPANDED } from '../../core/symbols.ts';
import { isValidDateString } from '../../core/dateUtils.ts';

interface ExplorerProps {
  store: Store;
  target?: { projectId: string; taskId?: string } | null;
  onTargetHandled?: () => void;
  onTextInputChange?: (active: boolean) => void;
}

type TextInput =
  | { mode: 'edit'; taskId: string; value: string }
  | { mode: 'edit-description'; taskId: string; value: string }
  | { mode: 'new-task'; projectId: string; step: 'title'; value: string }
  | { mode: 'new-task'; projectId: string; step: 'due'; title: string; value: string; error?: string }
  | { mode: 'new-project'; value: string };

interface FlatItem {
  type: 'project' | 'task';
  id: string;
  depth: number;
  parentId?: string;
}

export function Explorer({ store, target, onTargetHandled, onTextInputChange }: ExplorerProps) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [focusIdx, setFocusIdx] = useState(0);
  const [selectedTask, setSelectedTask] = useState<Task | undefined>(undefined);
  const [detailScroll, setDetailScroll] = useState(0);
  const [textInput, setTextInput] = useState<TextInput | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<FlatItem | null>(null);
  const { stdout } = useStdout();

  const capturing = textInput !== null || confirmDelete !== null;
  useEffect(() => {
    onTextInputChange?.(capturing);
  }, [capturing, onTextInputChange]);
  useEffect(() => () => onTextInputChange?.(false), [onTextInputChange]);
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
    if (notice) setNotice(null);
    if (textInput) {
      if (key.escape) { setTextInput(null); onTextInputChange?.(false); return; }
      if (key.return) {
        if (textInput.mode === 'edit') {
          store.updateTaskTitle(textInput.taskId, textInput.value);
          setTextInput(null);
          onTextInputChange?.(false);
          return;
        }
        if (textInput.mode === 'edit-description') {
          store.updateTaskDescription(textInput.taskId, textInput.value);
          setTextInput(null);
          onTextInputChange?.(false);
          return;
        }
        if (textInput.mode === 'new-task' && textInput.step === 'title') {
          const title = textInput.value.trim();
          if (!title) {
            setTextInput(null);
            onTextInputChange?.(false);
            return;
          }
          setTextInput({ mode: 'new-task', projectId: textInput.projectId, step: 'due', title, value: '' });
          return;
        }
        if (textInput.mode === 'new-task' && textInput.step === 'due') {
          const due = textInput.value.trim();
          if (due && !isValidDateString(due)) {
            setTextInput({ ...textInput, value: '', error: `Invalid date: ${due}. Use YYYY-MM-DD` });
            return;
          }
          store.createTask(textInput.projectId, textInput.title, undefined, due || undefined);
          setExpanded(prev => new Set(prev).add(textInput.projectId));
          setTextInput(null);
          onTextInputChange?.(false);
          return;
        }
        const title = textInput.value.trim();
        if (title) {
          store.createProject(title, '');
        }
        setTextInput(null);
        onTextInputChange?.(false);
        return;
      }
      if (key.backspace || key.delete) { setTextInput(t => t ? { ...t, value: t.value.slice(0, -1) } : t); return; }
      if (_input.length === 1 && _input >= ' ') { setTextInput(t => t ? { ...t, value: t.value + _input } : t); return; }
      return;
    }

    if (confirmDelete) {
      if (_input === 'y') {
        if (confirmDelete.type === 'project') store.deleteProject(confirmDelete.id);
        else store.deleteTask(confirmDelete.id);
        setSelectedTask(undefined);
      }
      setConfirmDelete(null);
      onTextInputChange?.(false);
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
    } else if (_input === 'N') {
      setTextInput({ mode: 'new-project', value: '' });
      onTextInputChange?.(true);
    } else if (_input === 'n') {
      const item = flatItems[focusIdx];
      const projectId = item?.type === 'project' ? item.id : item?.parentId;
      if (projectId) {
        setTextInput({ mode: 'new-task', projectId, step: 'title', value: '' });
        onTextInputChange?.(true);
      }
    } else if (_input === 'e') {
      const item = flatItems[focusIdx];
      if (item && item.type === 'task') {
        const task = store.getTask(item.id);
        if (task) {
          setTextInput({ mode: 'edit', taskId: task.id, value: task.title });
          onTextInputChange?.(true);
        }
      }
    } else if (_input === 'E') {
      const item = flatItems[focusIdx];
      if (item && item.type === 'task') {
        const task = store.getTask(item.id);
        if (task) {
          if (task.description.includes('\n')) {
            setNotice("Multi-line descriptions can't be edited here — use Obsidian or Ctrl+E");
          } else {
            setTextInput({ mode: 'edit-description', taskId: task.id, value: task.description });
            onTextInputChange?.(true);
          }
        }
      }
    } else if (_input === 'd') {
      const item = flatItems[focusIdx];
      if (item) {
        setConfirmDelete(item);
        onTextInputChange?.(true);
      }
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
  // Non-TTY stdout (tests, pipes) may report no rows; NaN here would blank the detail pane.
  const detailVisibleLines = Math.max(8, (Number.isFinite(stdout.rows) ? stdout.rows : 24) - chromeLines);

  const focusedItem = flatItems[focusIdx];
  const displayTask = selectedTask || (focusedItem?.type === 'task' ? store.getTask(focusedItem.id) : undefined);
  const displayProject = focusedItem?.type === 'project' ? store.getProject(focusedItem.id) : undefined;

  const twoCol = stdout.columns >= 60;

  return (
    <Box flexDirection="column" flexGrow={1}>
    <Box flexDirection={twoCol ? 'row' : 'column'} flexGrow={1}>
      <Box minWidth={twoCol ? 30 : undefined} flexDirection="column" paddingX={1}>
        <Text bold color={colors.textMuted}>Project Tree</Text>
        {flatItems.length === 0 && (
          <Text color={colors.textMuted}>No projects — press N to create a project</Text>
        )}
        {flatItems.map((item, i) => {
          if (item.type === 'project') {
            const p = store.getProject(item.id);
            const isExpanded = expanded.has(item.id);
            const sym = isExpanded ? SYM_EXPANDED : SYM_COLLAPSED;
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

    {textInput?.mode === 'edit' && (
      <Box paddingX={1}>
        <Text color={colors.primary}>edit title: {textInput.value}</Text>
        <Text color={colors.textMuted}>  (Enter 저장 / Esc 취소)</Text>
      </Box>
    )}
    {textInput?.mode === 'edit-description' && (
      <Box paddingX={1}>
        <Text color={colors.primary}>edit description: {textInput.value}</Text>
        <Text color={colors.textMuted}>  (Enter 저장 / Esc 취소)</Text>
      </Box>
    )}
    {notice && (
      <Box paddingX={1}>
        <Text color={colors.danger}>{notice}</Text>
      </Box>
    )}
    {textInput?.mode === 'new-task' && textInput.step === 'title' && (
      <Box paddingX={1}>
        <Text color={colors.primary}>new task: {textInput.value}</Text>
        <Text color={colors.textMuted}>  (Enter 저장 / Esc 취소)</Text>
      </Box>
    )}
    {textInput?.mode === 'new-task' && textInput.step === 'due' && (
      <Box paddingX={1}>
        <Text color={colors.primary}>due (YYYY-MM-DD, Enter=skip): {textInput.value}</Text>
        <Text color={colors.textMuted}>  (Enter 저장 / Esc 취소)</Text>
        {textInput.error && <Text color={colors.danger}>{textInput.error}</Text>}
      </Box>
    )}
    {textInput?.mode === 'new-project' && (
      <Box paddingX={1}>
        <Text color={colors.primary}>new project: {textInput.value}</Text>
        <Text color={colors.textMuted}>  (Enter 저장 / Esc 취소)</Text>
      </Box>
    )}
    {confirmDelete && (
      <Box paddingX={1}>
        <Text color={colors.danger}>Delete {confirmDelete.type} {confirmDelete.id}? y/n</Text>
      </Box>
    )}
    </Box>
  );
}
