import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import type { Move, Pose } from '../src/data/moveFile/move';
import { manFor } from '../src/data/moveFile/plants';
import { blendPointEdit, blendWeights, turnEdit, type PointSelection } from '../tools/moves/editorBlend';

function fixture(): Move {
  const read = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!read.ok) throw new Error(read.problems.join('\n'));
  const move = structuredClone(read.move);
  const result = move.results.find((r) => r.id === 'hit');
  if (!result) throw new Error('Missing example hit.');
  const stand = result.poses[0];
  const make = (id: string, seconds: number): Pose => {
    const p = structuredClone(stand);
    p.id = id;
    p.seconds = seconds;
    p.attacker.hips = { from: 'start', forward: 0, up: 0.9, right: 0 };
    p.attacker.leftHand.target = { kind: 'space', from: 'start', forward: 0.2, up: 1.2, right: 0 };
    p.attacker.leftHand.shape = 'open';
    p.attacker.rightHand.target = {
      kind: 'body',
      who: 'defender',
      part: 'chest',
      offset: { forward: 0, up: 0, right: 0 },
    };
    p.attacker.rightHand.shape = 'grip';
    p.attacker.leftFoot.target = { kind: 'space', from: 'start', forward: 0, up: 0, right: -0.2 };
    p.attacker.leftFoot.slides = 'no';
    p.attacker.rightFoot.target = { kind: 'space', from: 'start', forward: 0, up: 0, right: 0.2 };
    p.attacker.rightFoot.slides = 'no';
    return p;
  };
  result.poses = [
    make('start', 0),
    make('left_edge', 0.2),
    make('near_left', 0.4),
    make('edit', 0.6),
    make('near_right', 1),
    make('right_edge', 1.4),
    make('finish', 1.8),
  ];
  result.contacts = [];
  result.props = [];
  result.impact = { pose: 'finish', sound: 'slam' };
  result.heldPose = null;
  move.sizeOverrides = [];
  return move;
}
const scope: PointSelection = {
  result: 'hit',
  pose: 'edit',
  who: 'attacker',
  handle: 'leftHand',
  pairingOnly: false,
  sizes: ['medium', 'medium'],
};
const range = { before: 0.4, after: 0.8 };
const hit = (m: Move) => {
  const result = m.results.find((r) => r.id === 'hit');
  if (!result) throw new Error('Missing hit.');
  return result;
};
const key = (m: Move, id: string) => {
  const p = hit(m).poses.find((p) => p.id === id);
  if (!p) throw new Error('Missing key.');
  return p;
};

test('elapsed seconds, exact centre, half offsets and no changes outside blend', () => {
  const old = fixture();
  const one = structuredClone(old);
  const target = key(one, 'edit').attacker.leftHand.target;
  if (target.kind !== 'space') throw new Error('Expected spatial target.');
  target.forward += 0.06;
  const blended = blendPointEdit(old, one, scope, range);
  const values: [string, number][] = [
    ['left_edge', 0.2],
    ['near_left', 0.23],
    ['edit', 0.26],
    ['near_right', 0.23],
    ['right_edge', 0.2],
  ];
  for (const [id, expected] of values) {
    const at = key(blended, id).attacker.leftHand.target;
    if (at.kind !== 'space') throw new Error('Expected spatial target.');
    expect(at.forward).toBeCloseTo(expected, 8);
    expect(key(blended, id).attacker.rightHand).toEqual(key(old, id).attacker.rightHand);
    expect(key(blended, id).attacker.leftFoot).toEqual(key(old, id).attacker.leftFoot);
    expect(key(blended, id).defender).toEqual(key(old, id).defender);
  }
  expect(hit(blended).impact).toEqual(hit(old).impact);
  expect(hit(blended).poses.map((p) => [p.id, p.seconds, p.ease])).toEqual(
    hit(old).poses.map((p) => [p.id, p.seconds, p.ease])
  );
  expect(blendPointEdit(old, one, scope, range)).toEqual(blended);
  expect(key(old, 'edit').attacker.leftHand.target).not.toEqual(key(one, 'edit').attacker.leftHand.target);
});

test('impact, hold, grip and plant transitions prevent spill over', () => {
  for (const reason of ['impact', 'hold', 'grip', 'plant', 'contact', 'origin']) {
    const old = fixture();
    const p = key(old, 'near_right');
    if (reason === 'impact') hit(old).impact = { pose: p.id, sound: 'hit' };
    if (reason === 'hold') hit(old).heldPose = p.id;
    if (reason === 'grip')
      p.defender.rightHand.target = {
        kind: 'body',
        who: 'attacker',
        part: 'head',
        offset: { forward: 0, up: 0, right: 0 },
      };
    if (reason === 'plant')
      p.attacker.rightFoot.target = { kind: 'space', from: 'start', forward: 0, up: 0.2, right: 0.2 };
    if (reason === 'contact')
      hit(old).contacts.push({
        id: 'grip',
        hold: 'grip',
        who: 'attacker',
        part: 'right_hand',
        against: { kind: 'body', who: 'defender', part: 'chest', offset: { forward: 0, up: 0, right: 0 } },
        fromPose: p.id,
        toPose: 'finish',
      });
    if (reason === 'origin') p.attacker.hips.from = 'corner';
    const weights = blendWeights(old, scope, range);
    expect(weights.get('near_left')).toBeCloseTo(0.5);
    expect(weights.has('near_right')).toBe(false);
    expect(weights.has('right_edge')).toBe(false);
  }
});

test('signed full turns and independent chest/head channels preserve both anchors', () => {
  const old = fixture();
  key(old, 'near_left').attacker.facing = 400;
  const turned = turnEdit(old, scope, 'facing', 360, range);
  expect(key(turned, 'near_left').attacker.facing).toBeCloseTo(580);
  expect(key(turned, 'edit').attacker.facing).toBeCloseTo(key(old, 'edit').attacker.facing + 360);
  const chest = turnEdit(turned, scope, 'chest.twist', 30, { before: 0, after: 0 });
  const head = turnEdit(chest, scope, 'head.nod', -20, { before: 0, after: 0 });
  expect(key(head, 'edit').attacker.chest.twist).toBe(key(old, 'edit').attacker.chest.twist + 30);
  expect(key(head, 'edit').attacker.head.nod).toBe(key(old, 'edit').attacker.head.nod - 20);
  const anchors: ('hips' | 'leftHand' | 'rightHand' | 'leftFoot' | 'rightFoot')[] = [
    'hips',
    'leftHand',
    'rightHand',
    'leftFoot',
    'rightFoot',
  ];
  for (const name of anchors) expect(key(head, 'edit').attacker[name]).toEqual(key(old, 'edit').attacker[name]);
});

test('size-pair-only rotation leaves base and other sizes untouched', () => {
  const old = fixture();
  const isolated: PointSelection = { ...scope, pairingOnly: true, sizes: ['small', 'huge'] };
  const next = turnEdit(old, isolated, 'roll', 20, range);
  expect(next.results).toEqual(old.results);
  expect(manFor(next, hit(next), key(next, 'edit'), 'attacker', 'small', 'huge').roll).toBe(
    key(old, 'edit').attacker.roll + 20
  );
  expect(manFor(next, hit(next), key(next, 'edit'), 'attacker', 'medium', 'medium').roll).toBe(
    key(old, 'edit').attacker.roll
  );
  expect(next.sizeOverrides.length).toBe(3);
});

test('falls off before a nearer barrier and leaves a selected impact as a single-key correction', () => {
  const old = fixture();
  hit(old).heldPose = 'left_edge';
  hit(old).impact = { pose: 'right_edge', sound: 'slam' };
  const weighted = blendWeights(old, scope, { before: 1, after: 2 });
  expect(weighted.get('near_left')).toBeCloseTo(0.5);
  expect(weighted.get('near_right')).toBeCloseTo(0.5);
  expect(weighted.has('left_edge')).toBe(false);
  expect(weighted.has('right_edge')).toBe(false);
  const atImpact = { ...scope, pose: 'right_edge' };
  expect([...blendWeights(old, atImpact, { before: 2, after: 2 })]).toEqual([['right_edge', 1]]);
});

test('turn edits refuse non-finite or beyond-range turns and replace the same size override', () => {
  const old = fixture();
  expect(() => turnEdit(old, scope, 'pitch', NaN, range)).toThrow(/Invalid turn/);
  expect(() => turnEdit(old, scope, 'pitch', 2000, range)).toThrow(/between -1080/);
  const isolated: PointSelection = { ...scope, pairingOnly: true, sizes: ['small', 'huge'] };
  const once = turnEdit(old, isolated, 'roll', 20, range);
  const twice = turnEdit(once, isolated, 'roll', 10, range);
  expect(twice.sizeOverrides).toHaveLength(once.sizeOverrides.length);
  expect(manFor(twice, hit(twice), key(twice, 'edit'), 'attacker', 'small', 'huge').roll).toBeCloseTo(
    key(old, 'edit').attacker.roll + 30
  );
});

test('a size override on the selected step blocks a base edit from softening its neighbours', () => {
  const old = fixture();
  old.sizeOverrides.push({
    result: 'hit',
    pose: 'edit',
    who: 'attacker',
    attackerSize: 'medium',
    defenderSize: 'medium',
    man: structuredClone(key(old, 'edit').attacker),
  });
  const one = structuredClone(old);
  const target = key(one, 'edit').attacker.leftHand.target;
  if (target.kind !== 'space') throw new Error('Expected spatial target.');
  target.forward += 0.08;
  expect(blendWeights(old, scope, range).size).toBe(1);
  expect(blendPointEdit(old, one, scope, range)).toEqual(one);
});

test('a deliberate release is never softened into neighbouring locked poses', () => {
  const old = fixture();
  const direct = structuredClone(old);
  const man = key(direct, 'edit').attacker;
  man.rightHand.shape = 'open';
  man.rightHand.target = { kind: 'space', from: 'start', forward: 0.3, up: 1, right: 0.2 };
  const result = blendPointEdit(old, direct, { ...scope, handle: 'rightHand' }, { before: 2, after: 2 });
  expect(result).toEqual(direct);
  expect(key(result, 'near_left').attacker.rightHand).toEqual(key(old, 'near_left').attacker.rightHand);
  expect(key(result, 'near_right').attacker.rightHand).toEqual(key(old, 'near_right').attacker.rightHand);
});
