import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import { lengthOf, momentAt } from '../src/data/moveFile/sample';
import { arc, bend, length, scale, stance, sub, turn, unit, type Vec } from '../src/data/moveFile/vec';

const close = (a: readonly number[], b: readonly number[]) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 5));

test('facing turns to his right, pitch tips him to his front, roll to his right', () => {
  close(turn(stance(90, 0, 0), [1, 0, 0]), [0, 0, 1]);
  close(turn(stance(0, 90, 0), [0, 1, 0]), [1, 0, 0]);
  close(turn(stance(0, 0, 90), [0, 1, 0]), [0, 0, 1]);
  close(turn(stance(180, 270, 0), [0, 1, 0]), [1, 0, 0]);
});

test('a limb bends at its middle joint and keeps both bone lengths', () => {
  const { joint, end } = bend([0, 1, 0], [0.4, 1, 0], 0.3, 0.3, [0, -1, 0]);
  expect(length(sub(joint, [0, 1, 0]))).toBeCloseTo(0.3);
  expect(length(sub(end, joint))).toBeCloseTo(0.3);
  close(end, [0.4, 1, 0]);
  expect(joint[1]).toBeLessThan(1);
  expect(bend([0, 0, 0], [5, 0, 0], 0.3, 0.3, [0, 1, 0]).end[0]).toBeCloseTo(0.6, 3);
});

test('a limb pole in line with its reach still picks a finite, deterministic bend plane', () => {
  for (const axis of [
    [1, 0, 0],
    [0, 0, 1],
  ] as const) {
    const target = scale(axis, 0.4);
    const first = bend([0, 0, 0], target, 0.3, 0.3, axis);
    const second = bend([0, 0, 0], target, 0.3, 0.3, axis);
    expect(first.joint).toEqual(second.joint);
    expect(first.joint.every(Number.isFinite)).toBe(true);
    close(first.end, target);
    expect(length(sub(first.joint, scale(axis, 0.2)))).toBeGreaterThan(0.1);
    expect(length(sub(first.joint, [0, 0, 0]))).toBeCloseTo(0.3);
    expect(length(sub(first.end, first.joint))).toBeCloseTo(0.3);
  }
});

test('the shortest arc takes any direction to another using a unit quaternion', () => {
  const cases: readonly [Vec, Vec][] = [
    [
      [1, 0, 0],
      [0, 1, 0],
    ],
    [
      [0, 1, 0],
      [-1, 0, 0],
    ],
    [
      [1, 2, 3],
      [-2, 1, 0.5],
    ],
    [
      [1, 0, 0],
      [1, 0, 0],
    ],
  ];
  for (const [from, to] of cases) {
    const a = unit(from),
      b = unit(to),
      q = arc(from, to);
    turn(q, a).forEach((value, i) => expect(value).toBeCloseTo(b[i], 8));
    expect(Math.hypot(...q)).toBeCloseTo(1, 8);
    // A unit quaternion whose scalar part is cos(half the minimal angle).
    const cosine = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    expect(q[3]).toBeCloseTo(Math.sqrt((1 + cosine) / 2), 8);
  }
});

test('opposite directions choose the documented deterministic half-turn axes', () => {
  const cases: readonly [Vec, Vec][] = [
    [
      [1, 0, 0],
      [0, 0, 1],
    ],
    [
      [0, 1, 0],
      [0, 0, -1],
    ],
    [
      [0, 0, 1],
      [0, 1, 0],
    ],
    [
      [-1, 0, 0],
      [0, 0, -1],
    ],
  ];
  for (const [from, axis] of cases) {
    const to: Vec = [-from[0], -from[1], -from[2]];
    const q = arc(from, to);
    const expected = [...axis, 0];
    q.forEach((value, i) => expect(value).toBeCloseTo(expected[i], 8));
    expect(Math.hypot(...q)).toBeCloseTo(1, 8);
    turn(q, from).forEach((value, i) => expect(value).toBeCloseTo(to[i], 8));
  }
});

test('a moment lies between two key poses and uses the override for that size', () => {
  const read = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!read.ok) throw new Error('example is broken');
  const [hit] = read.move.results;
  const at = (seconds: number) => momentAt(read.move, hit, seconds, 'medium', 'medium');
  expect(at(0).share).toBe(0);
  expect(at(lengthOf(hit)).share).toBe(1);
  expect(at(1.3).from.defender).toEqual(hit.poses.find((p) => p.id === 'lift')?.defender);
  const apex = hit.poses.find((p) => p.id === 'apex')!.seconds;
  expect(momentAt(read.move, hit, apex, 'small', 'huge').from.defender.hips.up).toBe(1.2);
});
