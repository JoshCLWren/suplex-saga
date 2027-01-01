import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import { momentAt } from '../src/data/moveFile/sample';
import { cornerX, poseAt } from '../src/scenes/three/fromFile/pose';
import { partAt } from '../src/scenes/three/fromFile/parts';
import { ringAt } from '../src/scenes/three/fromFile/limbs';
import { MATCH_STAGE_TURN } from '../src/scenes/three/matchAngle';
import { dot, sub, unit, length, mix } from '../src/data/moveFile/vec';
import type { Result } from '../src/data/moveFile/move';
import { rig } from './support/rig';
import { activeCorner, neighbours, previousResult, propAt, ringLayout } from '../tools/moves/editorStageData';
import { ring } from '../tools/moves/editorStageObjects';
import { propThree } from '../src/scenes/three/fromFile/propArt';
import { cameraAxes } from '../tools/moves/editorView';
const move = () => {
  const read = readMove(JSON.parse(readFileSync('tests/fixtures/legacy-grapple-ready.json', 'utf8')));
  if (!read.ok) throw Error(read.problems.join('\n'));
  return read.move;
};
test('ghost keys are strictly before and after, including endpoints, and an old result cannot leak into another move', () => {
  const m = move(),
    r = m.results[0],
    [a, b, c] = r.poses;
  expect(neighbours(r, b.seconds)).toEqual({ before: a.seconds, after: c.seconds });
  expect(neighbours(r, (a.seconds + b.seconds) / 2)).toEqual({ before: a.seconds, after: b.seconds });
  expect(neighbours(r, 0).before).toBeUndefined();
  expect(neighbours(r, r.poses[r.poses.length - 1].seconds).after).toBeUndefined();
  expect(previousResult({ ...m, id: 'other' }, m, r)).toBeUndefined();
  expect(previousResult(m, m, r)).toBe(r);
});
test('ring surfaces pass through the runtime rope targets; match camera sees the inverse game stage yaw', () => {
  const layout = ringLayout();
  expect(layout.near).toBe(ringAt('near_top_rope', 0)[0]);
  expect(layout.right).toBe(ringAt('right_middle_rope', 0)[2]);
  expect(layout.rows).toContain(ringAt('far_middle_rope', 0)[1]);
  const cam = cameraAxes('match', 0, 0),
    v = unit(sub(cam.position, cam.center));
  expect(v[0]).toBeCloseTo(-Math.sin(MATCH_STAGE_TURN));
  expect(v[1]).toBeCloseTo(0);
});
test('held prop exists only inside its named span, follows posed hands and turns through opposite angles without collapsing', () => {
  const m = move(),
    r = m.results[0],
    [a, b, c] = r.poses;
  const men = { attacker: rig(), defender: rig() };
  poseAt(men, (t) => momentAt(m, r, t, 'medium', 'medium'), b.seconds, m.category);
  const prop: Result['props'][number] = {
    id: 'prop',
    item: 'chair',
    who: 'defender',
    hand: 'both',
    fromPose: b.id,
    toPose: c.id,
    angles: [
      { id: b.id, points: { forward: 1, up: 0, right: 0 } },
      { id: c.id, points: { forward: -1, up: 0, right: 0 } },
    ],
  };
  expect(propAt(men, r, prop, a.seconds)).toBeUndefined();
  expect(propAt(men, r, prop, c.seconds + 0.001)).toBeUndefined();
  const first = propAt(men, r, prop, b.seconds)!,
    half = propAt(men, r, prop, (b.seconds + c.seconds) / 2)!,
    last = propAt(men, r, prop, c.seconds)!;
  expect(first.grip).toEqual(
    mix(partAt(men.defender, 'left_hand', [0, 0, 0]), partAt(men.defender, 'right_hand', [0, 0, 0]), 0.5)
  );
  expect(dot(first.points, last.points)).toBeCloseTo(-1);
  expect(dot(first.points, half.points)).toBeCloseTo(0);
  expect(length(half.points)).toBeCloseTo(1);
});

test('the three-dimensional arena places and shows its active corner post and pad only for raised moves', () => {
  const arena = ring(propThree(THREE));
  let post: THREE.Mesh | undefined, pad: THREE.Mesh | undefined;
  arena.root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    if (node.name === 'active corner post') post = node;
    if (node.name === 'active top turnbuckle') pad = node;
  });
  if (!post || !pad) throw new Error('missing active corner');
  for (const [category, x] of [
    ['diving', -1.5],
    ['toprope', 1.5],
  ] as const) {
    arena.setCorner(category);
    expect(post.visible).toBe(true);
    expect(pad.visible).toBe(true);
    expect(post.position.toArray()).toEqual([x, 0.7, 0]);
    expect(pad.position.toArray()).toEqual([x, 1.23, 0]);
    expect(new THREE.Box3().setFromObject(post).max.y).toBeCloseTo(ringAt('corner_post', cornerX(category))[1]);
    expect(new THREE.Box3().setFromObject(pad).max.y).toBeCloseTo(ringAt('top_turnbuckle', cornerX(category))[1]);
  }
  arena.setCorner('strike');
  expect(post.visible).toBe(false);
  expect(pad.visible).toBe(false);
  arena.dispose();
});

test('the active pad and post coincide with the poser targets in both raised categories', () => {
  for (const cat of ['diving', 'toprope'] as const) {
    const corner = activeCorner(cat);
    expect(corner.post).toEqual(ringAt('corner_post', cornerX(cat)));
    expect(corner.pad).toEqual(ringAt('top_turnbuckle', cornerX(cat)));
    expect(corner.post).toEqual([cat === 'diving' ? -1.5 : 1.5, 1.4, 0]);
    expect(corner.pad).toEqual([cat === 'diving' ? -1.5 : 1.5, 1.3, 0]);
  }
});
