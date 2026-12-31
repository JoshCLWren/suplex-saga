// pnpm move:tree check TREE [LIBRARY ...]
// pnpm move:tree compile TREE [LIBRARY ...]   prints resolved Move JSON; never overwrites files.
// pnpm move:tree schema tree|library         prints schema from the same typed definition.
import { readFileSync } from 'node:fs';
import { toJsonSchema } from '../../src/data/moveFile/schema';
import { readMoveTree } from './treeCompile';
import { moveLibrary, moveTree } from './treeSpec';

const input = (file: string): unknown => JSON.parse(readFileSync(file, 'utf8'));
function run([command, file, ...rest]: string[]) {
  if (command === 'schema' && ['tree', 'library'].includes(file) && !rest.length) {
    const schema = file === 'tree' ? moveTree : moveLibrary;
    console.log(
      JSON.stringify({ $schema: 'https://json-schema.org/draft/2020-12/schema', ...toJsonSchema(schema.spec) }, null, 2)
    );
    return;
  }
  if (!file || (command !== 'check' && command !== 'compile'))
    throw new Error('Usage: check|compile TREE [LIBRARY ...] or schema tree|library');
  const result = readMoveTree(input(file), rest.map(input));
  if (!result.ok) throw new Error(result.problems.join('\n'));
  console.log(command === 'compile' ? JSON.stringify(result.move, null, 2) : `ok   ${result.move.id}`);
}
try {
  run(process.argv.slice(2));
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
