// Prettier, on the files a change touches. A file that is new, or matched .prettierrc.json before, must still match.
// Files that never matched are left alone, so a two-line fix does not become a reformat of the whole file.
// Usage: node scripts/check-format.mjs [base]   (default origin/main; uncommitted and new files count too)
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { check, resolveConfig } from 'prettier';

const CODE = /^(?:(?:src|tests|scripts|tools)\/.+|[^/]+)\.(?:ts|mjs|js)$/;

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const lines = (text) => text.split('\n').filter(Boolean);

const from = git('merge-base', process.argv[2] ?? 'origin/main', 'HEAD').trim();
// "M<tab>path", "A<tab>path", or "R087<tab>old<tab>new"; a file git does not know yet counts as added
const changed = lines(git('diff', '--name-status', '-M', '--diff-filter=AMR', from))
  .map((line) => line.split('\t'))
  .map(([status, path, renamed]) => ({ path: renamed ?? path, before: status === 'A' ? null : path }))
  .concat(lines(git('ls-files', '--others', '--exclude-standard')).map((path) => ({ path, before: null })))
  .filter(({ path }) => CODE.test(path));

async function matches(source, path) {
  return check(source, { ...(await resolveConfig(path)), filepath: path });
}

const broken = [];
for (const { path, before } of changed) {
  if (await matches(readFileSync(path, 'utf8'), path)) continue;
  if (before === null || (await matches(git('show', `${from}:${before}`), before))) broken.push(path);
}

if (broken.length) {
  console.error(`Not formatted:\n  ${broken.join('\n  ')}\nRun: pnpm exec prettier --write ${broken.join(' ')}`);
  process.exit(1);
}
console.log(`format ok (${changed.length} changed code files)`);
