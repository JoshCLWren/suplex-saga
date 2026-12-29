import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import { lengthOf, momentAt } from '../src/data/moveFile/sample';
import { arc, bend, length, stance, sub, turn, unit, type Vec } from '../src/data/moveFile/vec';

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

test('the shortest arc takes any direction to another, with a deterministic half turn', () => {
  for (const [from, to] of [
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
  ] as [Vec, Vec][]) {
    const wanted = unit(to);
    turn(arc(from, to), unit(from)).forEach((value, i) => expect(value).toBeCloseTo(wanted[i], 8));
  }
  for (const from of [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
    [-1, 0, 0],
  ] as Vec[]) {
    const to: Vec = [-from[0], -from[1], -from[2]];
    expect(arc(from, to)).toEqual(arc(from, to));
    turn(arc(from, to), unit(from)).forEach((value, i) => expect(value).toBeCloseTo(unit(to)[i], 8));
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
