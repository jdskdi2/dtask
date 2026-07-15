import { Box, Text } from 'ink';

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
        <Text bold color="#8A8A9A">{'>'}</Text>
        <Text color="#3A3A4A">{searchQuery}</Text>
        <Text>_</Text>
      </Box>
    );
  }

  return (
    <Box paddingX={1} height={1}>
      <Text color="#3A3A4A">{viewLabel}</Text>
      <Text color="#8A8A9A">  search: /</Text>
    </Box>
  );
}
