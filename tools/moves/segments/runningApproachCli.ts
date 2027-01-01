import { readFileSync } from 'node:fs';
import { readMove } from '../../../src/data/moveFile/check';
import { runningApproach, stationaryPartnerLibrary } from './runningApproach';

function read(path: string) {
  const checked = readMove(JSON.parse(readFileSync(path, 'utf8')));
  if (!checked.ok) throw Error(path + ': ' + checked.problems.join('; '));
  return checked.move;
}
const [candidatePath] = process.argv.slice(2);
if (!candidatePath) throw Error('Usage: runningApproachCli <candidate move JSON>');
const source = read('moves/running_lariat.json');
const candidate = read(candidatePath);
const sourceStart = source.results.find((r) => r.id === 'hit')?.poses[0];
const entry = candidate.results.find((r) => r.id === 'hit')?.poses[0];
if (!sourceStart || !entry) throw Error('Source and candidate must contain a hit pose');
const track = runningApproach(source, {
  hips: { ...entry.attacker.hips, up: sourceStart.attacker.hips.up },
  facing: entry.attacker.facing,
});
const library = stationaryPartnerLibrary(track, entry.defender, 'running_approach');
console.error(
  'Proposed segment only. Replaces the attacker entry pose (including hip height and support). ' +
    'Inspect both seam contracts and actual model geometry before composing a strike.'
);
console.log(JSON.stringify(library, null, 2));
