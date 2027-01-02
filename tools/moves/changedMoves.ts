/** Move files the gate looks at: new, changed or renamed since the merge base with `base`. Nothing else is judged, so
 * no existing move is failed retroactively. */
import { execFileSync } from 'node:child_process';

export type Git = (...args: string[]) => string[];
const realGit: Git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).split('\n').filter(Boolean);

export function changedMoves(base: string, git: Git = realGit): string[] {
  const fork = git('merge-base', base, 'HEAD')[0];
  if (!fork) throw Error(`No merge base between ${base} and HEAD`);
  const list = [
    // Committed and uncommitted changes since the fork; deletions are not judged.
    ...git('diff', '--name-only', '--diff-filter=AMR', fork, '--', 'moves/*.json'),
    ...git('ls-files', '--others', '--exclude-standard', '--', 'moves/*.json'),
  ];
  return [...new Set(list)].filter((f) => /^moves\/[^/]+\.json$/.test(f)).sort();
}
