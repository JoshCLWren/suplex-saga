import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { readMove } from '../../src/data/moveFile/check';
import { filePlayback } from '../../src/scenes/three/fromFile/matchPlayback';
import { defaults, physicalTimes } from './physicalCheck';
import { physicalModel } from './physicalModel';
import { joints, readHinge } from './hingeReading';

async function run([file, a, d, outcome, key, ...extra]: string[]) {
  if (!file || !a || !d || extra.length) throw Error('Usage: hinges <move.json> <attacker> <defender> [outcome [key]]');
  const raw = readFileSync(file);
  const data = readMove(JSON.parse(raw.toString()));
  if (!data.ok) throw Error(data.problems.join('; '));
  const [attacker, defender] = await Promise.all([physicalModel(a), physicalModel(d)]);
  const models = { attacker, defender };
  const men = { attacker: attacker.skeleton, defender: defender.skeleton };
  const findings = [];
  for (const result of data.move.results) {
    if (outcome && result.id !== outcome) continue;
    const player = filePlayback(men, data.move, result);
    for (const sample of physicalTimes(result, defaults.hz, key)) {
      player.draw(sample.seconds * 1000);
      for (const role of ['attacker', 'defender'] as const) {
        for (const joint of joints)
          findings.push({
            ...sample,
            outcome: result.id,
            role,
            model: models[role].id,
            ...readHinge(men[role], joint),
          });
      }
    }
  }
  if (!findings.length) throw Error('No matching samples');
  const status = findings.some((f) => f.status === 'fail')
    ? 'fail'
    : findings.some((f) => f.status === 'unknown')
      ? 'unknown'
      : 'pass';
  console.log(
    JSON.stringify({
      move: data.move.id,
      sha256: createHash('sha256').update(raw).digest('hex'),
      models: [attacker, defender].map(({ id, sha256 }) => ({ id, sha256 })),
      hz: defaults.hz,
      status,
      findings,
    })
  );
  process.exitCode = status === 'fail' ? 1 : status === 'unknown' ? 2 : 0;
}
run(process.argv.slice(2)).catch((error) => {
  console.error(JSON.stringify({ status: 'unknown', reason: String(error) }));
  process.exitCode = 2;
});
