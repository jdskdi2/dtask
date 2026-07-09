import { Box, Text } from 'ink';

interface HelpModalProps {
  onClose: () => void;
}

export default function HelpModal({ onClose: _onClose }: HelpModalProps) {
  return (
    <Box
      flexDirection="column"
      paddingX={3}
      paddingY={2}
      backgroundColor="#FEFCF8"
    >
      <Text bold color="#3A3A4A">Keyboard Shortcuts</Text>

      <Box marginTop={1} flexDirection="column">
        <Text bold color="#8A8A9A">Global</Text>
        <Text color="#3A3A4A">  <Text color="#B4D8E7">Tab</Text>     Switch view (Dashboard \u2194 Explorer)</Text>
        <Text color="#3A3A4A">  <Text color="#B4D8E7">/</Text>      Search</Text>
        <Text color="#3A3A4A">  <Text color="#B4D8E7">r</Text>      Refresh from disk</Text>
        <Text color="#3A3A4A">  <Text color="#B4D8E7">?</Text>      Toggle help</Text>
        <Text color="#3A3A4A">  <Text color="#B4D8E7">q/Ctrl+C</Text>  Quit</Text>
      </Box>

      <Box marginTop={1} flexDirection="column">
        <Text bold color="#8A8A9A">Dashboard</Text>
        <Text color="#3A3A4A">  <Text color="#B4D8E7">\u2191\u2193/jk</Text>  Navigate sections</Text>
        <Text color="#3A3A4A">  <Text color="#B4D8E7">Enter</Text>   Open project/task</Text>
        <Text color="#3A3A4A">  <Text color="#B4D8E7">Space</Text>   Cycle task status</Text>
      </Box>

      <Box marginTop={1} flexDirection="column">
        <Text bold color="#8A8A9A">Explorer</Text>
        <Text color="#3A3A4A">  <Text color="#B4D8E7">\u2191\u2193/jk</Text>  Navigate tree</Text>
        <Text color="#3A3A4A">  <Text color="#B4D8E7">\u2190/h \u2192/l</Text>  Fold/unfold project</Text>
        <Text color="#3A3A4A">  <Text color="#B4D8E7">Enter</Text>   Open in detail panel</Text>
        <Text color="#3A3A4A">  <Text color="#B4D8E7">Space</Text>   Cycle task status</Text>
        <Text color="#3A3A4A">  <Text color="#B4D8E7">n</Text>      New task</Text>
        <Text color="#3A3A4A">  <Text color="#B4D8E7">e</Text>      Edit task</Text>
        <Text color="#3A3A4A">  <Text color="#B4D8E7">Ctrl+E</Text>  Open in external editor</Text>
        <Text color="#3A3A4A">  <Text color="#B4D8E7">d</Text>      Delete</Text>
      </Box>
    </Box>
  );
}
