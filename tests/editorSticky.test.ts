import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { readMove } from '../src/data/moveFile/check';
import { momentAt } from '../src/data/moveFile/sample';
import { poseMen } from '../src/scenes/three/fromFile/pose';
import { referenceSkeleton } from '../tools/moves/referenceRig';
import { bodyTargets, uniqueTargets } from '../tools/moves/editorPicking';
import { cameraAxes, project } from '../tools/moves/editorView';
import { beginManipulation } from '../tools/moves/editorManipulation';
import { stickyDrop, offsetAt, dropTarget } from '../tools/moves/editorSticky';
import { surfaceAt, setSurfaceProfile } from '../src/scenes/three/fromFile/modelFit';
import { add, sub, length, scale, type Vec } from '../src/data/moveFile/vec';
import type { Selection } from '../tools/moves/editorEdit';
import { partAt } from '../src/scenes/three/fromFile/parts';

function fixture() {
  const parsed = readMove(JSON.parse(readFileSync('tests/fixtures/legacy-grapple-ready.json', 'utf8')));
  if (!parsed.ok) throw Error(parsed.problems.join(','));
  const move = parsed.move,
    result = move.results[0],
    pose = result.poses[0],
    men = { attacker: referenceSkeleton(), defender: referenceSkeleton() };
  pose.attacker.hips.forward = -0.18;
  pose.defender.hips.forward = 0.18;
  poseMen(men, momentAt(move, result, 0, 'medium', 'medium'), move.category);
  const select: Selection = {
    result: result.id,
    pose: pose.id,
    who: 'attacker',
    handle: 'leftHand',
    sizes: ['medium', 'medium'],
    pairingOnly: false,
  };
  const target = uniqueTargets(bodyTargets(men)).find((t) => t.who === 'attacker' && t.part === 'leftHand');
  if (!target) throw Error('missing hand');
  const axes = cameraAxes('side', 0, 0);
  const gesture = beginManipulation(
    move,
    select,
    target,
    men.attacker,
    axes,
    500,
    { before: 0, after: 0 },
    { height: 1, spread: 1, corner: -1.5 },
    false
  );
  return { move, result, pose, men, gesture, axes };
}
test('drop is sticky only when a visible body is under the endpoint and only after motion', () => {
  const { move, pose, men, gesture, axes } = fixture();
  const target = partAt(men.defender, 'chest', [0, 0, 0]);
  const [x, y] = project(target, axes, 800, 500);
  expect(stickyDrop(gesture, men, axes, 800, 500, x, y, 1, 1)).toBeUndefined();
  expect(stickyDrop(gesture, men, axes, 800, 500, 0, 0, 50, 50)).toBeUndefined();
  const result = stickyDrop(gesture, men, axes, 800, 500, x, y, 30, 20);
  if (!result || !('move' in result)) throw Error(JSON.stringify(result));
  const after = result.move.results[0].poses[0].attacker;
  expect(after.leftHand.target.kind).toBe('body');
  expect(after.leftHand.shape).toBe('grip');
  for (const h of ['rightHand', 'leftFoot', 'rightFoot'] as const) expect(after[h]).toEqual(pose.attacker[h]);
  expect(result.move.results[0].poses.slice(1)).toEqual(move.results[0].poses.slice(1));
  expect(readMove(result.move).ok).toBe(true);
});
test('local offset round-trips measured torso and limb basis and follows a moved man', () => {
  const man = referenceSkeleton();
  setSurfaceProfile(man, { chest: 0.18, left_forearm: 0.06 });
  for (const part of ['chest', 'left_forearm'] as const) {
    const p = surfaceAt(man, part, [0, 0, 0.04], [0, 1, 1]);
    const off = offsetAt(man, part, p, part),
      local: Vec = [off.forward, off.up, off.right];
    expect(length(sub(surfaceAt(man, part, local, [0, 1, 1]), p))).toBeLessThan(1e-6);
    man.holder.position.set(0.3, 0.15, -0.2);
    man.holder.updateMatrixWorld(true);
    expect(length(sub(surfaceAt(man, part, local, [0.3, 1.15, 0.8]), add(p, [0.3, 0.15, -0.2])))).toBeLessThan(1e-6);
    man.reset();
  }
});
test('self limb excluded; a mutual dependency does not become an attachment', () => {
  const { move, pose, men, gesture, axes } = fixture();
  // Existing defender hand reaches the attacker's dragged arm. Make the visible target a mutually dependent limb.
  pose.defender.leftHand.target = {
    kind: 'body',
    who: 'attacker',
    part: 'left_hand',
    offset: { forward: 0, up: 0, right: 0 },
  };
  // Change the target man's position to make his left forearm distinct for the ray.
  men.defender.holder.position.set(0.6, 0, 0.4);
  men.defender.holder.updateMatrixWorld(true);
  const p = partAt(men.defender, 'left_forearm', [0, 0, 0]);
  const [x, y] = project(p, axes, 800, 500);
  const hit = dropTarget(men, { who: 'attacker', limb: 'leftHand' }, axes, 800, 500, x, y);
  expect(hit?.who).toBe('defender');
  expect(hit?.part).toMatch(/^left_(forearm|hand|upper_arm)$/);
  const res = stickyDrop(gesture, men, axes, 800, 500, x, y, 30, 30);
  expect(res).toHaveProperty('rejected');
  expect(move.results[0].poses[0].attacker.leftHand.target).toEqual(pose.attacker.leftHand.target);
});

test('a torso drop on a turned-away man names the back instead of the chest', () => {
  const { move, result, pose, men } = fixture();
  pose.defender.facing = 180;
  poseMen(men, momentAt(move, result, 0, 'medium', 'medium'), move.category);
  const axes = cameraAxes('front', 0, 0);
  const [x, y] = project(partAt(men.defender, 'chest', [0, 0, 0]), axes, 800, 500);
  const hit = dropTarget(men, { who: 'attacker', limb: 'leftHand' }, axes, 800, 500, x, y);
  expect(hit?.who).toBe('defender');
  expect(hit?.part).toBe('upper_back');
});

test('the posed hand follows its named grip through motion between two keys', () => {
  const { men, gesture, axes } = fixture();
  const [x, y] = project(partAt(men.defender, 'chest', [0, 0, 0]), axes, 800, 500);
  const landed = stickyDrop(gesture, men, axes, 800, 500, x, y, 30, 20);
  if (!landed || !('move' in landed)) throw Error('no sticky drop');
  const move = landed.move,
    result = move.results[0],
    first = result.poses[0];
  const second = structuredClone(first);
  second.id = 'moved';
  second.seconds = 0.5;
  second.defender.hips.forward += 0.12;
  result.poses = [first, second];
  const point = (t: number) => {
    poseMen(men, momentAt(move, result, t, 'medium', 'medium'), move.category);
    const grip = first.attacker.leftHand.target;
    if (grip.kind !== 'body') throw Error('not attached');
    const palm = add(
      men.attacker.at('hand_l'),
      scale(sub(men.attacker.at('middle_01_l'), men.attacker.at('hand_l')), 0.6)
    );
    const surface = surfaceAt(
      men[grip.who],
      grip.part,
      [grip.offset.forward, grip.offset.up, grip.offset.right],
      men.attacker.at('upperarm_l')
    );
    return { palm, surface };
  };
  const start = point(0),
    mid = point(0.25),
    end = point(0.5);
  expect(length(sub(mid.surface, start.surface))).toBeGreaterThan(0.04);
  expect(length(sub(end.palm, start.palm))).toBeGreaterThan(0.05);
  expect(length(sub(mid.palm, mid.surface))).toBeLessThan(0.12);
  expect(length(sub(end.palm, end.surface))).toBeLessThan(0.12);
});
