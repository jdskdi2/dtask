import { Box, Text } from 'ink';
import type { ReactNode } from 'react';
import type { Project } from '../../core/types.ts';
import { formatMilestoneLine, formatRiskLine } from '../utils/dashboardFormat.ts';

interface ProjectDetailProps {
  project: Project | null;
  scrollOffset: number;
  visibleLines: number;
}

export default function ProjectDetail({ project, scrollOffset, visibleLines }: ProjectDetailProps) {
  if (!project) {
    return (
    <Box flexDirection="column" flexGrow={1} paddingX={1}>
        <Text color="#8A8A9A">Select a project</Text>
      </Box>
    );
  }

  const lines = buildContentLines(project);
  const total = lines.length;
  const maxScroll = Math.max(0, total - visibleLines);
  const offset = Math.min(scrollOffset, maxScroll);

  const showUp = offset > 0;
  const showDown = offset + visibleLines < total;
  const indicatorCount = (showUp ? 1 : 0) + (showDown ? 1 : 0);
  const contentSlots = visibleLines - indicatorCount;

  const windowEnd = Math.min(total, offset + contentSlots);
  const visible = lines.slice(offset, windowEnd);
  const remaining = total - offset - contentSlots;

  return (
    <Box flexDirection="column" flexGrow={1} paddingX={1}>
      {showUp && <Text color="#8A8A9A">  ↑ {offset}</Text>}
      {visible}
      {showDown && <Text color="#8A8A9A">  ↓ {remaining}</Text>}
      <Box flexGrow={1} />
    </Box>
  );
}

function buildContentLines(project: Project): ReactNode[] {
  const lines: ReactNode[] = [];
  let key = 0;

  if (project.milestones.length === 0) {
    lines.push(<Text key={key++} color="#8A8A9A">  No milestones</Text>);
  } else {
    lines.push(
      <Text key={key++} bold color="#8A8A9A" wrap="truncate">
        {'Milestones (' + project.milestones.length + '):'}
      </Text>,
    );
    for (const m of project.milestones) {
      lines.push(<Text key={key++} color="#3A3A4A">{formatMilestoneLine(m)}</Text>);
    }
  }

  lines.push(<Text key={key++}> </Text>);

  if (project.risks.length === 0) {
    lines.push(<Text key={key++} color="#8A8A9A">  No risks</Text>);
  } else {
    lines.push(
      <Text key={key++} bold color="#8A8A9A" wrap="truncate">
        {'Risks (' + project.risks.length + '):'}
      </Text>,
    );
    for (const r of project.risks) {
      lines.push(<Text key={key++} color="#3A3A4A">{formatRiskLine(r)}</Text>);
    }
  }

  return lines;
}
