import { Text } from 'ink';
import type { Project } from '../../core/types.ts';
import { formatProjectSummary } from '../utils/dashboardFormat.ts';

interface ProjectSummaryBarProps {
  projects: Project[];
}

export default function ProjectSummaryBar({ projects }: ProjectSummaryBarProps) {
  const text = formatProjectSummary(projects);
  if (!text) return null;
  return <Text color="#8A8A9A">{text}</Text>;
}
