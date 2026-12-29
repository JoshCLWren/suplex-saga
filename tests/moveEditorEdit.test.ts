import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import { momentAt } from '../src/data/moveFile/sample';
import { poseAt } from '../src/scenes/three/fromFile/pose';
import { dragPoint, exportMove, selectionAt, type Selection } from '../tools/moves/editorEdit';
import { cameraAxes, dragWorld, fitView, project, separateDots } from '../tools/moves/editorView';
import { rig } from './support/rig';

const load = () => {
  const read = readMove(JSON.parse(readFileSync('moves/body_slam.json', 'utf8')));
  if (!read.ok) throw Error(read.problems.join('\n'));
  return read.move;
};
const scale = { spread: 1, height: 1, corner: -1.5 };
test('hips drag preserves other targets and source, then poses both through the runtime', () => {
  const move = load(),
    result = move.results[0],
    pose = result.poses[0];
  const s: Selection = {
    result: result.id,
    pose: pose.id,
    who: 'attacker',
    handle: 'hips',
    sizes: ['medium', 'medium'],
    pairingOnly: false,
  };
  const moved = dragPoint(move, s, [-0.35, 0.85, 0], scale, false);
  const man = selectionAt(moved, s).man;
  expect(man.leftFoot).toEqual(pose.attacker.leftFoot);
  expect(man.rightHand).toEqual(pose.attacker.rightHand);
  expect(move.results[0].poses[0].attacker.hips.up).not.toBe(0.85);
  const men = { attacker: rig(), defender: rig() };
  poseAt(men, (t) => momentAt(moved, moved.results[0], t, 'medium', 'medium'), 0, moved.category);
  expect(men.attacker.at('pelvis')[1]).toBeCloseTo(0.85);
});
test('planted foot remains locked until release, pairing edit leaves base alone', () => {
  const move = load(),
    result = move.results[0],
    pose = result.poses[0];
  const s: Selection = {
    result: result.id,
    pose: pose.id,
    who: 'attacker',
    handle: 'leftFoot',
    sizes: ['medium', 'medium'],
    pairingOnly: true,
  };
  expect(dragPoint(move, s, [0, 0, 0], scale, false)).toBe(move);
  const edited = dragPoint(move, s, [0, 0.2, 0], scale, true);
  expect(edited.results).toEqual(move.results);
  expect(selectionAt(edited, s).man.leftFoot.target).toEqual({
    kind: 'space',
    from: 'start',
    forward: 0,
    up: 0.2,
    right: 0,
  });
  expect(JSON.parse(exportMove(move)).status).toBe('draft');
});
test('drag matches projected shift in each view', () => {
  for (const view of ['front', 'side', 'top', 'behind', 'orbit'] as const) {
    const axes = cameraAxes(view, 0.3, 0.2),
      start = [0, 1, 0] as const;
    const end = dragWorld(start, axes, 25, -12, 600);
    const p = project(start, axes, 800, 600),
      q = project(end, axes, 800, 600);
    expect(q[0] - p[0]).toBeCloseTo(25);
    expect(q[1] - p[1]).toBeCloseTo(-12);
  }
});

test('camera fit keeps projected rig visible and spreads coincident handles', () => {
  const points = [
    [-0.4, 0, 0],
    [-0.4, 1.8, 0],
    [0.4, 0, 0],
    [0.4, 1.8, 0],
  ] as const;
  const axes = fitView('side', 0, 0, points, 1280, 550);
  const dots = points.map((p) => project(p, axes, 1280, 550));
  expect(Math.max(...dots.map((p) => p[1])) - Math.min(...dots.map((p) => p[1]))).toBeGreaterThan(380);
  expect(dots.every(([x, y]) => x > 0 && x < 1280 && y > 0 && y < 550)).toBe(true);
  const placed = separateDots(Array.from({ length: 10 }, () => [200, 200]));
  expect(
    placed.every((p, i) => placed.slice(0, i).every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) >= 19 - 1e-8))
  ).toBe(true);
});
