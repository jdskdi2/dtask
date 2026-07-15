import { Box, Text } from 'ink';

interface StatusBarProps {
  view: 'dashboard' | 'explorer';
  searchActive: boolean;
  errorMessage?: string;
}

export function StatusBar({
  view,
  searchActive,
  errorMessage,
}: StatusBarProps) {

  const dashboardHints = 'Tab:Switch  \u2191\u2193/jk:Navigate  Space:Status  Enter:Open  r:Refresh  /:Search';
  const explorerHints = 'Tab:Switch  \u2191\u2193/jk:Navigate  \u2190/h\u2192/l:Fold  Space:Status  e:Edit  d:Delete  /:Search';

  if (errorMessage) {
    return (
      <Box paddingX={1}>
        <Text color="#E8B4B4">ERROR: {errorMessage}</Text>
      </Box>
    );
  }

  if (searchActive) {
    return (
      <Box paddingX={1}>
        <Text color="#8A8A9A">search active                                    Esc:clear</Text>
      </Box>
    );
  }

  return (
    <Box paddingX={1}>
      <Text color="#8A8A9A">
        {view === 'dashboard' ? dashboardHints : explorerHints}
      </Text>
    </Box>
  );
}
