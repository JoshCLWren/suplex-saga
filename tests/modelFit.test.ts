import { expect, test } from 'vitest';
import { rig } from './support/rig';
import { capsuleFor } from '../src/scenes/three/fromFile/capsules';
import { measuredSize, setSurfaceProfile, surfaceAt } from '../src/scenes/three/fromFile/modelFit';
import { segmentDistance } from '../src/data/moveFile/clipping';
import { add, length, scale, sub, type Vec } from '../src/data/moveFile/vec';
import { measureRadii, measuredProfile } from '../src/scenes/three/fromFile/measureRadii';
const zero: Vec = [0, 0, 0];
test('skin weights set the reached surface; a wider chest moves both front and back, no scale twice', () => {
  const man = rig(1.2);
  const axis = capsuleFor('defender', man, 'chest');
  const samples = Array.from({ length: 12 }, (_, i) => ({
    position: add(axis.start, [0.24, i * 0.006, 0]),
    influences: [{ bone: 'spine_02', weight: 1 }],
  }));
  const measured = measureRadii([axis], samples);
  expect(measured[0].source).toBe('mesh');
  setSurfaceProfile(man, measuredProfile(measured));
  expect(sub(surfaceAt(man, 'chest', zero, zero), axis.end)[0]).toBeCloseTo(0.24);
  expect(sub(surfaceAt(man, 'upper_back', zero, zero), axis.end)[0]).toBeCloseTo(-0.24);
  expect(sub(surfaceAt(man, 'chest', [0.1, 0, 0], zero), axis.end)[0]).toBeCloseTo(0.24 + (0.1 * man.height()) / 1.8);
});
test('an axial grip reaches the near surface on either side, not down the forearm axis', () => {
  const man = rig();
  setSurfaceProfile(man, { right_forearm: 0.077 });
  const axis = capsuleFor('defender', man, 'right_forearm', { right_forearm: 0.077 });
  const mid = scale(add(axis.start, axis.end), 0.5);
  for (const sign of [-1, 1]) {
    const hit = surfaceAt(man, 'right_forearm', zero, add(mid, [sign * 0.8, 0, 0]));
    expect(hit[0]).toBeCloseTo(mid[0] + sign * 0.077);
    expect(segmentDistance(hit, hit, axis.start, axis.end)).toBeCloseTo(0.077);
  }
});
test('explicit offsets beyond the skin stay where authored; arm aliases remain finite', () => {
  const man = rig();
  for (const part of ['left_elbow', 'left_ankle', 'right_knee', 'right_wrist', 'head'] as const) {
    const result = surfaceAt(man, part, zero, zero);
    expect(result.every(Number.isFinite)).toBe(true);
  }
  const gap = surfaceAt(man, 'right_forearm', [0.4, 0, 0], zero);
  expect(length(sub(gap, man.between('lowerarm_r', 'hand_r')))).toBeCloseTo(0.4);
});
test('size is measured on each bind rig, independent of current position', () => {
  expect([rig(0.85), rig(), rig(1.2)].map(measuredSize)).toEqual(['small', 'medium', 'huge']);
  const giant = rig(1.2);
  giant.stand([0, 0, 1, 0], [1, 1, 1]);
  expect(measuredSize(giant)).toBe('huge');
});
test('chronological scan and backward scrub match fresh fixed-step posing for both wrestlers', async () => {
  const { readFileSync } = await import('node:fs');
  const { readMove } = await import('../src/data/moveFile/check');
  const { momentAt } = await import('../src/data/moveFile/sample');
  const { poseAt, poseSequence } = await import('../src/scenes/three/fromFile/pose');
  const read = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!read.ok) throw Error('Invalid fixture');
  const move = read.move,
    result = move.results[0];
  const at = (t: number) => momentAt(move, result, t, 'medium', 'medium');
  const seq = { attacker: rig(), defender: rig() },
    fresh = { attacker: rig(), defender: rig() };
  const next = poseSequence(seq, at, move.category, 0.2);
  for (const t of [0, 0.12, 0.23, 0.234, 0.72, 0.12]) {
    next(t);
    poseAt(fresh, at, t, move.category, 0.2);
    for (const role of ['attacker', 'defender'] as const)
      for (const bone of ['Head', 'hand_l', 'hand_r', 'foot_l', 'foot_r'])
        expect(seq[role].at(bone)).toEqual(fresh[role].at(bone));
  }
});

test('only unconscious men acquire the persistent folded pose; authored grips and plants keep their poses', async () => {
  const { readFileSync } = await import('node:fs');
  const { readMove } = await import('../src/data/moveFile/check');
  const { poseAt, poseSequence } = await import('../src/scenes/three/fromFile/pose');
  const read = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!read.ok) throw Error('Invalid fixture');
  const a = structuredClone(read.move.results[0].poses[0].attacker);
  const d = structuredClone(read.move.results[0].poses[0].defender);
  d.hips.up = 1.4;
  d.leftFoot.target = { kind: 'relaxed' };
  d.rightFoot.target = { kind: 'relaxed' };
  d.leftHand.target = { kind: 'relaxed' };
  d.rightHand.target = { kind: 'relaxed' };
  const both = { attacker: a, defender: d };
  const at = () => ({ from: both, to: both, share: 0 });
  const make = () => ({ attacker: rig(), defender: rig() });
  const before = make(),
    conscious = make(),
    knockedOut = make();
  poseAt(before, at, 0.1, 'grapple', 0.2, { outColdAt: { defender: 0.2 } });
  poseAt(conscious, at, 0.1, 'grapple', 0.2);
  expect(before.defender.at('Head')).toEqual(conscious.defender.at('Head'));
  poseAt(conscious, at, 1, 'grapple', 0.2);
  poseAt(knockedOut, at, 1, 'grapple', 0.2, { outColdAt: { defender: 0.2 } });
  expect(knockedOut.attacker.at('foot_l')).toEqual(conscious.attacker.at('foot_l'));
  expect(length(sub(knockedOut.defender.at('Head'), conscious.defender.at('Head')))).toBeGreaterThan(0.12);
  expect(length(sub(knockedOut.defender.at('calf_l'), conscious.defender.at('calf_l')))).toBeGreaterThan(0.04);
  const scrub = poseSequence(knockedOut, at, 'grapple', 0.2, { outColdAt: { defender: 0.2 } });
  scrub(1);
  scrub(0.1);
  expect(knockedOut.defender.at('Head')).toEqual(before.defender.at('Head'));
  d.leftFoot = structuredClone(read.move.results[0].poses[0].defender.leftFoot);
  d.chest.bend = 15;
  d.head.nod = 10;
  poseAt(conscious, at, 1, 'grapple', 0.2);
  poseAt(knockedOut, at, 1, 'grapple', 0.2, { outColdAt: { defender: 0 } });
  expect(knockedOut.defender.at('foot_l')).toEqual(conscious.defender.at('foot_l'));
  expect(knockedOut.defender.at('Head')).toEqual(conscious.defender.at('Head'));
});

test('one planted foot does not prevent true knockout torso fold; the planted target remains fixed', async () => {
  const { readFileSync } = await import('node:fs');
  const { readMove } = await import('../src/data/moveFile/check');
  const { poseAt } = await import('../src/scenes/three/fromFile/pose');
  const read = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!read.ok) throw Error('Invalid fixture');
  const attacker = structuredClone(read.move.results[0].poses[0].attacker);
  const defender = structuredClone(read.move.results[0].poses[0].defender);
  defender.chest = { bend: 0, side: 0, twist: 0 };
  defender.rightFoot.target = { kind: 'relaxed' };
  defender.leftHand.target = { kind: 'relaxed' };
  defender.rightHand.target = { kind: 'relaxed' };
  const both = { attacker, defender };
  const at = () => ({ from: both, to: both, share: 0 });
  const conscious = { attacker: rig(), defender: rig() };
  const cold = { attacker: rig(), defender: rig() };
  poseAt(conscious, at, 1, 'grapple');
  poseAt(cold, at, 1, 'grapple', undefined, { outColdAt: { defender: 0 } });
  expect(length(sub(cold.defender.at('spine_03'), conscious.defender.at('spine_03')))).toBeGreaterThan(0.05);
  expect(length(sub(cold.defender.at('foot_l'), conscious.defender.at('foot_l')))).toBeLessThan(1e-6);
});
