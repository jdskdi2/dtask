import { useState, useEffect } from 'react';
import { Text } from 'ink';
import { execFile } from 'child_process';
import { colors } from '../theme.ts';
import { SYM_DONE, SYM_PR } from '../../core/symbols.ts';

interface GitHubStatsProps {
  repo: string;
  refreshKey: number;
}

export function GitHubStats({ repo, refreshKey }: GitHubStatsProps) {
  const [issues, setIssues] = useState<number | null>(null);
  const [prs, setPrs] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    execFile('gh', ['issue', 'list', '-R', repo, '--json', 'id', '--jq', 'length'], (_err, stdout) => {
      if (cancelled) return;
      const n = parseInt(stdout.trim(), 10);
      if (!Number.isNaN(n)) setIssues(n);
    });

    execFile('gh', ['pr', 'list', '-R', repo, '--json', 'id', '--jq', 'length'], (_err, stdout) => {
      if (cancelled) return;
      const n = parseInt(stdout.trim(), 10);
      if (!Number.isNaN(n)) setPrs(n);
    });

    return () => { cancelled = true; };
  }, [repo, refreshKey]);

  if (issues === null && prs === null) return null;

  return (
    <Text color={colors.textMuted}>
      {issues !== null ? <Text> {SYM_DONE}{issues} issues</Text> : null}
      {prs !== null ? <Text> {SYM_PR}{prs} PRs</Text> : null}
    </Text>
  );
}
