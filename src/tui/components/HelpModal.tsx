import { Box, Text } from 'ink';
import { colors } from '../theme.ts';

interface HelpModalProps {
  onClose: () => void;
}

export function HelpModal({ onClose: _onClose }: HelpModalProps) {
  return (
    <Box
      flexDirection="column"
      paddingX={3}
      paddingY={2}
      backgroundColor={colors.helpBg}
    >
      <Text bold color={colors.text}>Keyboard Shortcuts</Text>

      <Box marginTop={1} flexDirection="column">
        <Text bold color={colors.textMuted}>Global</Text>
        <Text color={colors.text}>  <Text color={colors.primary}>Tab</Text>     Switch view (Dashboard ↔ Explorer)</Text>
        <Text color={colors.text}>  <Text color={colors.primary}>/</Text>      Search</Text>
        <Text color={colors.text}>  <Text color={colors.primary}>r</Text>      Refresh from disk</Text>
        <Text color={colors.text}>  <Text color={colors.primary}>?</Text>      Toggle help</Text>
        <Text color={colors.text}>  <Text color={colors.primary}>N</Text>      New project</Text>
        <Text color={colors.text}>  <Text color={colors.primary}>q/Ctrl+C</Text>  Quit</Text>
      </Box>

      <Box marginTop={1} flexDirection="column">
        <Text bold color={colors.textMuted}>Dashboard</Text>
        <Text color={colors.text}>  <Text color={colors.primary}>↑↓/jk</Text>  Navigate tasks (project follows)</Text>
        <Text color={colors.text}>  <Text color={colors.primary}>←/h →/l</Text>  Navigate projects</Text>
        <Text color={colors.text}>  <Text color={colors.primary}>Enter</Text>   Open project/task</Text>
        <Text color={colors.text}>  <Text color={colors.primary}>Space</Text>   Cycle selected task status</Text>
        <Text color={colors.text}>  <Text color={colors.primary}>N</Text>      New project</Text>
      </Box>

      <Box marginTop={1} flexDirection="column">
        <Text bold color={colors.textMuted}>Explorer</Text>
        <Text color={colors.text}>  <Text color={colors.primary}>↑↓/jk</Text>  Navigate tree</Text>
        <Text color={colors.text}>  <Text color={colors.primary}>←/h →/l</Text>  Fold/unfold project</Text>
        <Text color={colors.text}>  <Text color={colors.primary}>Enter</Text>   Open in detail panel</Text>
        <Text color={colors.text}>  <Text color={colors.primary}>Space</Text>   Cycle task status</Text>
        <Text color={colors.text}>  <Text color={colors.primary}>N</Text>      New project</Text>
        <Text color={colors.text}>  <Text color={colors.primary}>n</Text>      New task</Text>
        <Text color={colors.text}>  <Text color={colors.primary}>e</Text>      Edit title</Text>
        <Text color={colors.text}>  <Text color={colors.primary}>E</Text>      Edit description</Text>
        <Text color={colors.text}>  <Text color={colors.primary}>Ctrl+E</Text>  Open in external editor</Text>
        <Text color={colors.text}>  <Text color={colors.primary}>d</Text>      Delete</Text>
      </Box>
    </Box>
  );
}
