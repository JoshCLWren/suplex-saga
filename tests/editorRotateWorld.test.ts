import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import { about, stance, times, turn, type Vec } from '../src/data/moveFile/vec';
import { rotateMan } from '../tools/moves/editorRotate';
test('whole-man rotation is about the world axis even when facing sideways', () => {
  const parsed = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!parsed.ok) throw Error('bad fixture');
  const m = { ...parsed.move.results[0].poses[0].attacker, facing: 90, pitch: 0, roll: 0 };
  const rotated = rotateMan(m, 'right', 90);
  const q = times(about([0, 0, 1], 90), stance(m.facing, m.pitch, m.roll));
  const actual = stance(rotated.facing, rotated.pitch, rotated.roll);
  const f: Vec = [1, 0, 0];
  expect(turn(actual, f)[1]).toBeCloseTo(turn(q, f)[1], 9);
  expect(turn(actual, f)[2]).toBeCloseTo(turn(q, f)[2], 9);
});

test('decomposed orientations match the real poser on all axes, including gimbal lock', async () => {
  const { poseMen } = await import('../src/scenes/three/fromFile/pose');
  const { rig } = await import('./support/rig');
  const parsed = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!parsed.ok) throw Error('bad fixture');
  const p = parsed.move.results[0].poses[0];
  const basis: Vec[] = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];
  for (const angles of [
    [0, 0, 0],
    [90, 0, 0],
    [30, 20, -41],
    [240, 90, 35],
    [-120, -90, 70],
    [359, 270, -22],
  ]) {
    const [facing, pitch, roll] = angles;
    const m = { ...p.attacker, facing, pitch, roll };
    for (const [index, axis] of (['forward', 'up', 'right'] as const).entries()) {
      for (const delta of [-180, -90, -37, 5, 90, 180]) {
        const desired = times(about(basis[index], delta), stance(facing, pitch, roll));
        const rotated = rotateMan(m, axis, delta);
        const men = { attacker: rig(), defender: rig() };
        const from = { attacker: rotated, defender: p.defender };
        poseMen(men, { from, to: from, share: 0 }, parsed.move.category);
        for (const v of basis) {
          const actual = turn(men.attacker.turned('pelvis'), v);
          const expected = turn(desired, v);
          actual.forEach((n, i) => expect(n).toBeCloseTo(expected[i], 7));
        }
      }
    }
  }
});

test('unequal-height and corner-origin targets orbit in the same world frame', async () => {
  const { worldPoint } = await import('../src/scenes/three/fromFile/pose');
  const { add, sub } = await import('../src/data/moveFile/vec');
  const parsed = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!parsed.ok) throw Error('bad fixture');
  const m = structuredClone(parsed.move.results[0].poses[0].attacker);
  m.hips = { from: 'corner', forward: 0.2, up: 2.1, right: 0.15 };
  m.leftHand.target = { kind: 'space', from: 'start', forward: -1.2, up: 2.4, right: 0.5 };
  const g = { corner: -1.5, spread: 1.1, height: 0.88 };
  const rotated = rotateMan(m, 'forward', 57, g);
  const before = m.leftHand.target,
    after = rotated.leftHand.target;
  if (after.kind !== 'space') throw Error('expected space target');
  const point = (p: typeof m.hips) => worldPoint(p, g.corner, g.spread, g.height);
  const center = point(m.hips),
    desired = add(center, turn(about([1, 0, 0], 57), sub(point(before), center)));
  point(after).forEach((n, i) => expect(n).toBeCloseTo(desired[i], 9));
});
