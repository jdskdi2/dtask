import { useState, useEffect } from 'react';
import { Text } from 'ink';
import { exec } from 'child_process';
import { colors } from '../theme.ts';

interface GitHubStatsProps {
  repo: string;
  refreshKey: number;
}

export function GitHubStats({ repo, refreshKey }: GitHubStatsProps) {
  const [issues, setIssues] = useState<number | null>(null);
  const [prs, setPrs] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    exec(`gh issue list -R ${repo} --json id --jq 'length'`, (_err, stdout) => {
      if (cancelled) return;
      const n = parseInt(stdout.trim(), 10);
      if (!Number.isNaN(n)) setIssues(n);
    });

    exec(`gh pr list -R ${repo} --json id --jq 'length'`, (_err, stdout) => {
      if (cancelled) return;
      const n = parseInt(stdout.trim(), 10);
      if (!Number.isNaN(n)) setPrs(n);
    });

    return () => { cancelled = true; };
  }, [repo, refreshKey]);

  if (issues === null && prs === null) return null;

  return (
    <Text color={colors.textMuted}>
      {issues !== null ? <Text> ●{issues} issues</Text> : null}
      {prs !== null ? <Text> ◆{prs} PRs</Text> : null}
    </Text>
  );
}
