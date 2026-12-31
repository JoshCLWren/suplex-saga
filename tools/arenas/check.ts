import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { arena } from '../../src/data/arenaFile/arena';
import { readArena } from '../../src/data/arenaFile/check';
import { toJsonSchema } from '../../src/data/moveFile/schema';

const args = process.argv.slice(2);
if (args.length === 1 && args[0] === '--schema') {
  console.log(
    JSON.stringify({ $schema: 'https://json-schema.org/draft/2020-12/schema', ...toJsonSchema(arena.spec) }, null, 2)
  );
} else {
  const files = args.length
    ? args
    : readdirSync('arenas')
        .filter((f) => f.endsWith('.json') && !f.endsWith('.schema.json'))
        .map((f) => path.join('arenas', f));
  for (const file of files) {
    let problems: string[];
    try {
      const result = readArena(JSON.parse(readFileSync(file, 'utf8')));
      problems = result.ok ? [] : result.problems;
      if (result.ok && `${result.arena.id}.json` !== path.basename(file)) problems.push('id must match file name.');
    } catch (error) {
      problems = [String(error)];
    }
    console.log(problems.length ? `FAIL ${file}\n  ${problems.join('\n  ')}` : `ok   ${file}`);
    if (problems.length) process.exitCode = 1;
  }
}
