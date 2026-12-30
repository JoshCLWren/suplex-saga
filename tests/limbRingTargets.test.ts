import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import type { Man } from '../src/data/moveFile/body';
import { readMove } from '../src/data/moveFile/check';
import { add, turn, type Vec } from '../src/data/moveFile/vec';
import { poseAt } from '../src/scenes/three/fromFile/pose';
import { referenceSkeleton } from '../tools/moves/referenceRig';

test('a diving wrestler stands both soles on the top turnbuckle including world-space target offsets', () => {
  const parsed = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!parsed.ok) throw Error(parsed.problems.join('\n'));
  const [stand] = parsed.move.results[0].poses;
  const men = { attacker: referenceSkeleton(), defender: referenceSkeleton() };
  const foot = (forward: number, right: number): Man['leftFoot'] => ({
    target: { kind: 'ring', part: 'top_turnbuckle', offset: { forward, up: 0, right } },
    touches: 'sole',
    slides: 'no',
    knee: null,
  });

  // Test-owned poses, including a valid 1 cm offset; editing a shipping move cannot change the fixture.
  for (const [height, forward] of [
    [2.13, 0],
    [1.95, 0.01],
  ]) {
    const attacker: Man = {
      ...structuredClone(stand.attacker),
      hips: { from: 'corner', forward: 0.12, up: height, right: 0 },
      leftFoot: foot(forward, -0.12),
      rightFoot: foot(forward, 0.12),
    };
    const pose = { attacker, defender: stand.defender };
    poseAt(men, () => ({ from: pose, to: pose, share: 0 }), 0, 'diving');

    // Independent ring geometry oracle: the diving corner is x = -1.5 and the pad y = 1.3.
    for (const [bone, right] of [
      ['foot_l', -0.12],
      ['foot_r', 0.12],
    ] as const) {
      const sole = add(men.attacker.at(bone), turn(men.attacker.turned(bone), [0, -men.attacker.stood(bone)[1], 0]));
      const expected: Vec = [-1.5 + forward, 1.3, right];
      sole.forEach((value, i) => expect(value).toBeCloseTo(expected[i], 5));
    }
  }
});
