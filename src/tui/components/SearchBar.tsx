import { Box, Text } from 'ink';
import { colors } from '../theme.ts';

interface SearchBarProps {
  view: 'dashboard' | 'explorer';
  searchActive: boolean;
  searchQuery: string;
}

export function SearchBar({ view, searchActive, searchQuery }: SearchBarProps) {
  const viewLabel = view === 'dashboard' ? 'Dashboard' : 'Explorer';

  if (searchActive) {
    return (
      <Box paddingX={1} height={1}>
        <Text bold color={colors.textMuted}>{'>'}</Text>
        <Text color={colors.text}>{searchQuery}</Text>
        <Text>_</Text>
      </Box>
    );
  }

  return (
    <Box paddingX={1} height={1}>
      <Text color={colors.text}>{viewLabel}</Text>
      <Text color={colors.textMuted}>  search: /</Text>
    </Box>
  );
}
