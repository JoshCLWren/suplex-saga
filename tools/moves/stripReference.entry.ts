/** The --reference branch of move:strip. Never loads private model packs or launches a browser. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { readMove } from '../../src/data/moveFile/check';
import { OUTCOMES, SIZES } from '../../src/data/moveFile/move';
import type { Size } from '../../src/data/moveFile/sample';
import { referenceStrip } from './stripReference';

const size = (s: string | undefined): Size => {
  const found = SIZES.find((value) => value === (s ?? 'medium'));
  if (!found) throw Error('Expected size: small, medium, or huge.');
  return found;
};

export function writeReferenceStrips(root: string, args: string[], scaled = false) {
  const [id, outcome = 'hit', attacker, defender, ...extra] = args;
  if (
    !id ||
    !/^[a-z][a-z0-9_]*$/.test(id) ||
    extra.length ||
    !(outcome === 'all' || OUTCOMES.some((o) => o === outcome))
  )
    throw Error(
      'Usage: pnpm move:strip <id> [--reference|--scaled-reference] [hit|miss|blocked|all] [attacker-size defender-size]'
    );
  const read = readMove(JSON.parse(readFileSync(path.join(root, 'moves', id + '.json'), 'utf8')));
  if (!read.ok) throw Error(read.problems.join('\n'));
  if (read.move.id !== id) throw Error('Move ID must match its file name.');
  const a = size(attacker),
    d = size(defender);
  const results = read.move.results.filter((r) => (outcome === 'all' || r.id === outcome) && r.poses.length);
  if (!results.length) throw Error(`${id} has no authored${outcome === 'all' ? '' : ' ' + outcome} poses`);
  const folder = path.join(root, 'node_modules/.cache');
  mkdirSync(folder, { recursive: true });
  const outputs = results.map((r) => {
    const file = path.join(folder, `${id}-${r.id}-${scaled ? 'scaled-reference' : 'reference'}-${a}-${d}.svg`);
    writeFileSync(file, referenceStrip(read.move, r, a, d, scaled));
    return file;
  });
  // 'all' lists the authored outcomes only; an omitted outcome is not a silent pass.
  if (outcome === 'all') {
    const missing = OUTCOMES.filter((o) => !results.some((r) => r.id === o));
    if (missing.length) console.log('No authored poses for: ' + missing.join(', '));
  }
  for (const file of outputs) console.log(file);
  console.log('Reference capsule pictures only (no wrestler meshes, clothing, props or ring).');
}
