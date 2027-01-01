import { expect, test } from 'vitest';
import { ordinaryPinFile } from '../src/scenes/battle/pinCover';
import { filePlayback } from '../src/scenes/three/fromFile/matchPlayback';
import { bindSelfOverlaps, clippingWarnings } from '../src/data/moveFile/clipping';
import { bodyCapsules } from '../src/scenes/three/fromFile/capsules';
import { physicalModel } from '../tools/moves/physicalModel';
import { geometrySample, lowest, regionBones } from '../tools/moves/physicalRegions';
import { selectSkinRegion, skinProximity } from '../tools/moves/skinProximity';

const yaws: (0 | 180)[] = [0, 180];
const depthSides: (1 | -1)[] = [-1, 1];

// Real source meshes at the held key: no collider-only assertion about foot placement.
// This is a sampled regression, not a claim that an entire pin clip is collision-free.
test.each([
  ['kojiro-sakamoto', 'tane-whakatau'],
  ['tane-whakatau', 'kojiro-sakamoto'],
])(
  'ordinary cover has mat support and leg clearance: %s over %s',
  async (attacker, defender) => {
    const [a, d] = await Promise.all([physicalModel(attacker), physicalModel(defender)]);
    const men = { attacker: a.skeleton, defender: d.skeleton };
    const capsules = () => [
      ...bodyCapsules('attacker', a.skeleton, a.profile.radii),
      ...bodyCapsules('defender', d.skeleton, d.profile.radii),
    ];
    const baseline = bindSelfOverlaps(capsules());
    for (const yaw of yaws) {
      for (const side of depthSides) {
        for (const variant of ['cover', 'hooked_leg'] as const) {
          const file = ordinaryPinFile(yaw, false, side, variant);
          const [result] = file.results;
          const held = result.poses.find((pose) => pose.id === result.heldPose);
          if (!held) throw Error('Ordinary cover missing held pose');
          filePlayback(men, file, result).draw(held.seconds * 1000);
          const aGeometry = geometrySample(a.meshes, true);
          const dGeometry = geometrySample(d.meshes, true);
          const floor = lowest(aGeometry.points);
          expect(floor).toBeDefined();
          expect(floor?.[1]).toBeGreaterThanOrEqual(-0.02);
          expect(floor?.[1]).toBeLessThan(0.05);
          const overlap = clippingWarnings(held.id, capsules(), 0.02, baseline).filter(
            (warning) => warning.inside.who !== warning.other.who
          );
          // A cover intentionally touches chest and shoulders; the hooked-leg
          // variant also cradles the receiver's shin with hand/forearm. Do not
          // permit the pinner's legs through the opponent.
          const leg = /thigh|shin|foot/;
          const hookContact = (warning: (typeof overlap)[number]) =>
            variant === 'hooked_leg' &&
            [warning.inside, warning.other].some(
              (part) => part.who === 'attacker' && /hand|forearm|upper_arm/.test(part.part)
            ) &&
            [warning.inside, warning.other].some((part) => part.who === 'defender' && /shin|thigh/.test(part.part));
          expect(
            overlap.filter(
              (warning) =>
                !hookContact(warning) &&
                ((warning.inside.who === 'attacker' && leg.test(warning.inside.part)) ||
                  (warning.other.who === 'attacker' && leg.test(warning.other.part)))
            )
          ).toEqual([]);
          expect(Math.max(0, ...overlap.map((warning) => warning.depthMetres))).toBeLessThan(0.12);
          const chest = skinProximity(
            { move: file.id, outcome: result.id, pose: held.id, seconds: held.seconds },
            selectSkinRegion(
              { role: 'attacker', model: attacker, part: 'chest', bones: regionBones.chest },
              aGeometry.skin
            ),
            selectSkinRegion(
              { role: 'defender', model: defender, part: 'chest', bones: regionBones.chest },
              dGeometry.skin
            )
          );
          expect(chest.kind).toBe('sampled');
          if (chest.kind === 'sampled') expect(chest.distanceMetres).toBeLessThan(0.06);
        }
      }
    }
  },
  30000
);
