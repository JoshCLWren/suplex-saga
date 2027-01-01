import { expect, test } from 'vitest';
import { physicalModel } from '../tools/moves/physicalModel';
import { bodyCapsules } from '../src/scenes/three/fromFile/capsules';
import { filePlayback } from '../src/scenes/three/fromFile/matchPlayback';
import { crossesRopePlane, nativeRopeContact, rememberNativeRopeContact } from '../src/scenes/stage/nativeRopeContact';
import { ARENA_RING_BOUNDS, stageRingGeometry } from '../src/scenes/battle/ringGeometry';
import { readMove } from '../src/data/moveFile/check';
import camel from '../moves/camel_clutch.json';
import type { CombatUnit } from '../src/scenes/battle/types';
import type { PairScene } from '../src/scenes/three/pairRenderer';
import type { PlayOptions, RingGeometry } from '../src/scenes/stage/types';
import type { Capsule } from '../src/data/moveFile/clipping';

const ring: RingGeometry = {
  left: 0,
  right: 500,
  top: 0,
  bottom: 400,
  postLeft: 0,
  postRight: 500,
  postY: 0,
  nativeDepth: { at: (y) => (y - 200) / 100, floor: (z) => 200 + z * 100, halfX: 2.5, halfZ: 2 },
  interiorAt: () => [0, 500],
};
const shape: Capsule = { who: 'defender', part: 'head', start: [0, 0.3, 0], end: [0, 0.4, 0], radius: 0.15 };
const at = { origin: 250, floor: 200, metre: 100, dir: 1 as const };

test('only a defender actually crossing a rope plane counts, without staging padding or root distance', () => {
  expect(crossesRopePlane([shape], at, ring)).toBe(false);
  expect(crossesRopePlane([shape], { ...at, origin: 16 }, ring)).toBe(false);
  expect(crossesRopePlane([shape], { ...at, origin: 14 }, ring)).toBe(true);
  expect(crossesRopePlane([shape], { ...at, floor: 386 }, ring)).toBe(true);
  expect(crossesRopePlane([{ ...shape, who: 'attacker' }], { ...at, floor: 396 }, ring)).toBe(false);
});

test('contact marker is from the actual held key and tied to the current pair, not stale prior animation', () => {
  const attacker = {} as CombatUnit,
    target = {} as CombatUnit;
  const scene = { file: { held: 1000 }, capsulesAt: () => [shape] } as unknown as PairScene;
  const o = { attacker, target, move: { id: 'camel_clutch' }, outcome: 'land' } as PlayOptions;
  rememberNativeRopeContact(o, scene, { ...at, origin: 14 }, ring);
  expect(nativeRopeContact(attacker, target, 'camel_clutch')).toBe(true);
  expect(nativeRopeContact(attacker, {} as CombatUnit, 'camel_clutch')).toBe(false);
  expect(nativeRopeContact(attacker, target, 'roll_up')).toBe(false);
  rememberNativeRopeContact(o, scene, at, ring);
  expect(nativeRopeContact(attacker, target, 'camel_clutch')).toBe(false);
  rememberNativeRopeContact({ ...o, outcome: 'block' }, scene, { ...at, origin: 14 }, ring);
  expect(nativeRopeContact(attacker, target, 'camel_clutch')).toBe(false);
});

test.each([
  ['preecha-rattanakul', 'haoran-deng'],
  ['haoran-deng', 'preecha-rattanakul'],
])(
  'actual held Camel Clutch geometry distinguishes a forced corner contact from center, %s vs %s',
  async (aId, bId) => {
    const [a, b] = await Promise.all([physicalModel(aId), physicalModel(bId)]);
    const read = readMove(camel);
    if (!read.ok) throw Error(read.problems.join('; '));
    const file = read.move,
      result = file.results.find((x) => x.id === 'hit')!;
    const motion = filePlayback({ attacker: a.skeleton, defender: b.skeleton }, file, result, {
      defenderKnockout: true,
    });
    motion.draw(motion.held!);
    const shapes = bodyCapsules('defender', b.skeleton, b.profile.radii);
    const mat = { left: 283.375, right: 740.625, top: 301.25, bottom: 394 };
    const bounds = ARENA_RING_BOUNDS.arena_indie;
    const width = (mat.right - mat.left) / (bounds.matRight - bounds.matLeft),
      height = (mat.bottom - mat.top) / (bounds.matBottom - bounds.matTop);
    const actual = stageRingGeometry(
      mat,
      bounds,
      { left: mat.left - width * bounds.matLeft, top: mat.top - height * bounds.matTop, width, height },
      true,
      true
    );
    const metre = 119.07695878181562;
    for (const dir of [-1, 1] as const) {
      const center = { origin: 512, floor: actual.nativeDepth!.floor(0), metre, dir };
      expect(crossesRopePlane(shapes, center, actual)).toBe(false);
      const cornerFloor = actual.nativeDepth!.floor(-dir * (actual.nativeDepth!.halfZ - 0.03));
      const span = actual.interiorAt!(cornerFloor);
      expect(
        crossesRopePlane(
          shapes,
          { origin: dir === -1 ? span[0] + 0.03 * metre : span[1] - 0.03 * metre, floor: cornerFloor, metre, dir },
          actual
        )
      ).toBe(true);
    }
  },
  30000
);
