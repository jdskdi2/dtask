import { useState, useCallback } from 'react';
import { Box, useInput } from 'ink';
import TabBar from './components/TabBar.tsx';
import StatusBar from './components/StatusBar.tsx';
import Dashboard from './views/Dashboard.tsx';
import Explorer from './views/Explorer.tsx';
import HelpModal from './components/HelpModal.tsx';
import { getStore } from '../core/store.ts';

type View = 'dashboard' | 'explorer';

export default function App() {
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

  const content = showHelp ? (
    <HelpModal onClose={() => setShowHelp(false)} />
  ) : (
    <Box flexDirection="column" flexGrow={1}>
      <TabBar activeView={view} />
      <Box flexGrow={1}>
        {view === 'dashboard' ? (
          <Dashboard
            onError={handleError}
            store={store}
            searchQuery={searchActive ? searchQuery : ''}
          />
        ) : (
          <Explorer
            onError={handleError}
            store={store}
            searchQuery={searchActive ? searchQuery : ''}
          />
        )}
      </Box>
    </Box>
  );

  return (
    <Box flexDirection="column" width="100%" height="100%">
      {content}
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
