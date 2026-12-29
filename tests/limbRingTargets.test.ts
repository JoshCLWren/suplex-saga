import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import { momentAt } from '../src/data/moveFile/sample';
import { setSurfaceProfile } from '../src/scenes/three/fromFile/modelFit';
import { poseAt } from '../src/scenes/three/fromFile/pose';
import { referenceSkeleton } from '../tools/moves/referenceRig';

test('a foot targeting a ring part stands its sole on that part, in world metres', () => {
  const parsed = readMove(JSON.parse(readFileSync('moves/top_rope_splash.json', 'utf8')));
  if (!parsed.ok) throw Error(parsed.problems.join('\n'));
  const move = parsed.move,
    result = move.results[0];
  const men = { attacker: referenceSkeleton(), defender: referenceSkeleton() };
  setSurfaceProfile(men.attacker, {});
  setSurfaceProfile(men.defender, {});
  for (const pose of result.poses.slice(0, 2)) {
    poseAt(men, (t) => momentAt(move, result, t, 'medium', 'medium'), pose.seconds, move.category);
    // A diving move's corner is behind the attacker (x = -1.5); the top turnbuckle pad sits at y = 1.3.
    for (const [bone, right] of [
      ['foot_l', -0.12],
      ['foot_r', 0.12],
    ] as const) {
      const ankle = men.attacker.at(bone);
      expect(ankle[0]).toBeCloseTo(-1.5, 5);
      expect(ankle[2]).toBeCloseTo(right, 5);
      // The ankle sits its bind-pose height above the sole that targets the pad.
      expect(ankle[1] - men.attacker.stood(bone)[1]).toBeCloseTo(1.3, 5);
    }
  }
});
