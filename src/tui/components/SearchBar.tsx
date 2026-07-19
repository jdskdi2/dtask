import { Box, Text } from 'ink';
import { colors } from '../theme.ts';

interface SearchBarProps {
  view: 'dashboard' | 'explorer';
  searchActive: boolean;
  searchQuery: string;
}

export function SearchBar({ view, searchActive, searchQuery }: SearchBarProps) {
  if (searchActive) {
    return (
      <Box paddingX={1} height={1}>
        <Text bold color={colors.textMuted}>{'search> '}</Text>
        <Text color={colors.text}>{searchQuery}</Text>
        <Text>_</Text>
      </Box>
    );
  }

  const tabLabel = view === 'dashboard' ? 'Dashboard' : 'Explorer';
  return (
    <Box paddingX={1} height={1}>
      <Text bold color={colors.secondary}>DTASK</Text>
      <Text color={colors.textMuted}>{`  ${tabLabel}`}</Text>
      <Text color={colors.textMuted}>  search: /</Text>
    </Box>
  );
}
