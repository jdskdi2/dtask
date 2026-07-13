import { Box, Text } from 'ink';
import type { Project } from '../../core/types.ts';
import { formatMilestoneLine, formatRiskLine } from '../utils/dashboardFormat.ts';

interface ProjectDetailProps {
  project: Project | null;
}

export default function ProjectDetail({ project }: ProjectDetailProps) {
  if (!project) {
    return (
      <Box flexDirection="column" paddingX={1}>
        <Text color="#8A8A9A">Select a project</Text>
      </Box>
    );
  }

  const milestoneLines = project.milestones.slice(0, 3).map(m => formatMilestoneLine(m));
  const riskLines = project.risks.map(r => formatRiskLine(r));

  return (
    <Box flexDirection="column" paddingX={1}>
      <Text bold color="#8A8A9A" wrap="truncate">
        {'Milestones (' + project.milestones.length + '):'}
      </Text>
      {milestoneLines.length === 0 ? (
        <Text color="#8A8A9A">  No milestones</Text>
      ) : (
        milestoneLines.map((line, i) => (
          <Text key={i} color="#3A3A4A">{line}</Text>
        ))
      )}

      <Box paddingTop={1}>
        <Text bold color="#8A8A9A" wrap="truncate">
          {'Risks (' + project.risks.length + '):'}
        </Text>
      </Box>
      {riskLines.length === 0 ? (
        <Text color="#8A8A9A">  No risks</Text>
      ) : (
        riskLines.map((line, i) => (
          <Text key={i} color="#3A3A4A">{line}</Text>
        ))
      )}
    </Box>
  );
}
