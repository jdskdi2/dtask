import { Box, Text } from 'ink';
import type { Project, Task } from '../../core/types.ts';
import { fuzzyMatch } from '../utils/fuzzyMatch.ts';
import { colors, statusSym as taskStatusSym } from '../theme.ts';
import { SYM_TODO } from '../../core/symbols.ts';

export interface SearchMatch {
  type: 'project' | 'task';
  id: string;
  projectId?: string;
  title: string;
  subtitle: string;
  status?: Task['status'];
}

interface SearchOverlayProps {
  matches: SearchMatch[];
  focusIdx: number;
}

export function SearchOverlay({ matches, focusIdx }: SearchOverlayProps) {
  if (matches.length === 0) {
    return (
      <Box flexGrow={1} paddingX={2} paddingY={1}>
        <Text color={colors.textMuted}>No matches</Text>
      </Box>
    );
  }

  return (
    <Box flexGrow={1} flexDirection="column" paddingX={1} paddingY={1}>
      <Box borderStyle="round" borderColor={colors.border} flexDirection="column" paddingX={1} paddingY={1}>
        <Text bold color={colors.textMuted}> Tasks ({matches.filter(m => m.type === 'task').length})</Text>
  {matches.filter(m => m.type === 'task').map(m => {
          const gi = matches.findIndex(m2 => m2.id === m.id);
          return (
            <Text key={m.id} backgroundColor={gi === focusIdx ? colors.selected : undefined} color={colors.text}>
              {' '}{taskStatusSym(m.status ?? 'todo')} {m.title}
              <Text color={colors.textMuted}> {m.subtitle}</Text>
            </Text>
          );
        })}

        <Text bold color={colors.textMuted}> Projects ({matches.filter(m => m.type === 'project').length})</Text>
        {matches.filter(m => m.type === 'project').map(m => {
          const gi = matches.findIndex(m2 => m2.id === m.id);
          return (
            <Text key={m.id} backgroundColor={gi === focusIdx ? colors.selected : undefined} color={colors.text}>
              {' '}{SYM_TODO} {m.title}
              <Text color={colors.textMuted}> {m.subtitle}</Text>
            </Text>
          );
        })}

        <Box marginTop={1}>
          <Text color={colors.textMuted}>{matches.length} matches    {'\u2191\u2193'} j/k navigate  Enter</Text>
        </Box>
      </Box>
    </Box>
  );
}

export function collectSearchMatches(query: string, projects: Project[], tasks: Task[]): SearchMatch[] {
  const q = query.trim();
  if (!q) return [];

  const result: SearchMatch[] = [];
  const projectMap = new Map<string, Project>();
  for (const p of projects) {
    projectMap.set(p.id, p);
  }

  for (const t of tasks) {
    if (fuzzyMatch(q, t.title) || fuzzyMatch(q, t.description) || t.tags.some(tag => fuzzyMatch(q, tag))) {
      const proj = t.project ? projectMap.get(t.project) : undefined;
      const tags = t.tags.filter(tg => tg !== 'task');
      result.push({
        type: 'task',
        id: t.id,
        projectId: t.project,
        title: `${proj ? proj.title + '/' : ''}${t.title}`,
        subtitle: tags.length > 0 ? `[${tags.join(', ')}]` : '',
        status: t.status,
      });
    }
  }

  for (const p of projects) {
    if (fuzzyMatch(q, p.title) || fuzzyMatch(q, p.description) || p.tags.some(tag => fuzzyMatch(q, tag))) {
      const descMatch = fuzzyMatch(q, p.description) ? `"${p.description.slice(0, 40)}"` : '';
      result.push({
        type: 'project',
        id: p.id,
        title: p.title,
        subtitle: descMatch,
      });
    }
  }

  return result;
}
