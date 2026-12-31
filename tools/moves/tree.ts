// pnpm move:tree check TREE [LIBRARY ...]
// pnpm -s move:tree compile TREE [LIBRARY ...]   prints resolved Move JSON; never overwrites files.
// pnpm move:tree verify TREE MOVE [LIBRARY ...]  check resolved semantics against an explicit saved move.
// pnpm -s move:tree schema tree|library         prints schema from the same typed definition.
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { readMove } from '../../src/data/moveFile/check';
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
  if (!file || !['check', 'compile', 'verify'].includes(command) || (command === 'verify' && !rest.length))
    throw new Error('Usage: check|compile TREE [LIBRARY ...], verify TREE MOVE [LIBRARY ...], or schema tree|library');
  const expected = command === 'verify' ? rest.shift() : undefined;
  const result = readMoveTree(input(file), rest.map(input));
  if (!result.ok) throw new Error(result.problems.join('\n'));
  if (expected) {
    const actual = readMove(input(expected));
    if (!actual.ok) throw new Error(actual.problems.join('\n'));
    if (!isDeepStrictEqual(result.move, actual.move)) throw new Error(`resolved move differs from "${expected}".`);
  }
  console.log(command === 'compile' ? JSON.stringify(result.move, null, 2) : `ok   ${result.move.id}`);
}

try {
  run(process.argv.slice(2));
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
