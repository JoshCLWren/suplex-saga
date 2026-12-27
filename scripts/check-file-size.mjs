// Keeps source files small so several agents can work at once without merge conflicts.
// New files: at most LIMIT lines. Files already over it (file-size-baseline.json) may shrink, never grow.
// After splitting a big file, lower or delete its entry in the baseline.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const LIMIT = 400;
const baseline = JSON.parse(readFileSync(new URL('./file-size-baseline.json', import.meta.url), 'utf8'));
const errors = [];

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (path.endsWith('.ts')) check(path);
  }
}

function check(path) {
  const lines = readFileSync(path, 'utf8').split('\n').length;
  const allowed = Math.max(LIMIT, baseline[path] ?? 0);
  if (lines > allowed) {
    const why = baseline[path] ? `grew past its ${baseline[path]}-line baseline` : `is over ${LIMIT} lines`;
    errors.push(`${path}: ${lines} lines, ${why}. Put new behaviour in a new file (docs/agents/job-board.md).`);
  }
}

walk('src');
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`file sizes ok (limit ${LIMIT}, ${Object.keys(baseline).length} older files held at their size)`);
