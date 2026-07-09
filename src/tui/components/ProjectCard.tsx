import { Box, Text } from 'ink';
import type { Project } from '../../core/types.ts';

interface ProjectCardProps {
  project: Project;
  selected: boolean;
}

export default function ProjectCard({ project, selected }: ProjectCardProps) {
  return (
    <Box
      width={30}
      height={7}
      flexDirection="column"
      paddingX={1}
      paddingY={1}
      borderStyle="round"
      backgroundColor={selected ? '#C8DFE8' : '#FEFCF8'}
    >
      <Text bold color="#3A3A4A">
        {project.milestones.length > 0 ? '\u25BC' : '\u25B6'} {project.title}
      </Text>
      {project.milestones.length > 0 ? (
        project.milestones.slice(0, 3).map((m, i) => {
          const sym = m.status === 'done' ? '\u2713' : m.status === 'active' ? '\u25CF' : '\u25CB';
          const color = m.status === 'done' ? '#B8E0C4' : m.status === 'active' ? '#B8D4E8' : '#8A8A9A';
          return (
            <Text key={i} color={color}>
              {' '}{sym} {m.date.slice(5)} {m.title}
            </Text>
          );
        })
      ) : (
        <Text color="#8A8A9A"> no milestones</Text>
      )}
    </Box>
  );
}
