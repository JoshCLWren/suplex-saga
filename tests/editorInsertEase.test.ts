import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import type { Move, Pose } from '../src/data/moveFile/move';
import { momentAt } from '../src/data/moveFile/sample';
import { addKey } from '../tools/moves/editorTimeline';
import source from './fixtures/body_slam.json';

function fixture(ease: Pose['ease']) {
  const read = readMove(structuredClone(source));
  if (!read.ok) throw Error(read.problems.join('; '));
  const move = read.move;
  const result = move.results[0];
  result.poses[1].ease = 'smooth';
  result.poses[2].ease = ease;
  return move;
}
function forward(move: Move, seconds: number) {
  const { from, to, share } = momentAt(move, move.results[0], seconds, 'medium', 'medium');
  return from.attacker.hips.forward + (to.attacker.hips.forward - from.attacker.hips.forward) * share;
}
const insert = (move: Move, seconds = 0.36) => {
  const result = addKey(move, 'hit', seconds);
  const pose = result.move.results[0].poses.find((p) => p.id === result.key);
  if (!pose) throw Error('Inserted key missing');
  return { ...result, pose };
};

test('inserting before an accelerating destination inherits its incoming ease and preserves acceleration before the split', () => {
  const before = fixture('speed_up');
  const { move, pose } = insert(before);
  // The original report used .348s, near the old step_in. Squared easing splits exactly on its first piece.
  expect(forward(move, 0.348)).toBeCloseTo(forward(before, 0.348), 10);
  expect(pose.ease).toBe('speed_up');
  expect(move.results[0].poses.find((p) => p.id === 'load')?.ease).toBe('speed_up');
  expect(pose.attacker.hips.forward).toBeCloseTo(forward(before, 0.36), 10);
  expect(readMove(move).ok).toBe(true);
});

test('steady and snap scalar paths remain exact across both sides of an inserted key', () => {
  for (const ease of ['steady', 'snap'] as const) {
    const before = fixture(ease);
    const { move, pose } = insert(before);
    expect(pose.ease).toBe(ease);
    for (const t of [0.31, 0.348, 0.36, 0.4, 0.48, 0.599, 0.6])
      expect(forward(move, t)).toBeCloseTo(forward(before, t), 10);
  }
});

test('slow-down retains its exact suffix, and smooth retains the destination style and sampled pose', () => {
  const before = fixture('slow_down');
  const { move, pose } = insert(before);
  expect(pose.ease).toBe('slow_down');
  expect(forward(move, 0.48)).toBeCloseTo(forward(before, 0.48), 10);
  const smooth = fixture('smooth');
  const inserted = insert(smooth, 0.48);
  expect(inserted.pose.ease).toBe('smooth');
  expect(inserted.pose.attacker.hips.forward).toBeCloseTo(forward(smooth, 0.48), 10);
});

test('easing follows the actual inserted time after moving away from an occupied key, or the last key past the end', () => {
  const before = fixture('speed_up');
  const adjusted = insert(before, 0.3);
  expect(adjusted.pose.seconds).toBe(0.45);
  expect(adjusted.pose.ease).toBe('speed_up');
  const last = before.results[0].poses.at(-1);
  if (!last) throw Error('No end pose');
  const appended = insert(before, last.seconds + 0.2);
  expect(appended.pose.ease).toBe(last.ease);
  expect(appended.pose.attacker).toEqual(last.attacker);
});
