// pnpm move:check [files...]   With no files, checks every move in moves/.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { readMove } from '../../src/data/moveFile/check';

const given = process.argv.slice(2);
const files = given.length
  ? given
  : readdirSync('moves')
      .filter((f) => f.endsWith('.json') && !f.endsWith('.schema.json'))
      .map((f) => path.join('moves', f));

for (const file of files) {
  let problems: string[];
  try {
    const read = readMove(JSON.parse(readFileSync(file, 'utf8')));
    problems = read.ok ? [] : read.problems;
    if (read.ok && `${read.move.id}.json` !== path.basename(file))
      problems = [`id "${read.move.id}" must match the file name.`];
  } catch (error) {
    problems = [String(error)];
  }
  console.log(problems.length ? `FAIL ${file}\n  ${problems.join('\n  ')}` : `ok   ${file}`);
  if (problems.length) process.exitCode = 1;
}
