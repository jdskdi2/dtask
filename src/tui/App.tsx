import { useState, useCallback, useMemo, useSyncExternalStore } from 'react';
import { Box, Text, useInput, useStdout } from 'ink';
import { SearchBar } from './components/SearchBar.tsx';
import { SearchOverlay, collectSearchMatches } from './components/SearchOverlay.tsx';
import { StatusBar } from './components/StatusBar.tsx';
import { Dashboard } from './views/Dashboard.tsx';
import { Explorer } from './views/Explorer.tsx';
import { HelpModal } from './components/HelpModal.tsx';
import { getStore } from '../core/store.ts';
import { colors } from './theme.ts';

type View = 'dashboard' | 'explorer';

export function App() {
  const { stdout } = useStdout();
  const [view, setView] = useState<View>('dashboard');
  const [showHelp, setShowHelp] = useState(false);
  const [searchActive, setSearchActive] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocusIdx, setSearchFocusIdx] = useState(0);
  const [textCapture, setTextCapture] = useState(false);
  const [pendingTarget, setPendingTarget] = useState<{ projectId: string; taskId?: string } | null>(null);
  const store = getStore();
  useSyncExternalStore(store.subscribe, store.getVersion);

  const loadErrors = store.getLoadErrors();
  const loadError = loadErrors[0];
  const saveError = store.getSaveError();
  const errorMessage = saveError ?? (loadError
    ? `${loadError.file}: ${loadError.message}${loadErrors.length > 1 ? ` (+${loadErrors.length - 1} more)` : ''}`
    : undefined);

  const searchResults = useMemo(() => {
    if (!searchActive) return [];
    return collectSearchMatches(searchQuery, store.getProjects(), store.getTasks());
  }, [searchQuery, searchActive, store]);

  const handleSearchExit = useCallback(() => {
    setSearchActive(false);
    setSearchQuery('');
    setSearchFocusIdx(0);
  }, []);

  const handleTargetHandled = useCallback(() => {
    setPendingTarget(null);
  }, []);

  useInput((_input: string, key) => {
    if (showHelp) {
      if (key.escape || _input === '?') {
        setShowHelp(false);
      }
      return;
    }

    if (searchActive) {
      if (key.escape) {
        handleSearchExit();
        return;
      }
      if (key.return) {
        const selected = searchResults.length > 0
          ? searchResults[Math.min(searchFocusIdx, searchResults.length - 1)]
          : undefined;
        if (selected) {
          if (selected.type === 'task') {
            setPendingTarget({ projectId: selected.projectId!, taskId: selected.id });
          } else {
            setPendingTarget({ projectId: selected.id });
          }
          setView('explorer');
        }
        handleSearchExit();
        return;
      }
      if (key.backspace || key.delete) {
        setSearchQuery(q => q.slice(0, -1));
        return;
      }
      if (key.downArrow || _input === 'j') {
        setSearchFocusIdx(i => Math.min(i + 1, Math.max(searchResults.length - 1, 0)));
        return;
      }
      if (key.upArrow || _input === 'k') {
        setSearchFocusIdx(i => Math.max(i - 1, 0));
        return;
      }
      if (_input.length === 1 && _input >= ' ') {
        setSearchQuery(q => q + _input);
        setSearchFocusIdx(0);
      }
      return;
    }

    if (textCapture) {
      return;
    }

    if (key.tab) {
      setView(v => v === 'dashboard' ? 'explorer' : 'dashboard');
      return;
    }

    if (_input === '?') {
      setShowHelp(true);
      return;
    }

    if (_input === 'r') {
      store.refreshFromDisk();
      return;
    }

    if (_input === '/') {
      setSearchActive(true);
      setSearchQuery('');
      setSearchFocusIdx(0);
      return;
    }

    if (_input === 'q') {
      process.exit(0);
    }
  });

  return (
    <Box flexDirection="column" height={stdout.rows}>
      {/* Header band (1 line) */}
      <SearchBar view={view} searchActive={searchActive} searchQuery={searchQuery} />
      {/* Divider between Header and Content */}
      <Text color={colors.border}>{'─'.repeat(stdout.columns)}</Text>
      {/* Content band (fills height, scrolls independently) */}
      {showHelp ? (
        <Box flexGrow={1}>
          <HelpModal onClose={() => setShowHelp(false)} />
        </Box>
      ) : searchActive ? (
        <SearchOverlay matches={searchResults} focusIdx={searchFocusIdx} />
      ) : view === 'dashboard' ? (
        <Box flexGrow={1}>
          <Dashboard
            store={store}
            onSelectProject={(projectId, taskId) => {
              setPendingTarget(taskId ? { projectId, taskId } : { projectId });
              setView('explorer');
            }}
            onTextInputChange={setTextCapture}
          />
        </Box>
      ) : (
        <Box flexGrow={1}>
          <Explorer
            store={store}
            target={pendingTarget}
            onTargetHandled={handleTargetHandled}
            onTextInputChange={setTextCapture}
          />
        </Box>
      )}
      {/* Footer band (1 line) */}
      <StatusBar
        view={view}
        searchActive={searchActive}
        errorMessage={errorMessage}
      />
    </Box>
  );
}
