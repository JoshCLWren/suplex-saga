import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import { manFor } from '../src/data/moveFile/plants';
import type { Move } from '../src/data/moveFile/move';
import { momentAt } from '../src/data/moveFile/sample';
import { poseAt } from '../src/scenes/three/fromFile/pose';
import { dragPoint, exportMove, selectionAt, type Selection } from '../tools/moves/editorEdit';
import { cameraAxes, dragWorld, fitView, project, separateDots } from '../tools/moves/editorView';
import { Envelope } from '../tools/moves/editorBounds';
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

test('full model envelope fits elevated head and long lift in every view and aspect', () => {
  const envelope = new Envelope();
  envelope.include([
    [-1, 0.04, -0.4],
    [1, 2.3, 0.4],
  ]);
  envelope.include([
    [-0.8, 3.7, -0.5],
    [0.9, 5.4, 0.5],
  ]);
  const before = envelope.corners();
  envelope.include([
    [0, 0.5, 0],
    [0, 4, 0],
  ]);
  expect(envelope.corners()).toEqual(before);
  for (const view of ['side', 'front', 'top', 'behind', 'orbit'] as const)
    for (const [w, h] of [
      [1280, 550],
      [800, 600],
      [390, 450],
    ]) {
      const axes = fitView(view, 0.5, 0.22, before, w, h);
      for (const p of before) {
        const [x, y] = project(p, axes, w, h);
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThan(w);
        expect(y).toBeGreaterThan(0);
        expect(y).toBeLessThan(h);
      }
    }
  envelope.include([[1.2, 6, 0]]);
  expect(envelope.corners().some((p) => p[1] === 6)).toBe(true);
});

test('an unchecked drag clears the actor override so the visible pairing follows the edit', () => {
  const move: Move = load(),
    result = move.results[0],
    pose = result.poses[0];
  move.sizeOverrides.push({
    result: result.id,
    pose: pose.id,
    who: 'defender',
    attackerSize: 'huge',
    defenderSize: 'small',
    man: { ...structuredClone(pose.defender), hips: { ...pose.defender.hips, forward: 0 } },
  });
  const s: Selection = {
    result: result.id,
    pose: pose.id,
    who: 'defender',
    handle: 'hips',
    sizes: ['huge', 'small'],
    pairingOnly: false,
  };
  const moved = dragPoint(move, s, [0.5, 1, 0], scale, false);
  const movedPose = moved.results[0].poses[0];
  expect(movedPose.defender.hips.forward).toBeCloseTo(0.5);
  expect(manFor(moved, moved.results[0], movedPose, 'defender', 'huge', 'small').hips.forward).toBeCloseTo(0.5);
  expect(moved.sizeOverrides.some((o) => o.pose === pose.id && o.who === 'defender')).toBe(false);
});
