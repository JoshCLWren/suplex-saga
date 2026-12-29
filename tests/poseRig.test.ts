import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import type { Man } from '../src/data/moveFile/body';
import { dot, length, sub, unit, type Vec } from '../src/data/moveFile/vec';
import { readMove } from '../src/data/moveFile/check';
import { partAt } from '../src/scenes/three/fromFile/parts';
import { poseMen } from '../src/scenes/three/fromFile/pose';
import { rig } from './support/rig';

const read = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
if (!read.ok) throw new Error('example is broken');
const [stand] = read.move.results[0].poses;

const pose = (change: (attacker: Man) => void, size = 1) => {
  const attacker = structuredClone(stand.attacker);
  change(attacker);
  const men = { attacker: rig(), defender: rig(size) };
  const both = { attacker, defender: stand.defender };
  poseMen(men, { from: both, to: both, share: 0 }, 'grapple');
  return men;
};
const near = (a: Vec, b: Vec, within = 0.03) => expect(length(sub(a, b))).toBeLessThan(within);
const place = { kind: 'space', from: 'start', forward: 0, up: 1.2, right: 0.2 } as const;

test('the palm, not the wrist, reaches a hand target, and shape and palm change the hand', () => {
  const reach = (shape: 'open' | 'fist', up: number) =>
    pose((man) => {
      man.rightHand = { shape, target: place, palm: { forward: 0, up, right: 0 }, elbow: null };
    }).attacker;
  const open = reach('open', 1);
  const wrist = open.at('hand_r');
  const knuckle = open.at('middle_01_r');
  near([0, 1.2, 0.2], [0, 1, 2].map((i) => wrist[i] + (knuckle[i] - wrist[i]) * 0.6) as unknown as Vec);
  expect(reach('fist', 1).at('middle_02_r')).not.toEqual(open.at('middle_02_r'));
  expect(reach('open', -1).turned('hand_r')).not.toEqual(open.turned('hand_r'));
});

test('the named part of the foot reaches its target', () => {
  const step = (touches: 'sole' | 'toes') =>
    pose((man) => {
      man.leftFoot = { target: { ...place, up: 0, right: -0.1, forward: -0.35 }, touches, slides: 'no', knee: null };
    }).attacker;
  near(step('sole').at('foot_l'), [-0.35, 0.08, -0.1]);
  expect(step('toes').at('foot_l')).not.toEqual(step('sole').at('foot_l'));
  expect(step('toes').at('ball_l')[1]).toBeLessThan(0.08);
});

test('a limb turns right round to the opposite direction', () => {
  const man = rig();
  const before = man.at('upperarm_r');
  man.aim('upperarm_r', 'lowerarm_r', [0, 1.44, -1]);
  near(man.at('lowerarm_r'), [0, 1.44, before[2] - 0.29], 1e-6);
});

test("offsets go by the part's own directions and the man's size", () => {
  const up: Vec = [0, 0.1, 0];
  // bound with his arm out: up the forearm is back towards the elbow
  const man = rig();
  near(partAt(man, 'right_forearm', up), [0, 1.44, 0.51], 1e-6);
  const big = rig(1.2);
  near(sub(partAt(big, 'chest', [0, 0, 0]), big.at('spine_03')), [(0.12 * big.height()) / 1.8, 0, 0], 1e-6);
});

test('an elbow hint goes by the chest, so it turns when he twists', () => {
  const elbow = (twist: number) =>
    pose((man) => {
      man.chest.twist = twist;
      man.rightHand = { shape: 'open', target: place, palm: null, elbow: { forward: 0, up: 0, right: 1 } };
    }).attacker.at('lowerarm_r');
  expect(length(sub(elbow(0), elbow(90)))).toBeGreaterThan(0.08);
});

test('a standing man holds his head up; an upside-down one does not', () => {
  const heads = (pitch: number) => {
    const attacker = { ...structuredClone(stand.attacker), pitch };
    const both = { attacker, defender: attacker };
    return poseMen({ attacker: rig(), defender: rig() }, { from: both, to: both, share: 0 }, 'grapple');
  };
  expect(heads(0).has('attacker.head')).toBe(false);
  expect(heads(180).has('attacker.head')).toBe(true);
});

test('fingers fold once, however many times the limbs are solved', () => {
  const man = pose((attacker) => {
    attacker.rightHand = { shape: 'fist', target: { kind: 'relaxed' }, palm: null, elbow: null };
  }).attacker;
  const along = (a: string, b: string) => unit(sub(man.at(b), man.at(a)));
  const folded = dot(along('hand_r', 'middle_01_r'), along('middle_01_r', 'middle_02_r'));
  expect((Math.acos(folded) * 180) / Math.PI).toBeCloseTo(82, 0);
});
