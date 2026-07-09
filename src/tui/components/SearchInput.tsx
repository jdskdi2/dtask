import { Box, Text } from 'ink';

interface SearchInputProps {
  query: string;
  onChange: (query: string) => void;
  onExit: () => void;
}

export default function SearchInput({ query }: SearchInputProps) {
  return (
    <Box>
      <Text color="#8A8A9A">search{'>'} </Text>
      <Text color="#3A3A4A">{query}</Text>
      <Text>_</Text>
    </Box>
  );
}
