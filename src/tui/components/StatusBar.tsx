import { Box, Text } from 'ink';
import { colors } from '../theme.ts';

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

  const dashboardHints = 'Tab:Switch  \u2191\u2193/jk:Navigate  Space:Status  Enter:Open  r:Refresh  /:Search  N:New project';
  const explorerHints = 'Tab:Switch  \u2191\u2193/jk:Navigate  \u2190/h\u2192/l:Fold  Space:Status  e:Edit  E:Desc  d:Delete  /:Search  N/n:New';

  if (errorMessage) {
    return (
      <Box paddingX={1} borderTop borderColor={colors.border}>
        <Text color={colors.danger}>ERROR: {errorMessage}</Text>
      </Box>
    );
  }

  if (searchActive) {
    return (
      <Box paddingX={1} borderTop borderColor={colors.border}>
        <Text color={colors.textMuted}>search active                                    Esc:clear</Text>
      </Box>
    );
  }

  return (
    <Box paddingX={1} borderTop borderColor={colors.border}>
      <Text color={colors.textMuted}>
        {view === 'dashboard' ? dashboardHints : explorerHints}
      </Text>
    </Box>
  );
}
