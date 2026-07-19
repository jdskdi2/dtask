import { useState, useCallback, useEffect, useMemo } from 'react';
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
  const [termHeight, setTermHeight] = useState(stdout.rows - 1);

  useEffect(() => {
    function onResize() {
      setTermHeight(stdout.rows - 1);
    }
    stdout.on('resize', onResize);
    return () => { stdout.off('resize', onResize); };
  }, [stdout]);

  const [view, setView] = useState<View>('dashboard');
  const [showHelp, setShowHelp] = useState(false);
  const [searchActive, setSearchActive] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocusIdx, setSearchFocusIdx] = useState(0);
  const [pendingTarget, setPendingTarget] = useState<{ projectId: string; taskId?: string } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined);
  const store = getStore();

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

  const handleError = useCallback((msg: string) => {
    setErrorMessage(msg);
    setTimeout(() => setErrorMessage(undefined), 5000);
  }, []);

  useInput((_input: string, key) => {
    if (showHelp) {
      if (key.escape) {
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
        const selected = searchResults[searchFocusIdx];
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
        setSearchFocusIdx(i => {
          if (i >= searchResults.length - 1) return i;
          const cur = searchResults[i];
          const nxt = searchResults[i + 1];
          if (cur && nxt && cur.type !== nxt.type) return i;
          return i + 1;
        });
        return;
      }
      if (key.upArrow || _input === 'k') {
        setSearchFocusIdx(i => {
          if (i <= 0) return 0;
          const cur = searchResults[i];
          const prev = searchResults[i - 1];
          if (cur && prev && cur.type !== prev.type) return i;
          return i - 1;
        });
        return;
      }
      if (_input.length === 1 && _input >= ' ') {
        setSearchQuery(q => q + _input);
        setSearchFocusIdx(0);
      }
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
    <Box flexDirection="column" height={termHeight}>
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
            onError={handleError}
            store={store}
            onSelectProject={() => setView('explorer')}
          />
        </Box>
      ) : (
        <Box flexGrow={1}>
          <Explorer
            onError={handleError}
            store={store}
            target={pendingTarget}
            onTargetHandled={handleTargetHandled}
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
