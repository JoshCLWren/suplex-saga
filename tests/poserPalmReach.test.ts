import { Bone, Group, Quaternion } from 'three';
import { expect, test } from 'vitest';
import fixture from './fixtures/body_slam.json';
import { readMove } from '../src/data/moveFile/check';
import type { Man } from '../src/data/moveFile/body';
import { dot, length, mix, scale, sub, turn, unit, type Vec } from '../src/data/moveFile/vec';
import { Skeleton } from '../src/scenes/three/fromFile/skeleton';
import { referenceSkeleton } from '../tools/moves/referenceRig';
import { REFERENCE_BONES } from '../tools/moves/referenceBind';
import { filePlayback } from '../src/scenes/three/fromFile/matchPlayback';
import { measuredSize, surfaceAt } from '../src/scenes/three/fromFile/modelFit';
import { poseMen } from '../src/scenes/three/fromFile/pose';
import { rig } from './support/rig';

const base = () => {
  const checked = readMove(fixture);
  if (!checked.ok) throw Error(checked.problems.join('\n'));
  return structuredClone(checked.move);
};
function scaledRig(height: number, bentPalm = false) {
  const factor = (height - 0.14) / 1.66;
  const root = new Group(),
    points = new Map<string, Bone>();
  for (const spec of REFERENCE_BONES) {
    const b = new Bone();
    b.name = spec.name;
    const offset: Vec = bentPalm && spec.name === 'middle_01_r' ? [0.03, -0.07, 0.015] : spec.offset;
    b.position.set(...scale(offset, factor));
    (spec.parent ? points.get(spec.parent)! : root).add(b);
    points.set(spec.name, b);
  }
  return new Skeleton({ Group, Quaternion }, root);
}
const palm = (man: Skeleton, side: 'l' | 'r' = 'r') => mix(man.at('hand_' + side), man.at('middle_01_' + side), 0.6);
const near = (actual: Vec, expected: Vec, tolerance = 1e-5) =>
  expect(length(sub(actual, expected))).toBeLessThan(tolerance);
function lengths(man: Skeleton, side: 'l' | 'r' = 'r') {
  expect(length(sub(man.at('lowerarm_' + side), man.at('upperarm_' + side)))).toBeCloseTo(
    man.span('upperarm_' + side, 'lowerarm_' + side),
    8
  );
  expect(length(sub(man.at('hand_' + side), man.at('lowerarm_' + side)))).toBeCloseTo(
    man.span('lowerarm_' + side, 'hand_' + side),
    8
  );
  expect(length(sub(man.at('middle_01_' + side), man.at('hand_' + side)))).toBeCloseTo(
    man.span('hand_' + side, 'middle_01_' + side),
    8
  );
}

// Independent of the mutable move library: reproduced European Uppercut's folded guard as an explicit fixture.
test('a near-shoulder authored palm reaches its feasible target for both directions of a size mismatch', () => {
  const move = base(),
    result = move.results[0],
    p = structuredClone(result.poses[0]);
  p.attacker.hips = { from: 'start', forward: -0.02, up: 0.96, right: 0 };
  p.defender.hips = { from: 'start', forward: 0.8, up: 0.94, right: 0 };
  p.defender.facing = 180;
  p.defender.pitch = 0;
  p.defender.roll = 0;
  p.defender.chest = { bend: -25, side: 0, twist: 0 };
  p.defender.rightHand = {
    shape: 'open',
    target: { kind: 'space', from: 'start', forward: 0.86, up: 1.45, right: -0.22 },
    palm: null,
    elbow: { forward: -0.65, up: -0.71, right: 0.27 },
  };
  p.defender.leftHand = {
    ...structuredClone(p.defender.rightHand),
    target: { kind: 'space', from: 'start', forward: 0.86, up: 1.45, right: 0.22 },
    elbow: { forward: -0.65, up: -0.71, right: -0.27 },
  };
  result.poses = [p, { ...structuredClone(p), id: 'folded_guard', seconds: 1, ease: 'steady' }];
  move.sizeOverrides = [];
  const pairings: Array<[number, number]> = [
    [1.58, 2.15],
    [2.15, 1.58],
    [1.8, 1.8],
    [2.15, 2.15],
    [1.58, 1.58],
  ];
  for (const [a, d] of pairings) {
    const men = { attacker: scaledRig(a), defender: scaledRig(d) };
    const player = filePlayback(men, move, result);
    player.draw(1000);
    const spread = (men.attacker.height() + men.defender.height()) / 3.6;
    for (const [side, sign] of [
      ['r', -1],
      ['l', 1],
    ] as const) {
      const man = men.defender;
      const want: Vec = [0.86 * spread, (1.45 * man.height()) / 1.8, sign * 0.22 * spread];
      const root = man.at('upperarm_' + side),
        upper = man.span('upperarm_' + side, 'lowerarm_' + side);
      const lower = length(
        sub(mix(man.stood('hand_' + side), man.stood('middle_01_' + side), 0.6), man.stood('lowerarm_' + side))
      );
      const reach = length(sub(want, root));
      expect(reach).toBeGreaterThan(Math.abs(upper - lower) + 0.001);
      expect(reach).toBeLessThan(upper + lower - 0.001);
      near(palm(man, side), want);
      lengths(man, side);
    }
    expect(measuredSize(men.attacker)).toBe(a < 1.7 ? 'small' : a > 2 ? 'huge' : 'medium');
    expect(measuredSize(men.defender)).toBe(d < 1.7 ? 'small' : d > 2 ? 'huge' : 'medium');
    const before = palm(men.defender);
    player.draw(200);
    player.draw(1000);
    near(palm(men.defender), before);
  }
});

function stationary(
  change: (a: Man, d: Man) => void,
  rigs = { attacker: referenceSkeleton(), defender: referenceSkeleton() }
) {
  const p = base().results[0].poses[0];
  change(p.attacker, p.defender);
  const both = { attacker: p.attacker, defender: p.defender };
  poseMen(rigs, { from: both, to: both, share: 0 }, 'grapple');
  return rigs;
}

test('authored palm reaches ordinary target even for a bent bind hand; unreachable extends to true palm reach', () => {
  const draw = (forward: number) =>
    stationary(
      (a) => {
        a.hips = { from: 'start', forward: 0, up: 0.95, right: 0 };
        a.facing = 0;
        a.pitch = 0;
        a.roll = 0;
        a.chest = { bend: 0, twist: 0, side: 0 };
        a.rightHand = {
          shape: 'grip',
          target: { kind: 'space', from: 'start', forward, up: 1.2, right: 0.2 },
          palm: { forward: 0, up: 1, right: 0 },
          elbow: null,
        };
      },
      { attacker: scaledRig(1.8, true), defender: referenceSkeleton() }
    ).attacker;
  const normal = draw(0.28);
  near(palm(normal), [0.28, 1.2, 0.2]);
  lengths(normal);
  const far = draw(4);
  const shoulder = far.at('upperarm_r'),
    wanted: Vec = [4, 1.2, 0.2];
  const upper = far.span('upperarm_r', 'lowerarm_r'),
    lower = length(sub(mix(far.stood('hand_r'), far.stood('middle_01_r'), 0.6), far.stood('lowerarm_r')));
  expect(length(sub(palm(far), shoulder))).toBeCloseTo(upper + lower, 3);
  expect(dot(unit(sub(palm(far), shoulder)), unit(sub(wanted, shoulder)))).toBeCloseTo(1, 7);
  lengths(far);
});

test('a reachable forearm grip stops on the opponent surface, not the joint or a guessed wrist offset', () => {
  const men = stationary((a, d) => {
    a.hips = { from: 'start', forward: -0.16, up: 0.95, right: 0 };
    a.facing = 0;
    d.hips = { from: 'start', forward: 0.25, up: 0.95, right: 0 };
    d.facing = 180;
    d.leftHand = {
      shape: 'open',
      target: { kind: 'space', from: 'start', forward: 0.08, up: 1.15, right: 0.2 },
      palm: null,
      elbow: null,
    };
    a.rightHand = {
      shape: 'grip',
      target: { kind: 'body', who: 'defender', part: 'left_forearm', offset: { forward: 0, up: 0, right: 0 } },
      palm: null,
      elbow: null,
    };
  });
  const target = surfaceAt(men.defender, 'left_forearm', [0, 0, 0], men.attacker.at('upperarm_r'));
  near(palm(men.attacker), target, 0.002);
  lengths(men.attacker);
});

test('palm twist and fingers change the hand without losing authored palm; a loose limb still targets its wrist', () => {
  const draw = (shape: 'open' | 'fist', up: number) =>
    stationary(
      (a) => {
        a.hips = { from: 'start', forward: 0, up: 0.95, right: 0 };
        a.facing = 0;
        a.rightHand = {
          shape,
          target: { kind: 'space', from: 'start', forward: 0.24, up: 1.2, right: 0.2 },
          palm: { forward: 0, up, right: 0 },
          elbow: null,
        };
      },
      { attacker: rig(), defender: rig() }
    ).attacker;
  const open = draw('open', 1),
    inverted = draw('open', -1),
    fist = draw('fist', 1);
  for (const man of [open, inverted, fist]) {
    near(palm(man), [0.24, 1.2, 0.2]);
    lengths(man);
  }
  expect(dot(turn(open.turned('hand_r'), [0, -1, 0]), turn(inverted.turned('hand_r'), [0, -1, 0]))).toBeLessThan(-0.99);
  expect(fist.at('middle_02_r')).not.toEqual(open.at('middle_02_r'));
  const p = base().results[0].poses[0];
  p.attacker.rightHand.target = { kind: 'relaxed' };
  const both = { attacker: p.attacker, defender: p.defender };
  const men = { attacker: rig(), defender: rig() };
  const loose: Vec = [-0.2, 1.16, 0.25];
  expect(
    poseMen(men, { from: both, to: both, share: 0 }, 'grapple', new Map([['attacker.rightHand', loose]])).has(
      'attacker.rightHand'
    )
  ).toBe(true);
  near(men.attacker.at('hand_r'), loose);
  lengths(men.attacker);
});

test('a target inside a folded arm clamps to the elbow-to-palm inner reach, not just the forearm length', () => {
  const reach = (up: number) =>
    stationary(
      (a) => {
        a.hips = { from: 'start', forward: 0, up: 0.95, right: 0 };
        a.facing = 0;
        a.pitch = 0;
        a.roll = 0;
        a.chest = { bend: 0, twist: 0, side: 0 };
        a.rightHand = {
          shape: 'grip',
          target: { kind: 'space', from: 'start', forward: 0, up, right: 0.19 },
          palm: null,
          elbow: null,
        };
      },
      { attacker: rig(), defender: rig() }
    ).attacker;
  // 1.5 cm above the shoulder is closer than the shortest folded arm, whose wrist cannot reach the shoulder.
  const folded = reach(1.455);
  const shoulder = folded.at('upperarm_r');
  const upper = folded.span('upperarm_r', 'lowerarm_r');
  const palmReach = length(
    sub(mix(folded.stood('hand_r'), folded.stood('middle_01_r'), 0.6), folded.stood('lowerarm_r'))
  );
  const inner = Math.abs(upper - palmReach) + 1e-4;
  near(sub(palm(folded), shoulder), scale([0, 1, 0], inner));
  lengths(folded);
  // A reachable target still places the palm centre on it.
  near(palm(reach(1.8)), [0, 1.8, 0.19]);
});
