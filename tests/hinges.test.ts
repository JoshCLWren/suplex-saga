import { expect, test } from 'vitest';
import { about, arc, cross, stance, sub, turn, unit, type Vec } from '../src/data/moveFile/vec';
import { physicalModel } from '../tools/moves/physicalModel';
import { joints, readHinge } from '../tools/moves/hingeReading';
import { rig } from './support/rig';

// Same control excursion as the pinned Neko probe (#1012), never a decision threshold.
const excursion = 40;
test.each(['kojiro-sakamoto', 'tane-whakatau', 'lazaro-echevarria'])(
  '%s actual posed bone directions',
  async (id) => {
    const { skeleton: man } = await physicalModel(id);
    for (const joint of joints) {
      const leg = joint.endsWith('knee'),
        side = joint.startsWith('left') ? 'l' : 'r';
      const [a, b, c] = (leg ? ['thigh', 'calf', 'foot'] : ['upperarm', 'lowerarm', 'hand']).map((n) => n + '_' + side);
      man.reset();
      expect(readHinge(man, joint).status).not.toBe('fail');
      const upper = unit(sub(man.at(b), man.at(a)));
      const lower = sub(man.at(c), man.at(b));
      // Construct known geometric bends from straight, independent of the rig's bind flexion.
      const towards: Vec = leg ? [-1, 0, 0] : lower;
      const hingeAxis = unit(cross(upper, towards));
      function pose(axis: Vec, degrees: number) {
        man.reset();
        man.turnBone(b, arc(lower, turn(about(axis, degrees), upper)));
        return readHinge(man, joint);
      }
      expect(pose(hingeAxis, 0).status).toBe('unknown');
      expect(pose(cross(upper, hingeAxis), excursion)).toMatchObject({
        status: 'unknown',
        reason: 'Predominantly sideways',
      });
      for (const sign of [1, -1]) {
        const row = pose(hingeAxis, sign * excursion);
        expect(row.status, JSON.stringify(row)).toBe(sign === 1 ? 'pass' : 'fail');
        if (!('current' in row)) throw Error(row.reason);
        expect(row.current.flexionDegrees).toBeCloseTo(excursion);
        expect(row.bind.flexionDegrees).toBeGreaterThan(0);
        // Rotate the whole actor, then twist the distal bone about its own length.
        man.stand(stance(90, 180, 90), [1, 2, 3]);
        man.turnBone(b, about(sub(man.at(c), man.at(b)), excursion));
        const moved = readHinge(man, joint);
        expect(moved.status).toBe(row.status);
        if (!('current' in moved)) throw Error(moved.reason);
        expect(moved.current.signedDegrees).toBeCloseTo(row.current.signedDegrees);
        expect(readHinge(man, joint)).toEqual(moved);
      }
    }
  },
  60000
);

test('unavailable bone, collapsed toe reference and invalid frame cannot pass', () => {
  const man = rig();
  const base = {
    has: man.has.bind(man),
    at: man.at.bind(man),
    stood: man.stood.bind(man),
    turned: man.turned.bind(man),
  };
  expect(readHinge({ ...base, has: () => false }, 'left_knee').status).toBe('unknown');
  expect(readHinge({ ...base, stood: (n) => man.stood(n === 'ball_l' ? 'foot_l' : n) }, 'left_knee').status).toBe(
    'unknown'
  );
  expect(readHinge({ ...base, turned: () => [NaN, 0, 0, 1] }, 'left_knee').status).toBe('unknown');
});
