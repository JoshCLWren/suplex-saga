import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import { rotateSteps, viewAxis } from '../tools/moves/editorRotate';

function slam() {
  const read = readMove(JSON.parse(readFileSync('tests/fixtures/legacy-grapple-ready.json', 'utf8')));
  if (!read.ok) throw new Error(read.problems.join('\n'));
  return read.move;
}
const turn = { outcome: 'hit', key: 'impact', who: 'defender', axis: 'right', turn: 180 } as const;

test('a side-view turn changes the tip only, and his hands and feet go round with him', () => {
  const move = slam();
  const at = (m: typeof move, id: string) => {
    const pose = m.results[0].poses.find((p) => p.id === id);
    if (!pose) throw new Error('No step ' + id);
    return pose.defender;
  };
  const next = rotateSteps(move, { ...turn, later: false });
  const before = at(move, 'impact'),
    after = at(next, 'impact');
  expect(after.facing).toBe(before.facing);
  expect(after.roll).toBe(before.roll);
  expect(after.pitch).not.toBe(before.pitch);
  const a = before.leftHand.target,
    b = after.leftHand.target;
  if (a.kind !== 'space' || b.kind !== 'space') throw new Error('Expected spots in the air');
  expect(b.forward).toBeCloseTo(2 * before.hips.forward - a.forward, 3);
  expect(at(next, 'land')).toEqual(at(move, 'land'));
});

test('later steps turn too when asked, and earlier ones never do', () => {
  const move = slam();
  const next = rotateSteps(move, { ...turn, turn: 20, later: true });
  const poses = (m: typeof move) => m.results[0].poses;
  const from = poses(move).findIndex((p) => p.id === 'impact');
  poses(next).forEach((p, i) => {
    if (i < from) expect(p.defender).toEqual(poses(move)[i].defender);
    else expect(p.defender.pitch).not.toBe(poses(move)[i].defender.pitch);
  });
});

test('the view picks the axis', () => {
  expect(viewAxis([0, 0.1, -3])).toEqual({ axis: 'right', toward: -1 });
  expect(viewAxis([3, 0, 0])).toEqual({ axis: 'forward', toward: 1 });
  expect(viewAxis([0, 3, 0.1])).toEqual({ axis: 'up', toward: 1 });
});
