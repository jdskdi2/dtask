import { useState, useCallback, useEffect } from 'react';
import { Box, useInput, useStdout } from 'ink';
import TabBar from './components/TabBar.tsx';
import StatusBar from './components/StatusBar.tsx';
import Dashboard from './views/Dashboard.tsx';
import Explorer from './views/Explorer.tsx';
import HelpModal from './components/HelpModal.tsx';
import { getStore } from '../core/store.ts';

type View = 'dashboard' | 'explorer';

export default function App() {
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
  const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined);
  const store = getStore();

  useInput((_input: string, key) => {
    if (showHelp) {
      if (key.escape) {
        setShowHelp(false);
      }
      return;
    }

    if (searchActive) {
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
      return;
    }

    if (_input === 'q') {
      process.exit(0);
    }
  });

  const handleSearchExit = useCallback(() => {
    setSearchActive(false);
    setSearchQuery('');
  }, []);

  const handleSearchChange = useCallback((query: string) => {
    setSearchQuery(query);
  }, []);

  const handleError = useCallback((msg: string) => {
    setErrorMessage(msg);
    setTimeout(() => setErrorMessage(undefined), 5000);
  }, []);

  return (
    <Box flexDirection="column" height={termHeight}>
      <TabBar activeView={view} />
      {showHelp ? (
        <Box flexGrow={1}>
          <HelpModal onClose={() => setShowHelp(false)} />
        </Box>
      ) : view === 'dashboard' ? (
        <Box flexGrow={1}>
          <Dashboard
            onError={handleError}
            store={store}
            searchQuery={searchActive ? searchQuery : ''}
            onSelectProject={() => setView('explorer')}
          />
        </Box>
      ) : (
        <Box flexGrow={1}>
          <Explorer
            onError={handleError}
            store={store}
            searchQuery={searchActive ? searchQuery : ''}
          />
        </Box>
      )}
      <StatusBar
        view={view}
        searchActive={searchActive}
        searchQuery={searchQuery}
        onSearchChange={handleSearchChange}
        onSearchExit={handleSearchExit}
        errorMessage={errorMessage}
      />
    </Box>
  );
}
