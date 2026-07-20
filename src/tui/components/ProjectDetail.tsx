import { Box, Text } from 'ink';
import type { ReactNode } from 'react';
import type { Project, Task } from '../../core/types.ts';
import { taskStatusSym, milestoneSym, riskSym } from '../utils/dashboardFormat.ts';
import { colors, milestoneStatusColor, riskStatusColor } from '../theme.ts';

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
        <Text color={colors.textMuted}>Select a project</Text>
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
      {showUp && <Text color={colors.textMuted}>  ↑ {offset}</Text>}
      {visible}
      {showDown && <Text color={colors.textMuted}>  ↓ {remaining}</Text>}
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
      <Text key={key++} bold color={colors.textMuted} wrap="truncate">Description:</Text>,
    );
    lines.push(<Text key={key++} color={colors.text} wrap="truncate">{project.description}</Text>);
    lines.push(<Text key={key++}> </Text>);
  }

  if (project.milestones.length === 0) {
      lines.push(<Text key={key++} color={colors.textMuted}>  No milestones</Text>);
  } else {
    lines.push(
      <Text key={key++} bold color={colors.textMuted} wrap="truncate">
        {'Milestones (' + project.milestones.length + '):'}
      </Text>,
    );
    for (const m of project.milestones) {
      lines.push(
        <Text key={key++}>
          <Text color={milestoneStatusColor(m.status)}>{milestoneSym(m.status)}</Text>
          <Text color={colors.text}> {m.date.slice(5)} {m.title}</Text>
        </Text>,
      );
    }
  }

  lines.push(<Text key={key++}> </Text>);

  if (project.risks.length === 0) {
      lines.push(<Text key={key++} color={colors.textMuted}>  No risks</Text>);
  } else {
    lines.push(
      <Text key={key++} bold color={colors.textMuted} wrap="truncate">
        {'Risks (' + project.risks.length + '):'}
      </Text>,
    );
    for (const r of project.risks) {
      const sev = r.severity.charAt(0).toUpperCase() + r.severity.slice(1);
      lines.push(
        <Text key={key++}>
          <Text color={riskStatusColor(r.status)}>{riskSym(r.status)}</Text>
          <Text color={colors.text}> {sev}: {r.description}</Text>
        </Text>,
      );
    }
  }

  if (opts.tasks) {
    lines.push(<Text key={key++}> </Text>);
    if (opts.tasks.length === 0) {
      lines.push(<Text key={key++} color={colors.textMuted}>  No tasks</Text>);
    } else {
      lines.push(
        <Text key={key++} bold color={colors.textMuted} wrap="truncate">
          {'Tasks (' + opts.tasks.length + '):'}
        </Text>,
      );
      for (const t of opts.tasks) {
        lines.push(
          <Text key={key++} color={colors.text}>
            {'  '}{taskStatusSym(t.status)} {t.title}
          </Text>,
        );
      }
    }
  }

  return lines;
}

export function ProjectMilestonesRisks({ project }: { project: Project | null | undefined }) {
  if (!project) {
    return (
      <Box flexDirection="column">
        <Text color={colors.textMuted}>Select a project</Text>
      </Box>
    );
  }

  return (
    <Box flexDirection="column">
      <Text bold color={colors.textMuted}>Milestones ({project.milestones.length})</Text>
      {project.milestones.length === 0 ? (
        <Text color={colors.textMuted}>  No milestones</Text>
      ) : (
        project.milestones.map((m, i) => (
          <Text key={i}>
            <Text color={milestoneStatusColor(m.status)}>{milestoneSym(m.status)}</Text>
            <Text color={colors.text}> {m.date.slice(0, 10)}: {m.title}</Text>
          </Text>
        ))
      )}

      <Box marginTop={1}>
        <Text bold color={colors.textMuted}>Risks ({project.risks.length})</Text>
      </Box>
      {project.risks.length === 0 ? (
        <Text color={colors.textMuted}>  No risks</Text>
      ) : (
        project.risks.map((r, i) => {
          const sev = r.severity.charAt(0).toUpperCase() + r.severity.slice(1);
          return (
            <Text key={i}>
              <Text color={riskStatusColor(r.status)}>{riskSym(r.status)}</Text>
              <Text color={colors.text}> {sev}: {r.description}</Text>
            </Text>
          );
        })
      )}
    </Box>
  );
}
