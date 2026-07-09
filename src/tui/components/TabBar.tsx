import { Box, Text } from 'ink';

interface TabBarProps {
  activeView: 'dashboard' | 'explorer';
}

export default function TabBar({ activeView }: TabBarProps) {
  return (
    <Box paddingX={1} justifyContent="space-between">
      <Box>
        <Box marginRight={1}>
          <Text backgroundColor={activeView === 'dashboard' ? '#B4D8E7' : undefined} color="#3A3A4A">
            {activeView === 'dashboard' ? ' [Dashboard] ' : '  Dashboard  '}
          </Text>
        </Box>
        <Box>
          <Text backgroundColor={activeView === 'explorer' ? '#B4D8E7' : undefined} color="#3A3A4A">
            {activeView === 'explorer' ? ' [Explorer] ' : '  Explorer  '}
          </Text>
        </Box>
      </Box>
      <Box>
        <Text color="#8A8A9A"> [?] Help  [Q] Quit</Text>
      </Box>
    </Box>
  );
}
