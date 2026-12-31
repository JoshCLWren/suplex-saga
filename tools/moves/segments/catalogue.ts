import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { readMove } from '../../../src/data/moveFile/check';
import { OUTCOMES, type Move } from '../../../src/data/moveFile/move';
import { readMoveTree } from '../treeCompile';
import { decompose } from './extract';
export function completeMoves(dir = 'moves'): Move[] {
  const files: Move[] = [];
  for (const name of readdirSync(dir)
    .sort()
    .filter((n) => n.endsWith('.json') && n !== 'move.schema.json')) {
    const input: unknown = JSON.parse(readFileSync(join(dir, name), 'utf8'));
    const checked = readMove(input);
    if (!checked.ok) throw Error(name + ': ' + checked.problems.join('; '));
    if (OUTCOMES.every((o) => checked.move.results.some((r) => r.id === o && r.poses.length))) files.push(checked.move);
  }
  return files;
}
export function verify(source: Move, corpus: Move[]) {
  const parts = decompose(source, corpus);
  const result = readMoveTree(parts.tree, parts.libraries);
  if (!result.ok) throw Error(source.id + ': ' + result.problems.join('; '));
  if (!isDeepStrictEqual(source, result.move)) throw Error('Non-identical round trip: ' + source.id);
  return parts;
}
