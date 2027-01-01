import { readFileSync } from 'node:fs';
import { readMove } from '../../../src/data/moveFile/check';
import { physicalModel } from '../../moves/physicalModel';
import { trial } from './trial';

async function run() {
  const read = readMove(JSON.parse(readFileSync('moves/iron_forearm.json', 'utf8')));
  if (!read.ok) throw Error(read.problems.join());
  const base = read.move.results.find((r) => r.id === 'hit')!.poses[0];
  const actors = await Promise.all(['kojiro-sakamoto', 'tane-whakatau', 'lazaro-echevarria'].map(physicalModel));
  const rows = [];
  for (const [i, model] of actors.entries()) {
    const other = actors[(i + 1) % actors.length];
    for (const swapped of [false, true]) {
      const pair = swapped ? { attacker: other, defender: model } : { attacker: model, defender: other };
      for (const arm of [false, true])
        for (const kind of ['ordinary', 'opposed', 'parallel', 'near-straight'] as const)
          rows.push(
            trial(pair, base, swapped ? 'defender' : 'attacker', swapped ? 'right' : 'left', arm, kind, !swapped)
          );
    }
  }
  console.log(JSON.stringify({ models: actors.map(({ id, sha256 }) => ({ id, sha256 })), rows }));
}
run().catch((e) => {
  console.error(JSON.stringify({ status: 'unknown', reason: String(e) }));
  process.exitCode = 2;
});
