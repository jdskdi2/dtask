import { Box, Text } from 'ink';
import type { ReactNode } from 'react';
import type { Project, Task } from '../../core/types.ts';
import { formatMilestoneLine, formatRiskLine, taskStatusSym } from '../utils/dashboardFormat.ts';

interface ProjectDetailProps {
  project: Project | null;
  scrollOffset: number;
  visibleLines: number;
  showDescription?: boolean;
  tasks?: Task[];
}

export function ProjectDetail({ project, scrollOffset, visibleLines, showDescription = false, tasks }: ProjectDetailProps) {
  if (!project) {
    return (
    <Box flexDirection="column" flexGrow={1} paddingX={1}>
        <Text color="#8A8A9A">Select a project</Text>
      </Box>
    );
  }

  const lines = buildContentLines(project, { showDescription, tasks });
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

interface ContentOptions {
  showDescription: boolean;
  tasks?: Task[];
}

export function countProjectDetailLines(project: Project, opts: ContentOptions): number {
  let count = 0;

  if (opts.showDescription && project.description) {
    count += 3;
  }

  count += project.milestones.length === 0 ? 1 : 1 + project.milestones.length;

  count += 1;

  count += project.risks.length === 0 ? 1 : 1 + project.risks.length;

  if (opts.tasks) {
    count += 1;
    count += opts.tasks.length === 0 ? 1 : 1 + opts.tasks.length;
  }

  return count;
}

function buildContentLines(project: Project, opts: ContentOptions): ReactNode[] {
  const lines: ReactNode[] = [];
  let key = 0;

  if (opts.showDescription && project.description) {
    lines.push(
      <Text key={key++} bold color="#8A8A9A" wrap="truncate">Description:</Text>,
    );
    lines.push(<Text key={key++} color="#3A3A4A" wrap="truncate">{project.description}</Text>);
    lines.push(<Text key={key++}> </Text>);
  }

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

  if (opts.tasks) {
    lines.push(<Text key={key++}> </Text>);
    if (opts.tasks.length === 0) {
      lines.push(<Text key={key++} color="#8A8A9A">  No tasks</Text>);
    } else {
      lines.push(
        <Text key={key++} bold color="#8A8A9A" wrap="truncate">
          {'Tasks (' + opts.tasks.length + '):'}
        </Text>,
      );
      for (const t of opts.tasks) {
        lines.push(
          <Text key={key++} color="#3A3A4A">
            {'  '}{taskStatusSym(t.status)} {t.title}
          </Text>,
        );
      }
    }
  }

  return lines;
}
