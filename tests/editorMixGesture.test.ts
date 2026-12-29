import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import type { Move, Result } from '../src/data/moveFile/move';
import { momentAt } from '../src/data/moveFile/sample';
import { poseMen } from '../src/scenes/three/fromFile/pose';
import { sizeOf } from '../src/scenes/three/fromFile/parts';
import { captureGesture } from '../tools/moves/editorGesture';
import { beginPointGesture } from '../tools/moves/editorPointGesture';
import { dragTargetWorld } from '../tools/moves/editorDragTarget';
import { manBetween } from '../tools/moves/editorMix';
import { bodyTargets, uniqueTargets } from '../tools/moves/editorPicking';
import { historySafe, navigable, readEditableMove } from '../tools/moves/editorDraftRead';
import { dragKeyAt, removeKey } from '../tools/moves/editorTimeline';
import { cameraAxes } from '../tools/moves/editorView';
import { referenceSkeleton } from '../tools/moves/referenceRig';
import type { Selection } from '../tools/moves/editorEdit';

const load = (): Move => {
  const read = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!read.ok) throw new Error(read.problems.join('\n'));
  return structuredClone(read.move);
};
const geometry = { spread: 2, height: 1.5, corner: -1.5 };
const resultOf = (move: Move, id = 'hit'): Result => {
  const result = move.results.find((r) => r.id === id);
  if (!result) throw new Error('Missing result ' + id);
  return result;
};

test('a moment between men blends body terms and resolves crossing ring origins in world space', () => {
  const move = load();
  const a = structuredClone(resultOf(move).poses[0].attacker);
  const b = structuredClone(a);
  a.hips = { from: 'start', forward: 1, up: 0.5, right: 0.2 };
  b.hips = { from: 'corner', forward: 0.5, up: 1.2, right: -0.4 };
  a.facing = 0;
  b.facing = 180;
  a.chest.bend = -10;
  b.chest.bend = 30;
  a.head.nod = 5;
  b.head.nod = 25;
  a.rightHand.target = {
    kind: 'body',
    who: 'defender',
    part: 'chest',
    offset: { forward: 0.1, up: 0.2, right: 0.3 },
  };
  b.rightHand.target = {
    kind: 'body',
    who: 'defender',
    part: 'chest',
    offset: { forward: 0.3, up: 0, right: 0.1 },
  };
  a.leftHand.target = { kind: 'body', who: 'defender', part: 'chest', offset: { forward: 0, up: 0, right: 0 } };
  b.leftHand.target = { kind: 'body', who: 'defender', part: 'head', offset: { forward: 0, up: 0, right: 0 } };
  a.leftFoot.target = { kind: 'ring', part: 'near_top_rope', offset: { forward: 1, up: 0, right: 0 } };
  b.leftFoot.target = { kind: 'ring', part: 'near_top_rope', offset: { forward: 0, up: 0, right: 2 } };
  a.rightFoot.target = { kind: 'ring', part: 'apron', offset: { forward: 0, up: 0, right: 0 } };
  b.rightFoot.target = { kind: 'ring', part: 'near_top_rope', offset: { forward: 0, up: 0, right: 0 } };
  a.leftHand.palm = { forward: 1, up: 0, right: 0 };
  b.leftHand.palm = null;
  a.rightHand.elbow = { forward: 0, up: 0, right: 1 };
  b.rightHand.elbow = { forward: 0, up: 0, right: -1 };

  const half = manBetween(a, b, 0.5, geometry);
  // Start world [2, 0.75, 0.4]; corner world [-0.5, 1.2, -0.8]; midpoint [0.75, 0.975, -0.2].
  expect(half.hips.from).toBe('start');
  expect(half.hips.forward).toBeCloseTo(0.375, 10);
  expect(half.hips.up).toBeCloseTo(0.65, 10);
  expect(half.hips.right).toBeCloseTo(-0.1, 10);
  expect(half.facing).toBe(90);
  expect(half.chest.bend).toBe(10);
  expect(half.head.nod).toBe(15);
  expect(half.rightHand.target).toEqual({
    kind: 'body',
    who: 'defender',
    part: 'chest',
    offset: { forward: 0.2, up: 0.1, right: 0.2 },
  });
  expect(half.leftFoot.target).toEqual({
    kind: 'ring',
    part: 'near_top_rope',
    offset: { forward: 0.5, up: 0, right: 1 },
  });
  expect(half.rightHand.elbow).toEqual({ forward: 0, up: 0, right: 0 });
  // A grip cannot be half of each body part or half of each ring hold: the nearer one wins.
  expect(manBetween(a, b, 0.3, geometry).leftHand.target).toEqual(a.leftHand.target);
  expect(manBetween(a, b, 0.7, geometry).leftHand.target).toEqual(b.leftHand.target);
  expect(manBetween(a, b, 0.3, geometry).rightFoot.target).toEqual(a.rightFoot.target);
  expect(manBetween(a, b, 0.7, geometry).rightFoot.target).toEqual(b.rightFoot.target);
  expect(manBetween(a, b, 0.3, geometry).leftHand.palm).toEqual(a.leftHand.palm);
  expect(manBetween(a, b, 0.7, geometry).leftHand.palm).toBeNull();
  // Endpoints are independent copies, not aliases into either authored pose.
  const cloned = manBetween(a, b, 0, geometry);
  expect(cloned).toEqual(a);
  cloned.chest.bend = 99;
  expect(a.chest.bend).toBe(-10);
  expect(manBetween(a, b, 1, geometry)).toEqual(b);
});

test('a space target crossing start and corner keeps its world spot when written back', () => {
  const move = load();
  const a = structuredClone(resultOf(move).poses[0].attacker);
  const b = structuredClone(a);
  a.leftFoot.target = { kind: 'space', from: 'start', forward: 1, up: 0, right: 0 };
  b.leftFoot.target = { kind: 'space', from: 'corner', forward: 0, up: 1, right: 0 };
  const half = manBetween(a, b, 0.5, geometry);
  // Start world [2, 0, 0], corner world [-1.5, 1, 0]; midpoint [0.25, 0.5, 0].
  expect(half.leftFoot.target).toEqual({
    kind: 'space',
    from: 'start',
    forward: 0.125,
    up: 0.5 / 1.5,
    right: 0,
  });
});

test('drag targets respect the active corner and the scaling of standing points', () => {
  const move = load();
  const man = structuredClone(resultOf(move).poses[0].attacker);
  man.hips = { from: 'corner', forward: 0.2, up: 1.4, right: -0.1 };
  man.leftHand.target = { kind: 'space', from: 'start', forward: 0.3, up: 0.8, right: 0.4 };
  man.rightHand.target = { kind: 'body', who: 'defender', part: 'chest', offset: { forward: 0, up: 0, right: 0 } };

  const falling = { ...move, category: 'diving' as const };
  expect(dragTargetWorld(falling, man, 'hips', 2, 1.5, [9, 9, 9])).toEqual([-1.5 + 0.4, 1.4, -0.2]);
  expect(dragTargetWorld({ ...move, category: 'toprope' }, man, 'hips', 2, 1.5, [9, 9, 9])).toEqual([
    1.5 + 0.4,
    1.4,
    -0.2,
  ]);
  const hand = dragTargetWorld(move, man, 'leftHand', 2, 1.5, [9, 9, 9]);
  [0.6, 1.2, 0.8].forEach((v, i) => expect(hand[i]).toBeCloseTo(v, 10));
  // A visible body grip has no authored spot; it keeps the picked world point.
  expect(dragTargetWorld(move, man, 'rightHand', 2, 1.5, [9, 9, 9])).toEqual([9, 9, 9]);
});

function dragFixture() {
  const move = load();
  const result = resultOf(move);
  const men = { attacker: referenceSkeleton(), defender: referenceSkeleton() };
  const time = (result.poses[0].seconds + result.poses[1].seconds) / 2;
  poseMen(men, momentAt(move, result, time, 'medium', 'medium'), move.category);
  const target = uniqueTargets(bodyTargets(men)).find((t) => t.who === 'attacker' && t.part === 'hips');
  if (!target) throw new Error('Missing hips target');
  const selection: Selection = {
    result: result.id,
    pose: result.poses[0].id,
    who: 'attacker',
    handle: 'hips',
    sizes: ['medium', 'medium'],
    pairingOnly: false,
  };
  return { move, result, men, time, target, selection };
}

test('starting a drag at an unkeyed moment inserts one step and starts from that step', () => {
  const { move, result, men, time, target, selection } = dragFixture();
  const before = structuredClone(move);
  const axes = cameraAxes('side', 0, 0);
  const captured = captureGesture(
    { clientX: 40, clientY: 50, pointerId: 3 } as PointerEvent,
    move,
    result,
    time,
    men,
    selection,
    target,
    axes,
    500,
    { before: 0, after: 0 },
    false
  );
  expect(move).toEqual(before);
  expect(captured.before).toBe(move);
  expect(captured.gesture.original.results[0].poses).toHaveLength(result.poses.length + 1);
  expect(captured.gesture.selected.pose).toMatch(/^step_\d+$/);
  expect(captured.gesture.original.status).toBe('draft');
  expect(captured.pointer).toBe(3);
  expect([captured.x, captured.y]).toEqual([40, 50]);

  const [a, d] = [sizeOf(men.attacker), sizeOf(men.defender)];
  const point = beginPointGesture(
    move,
    result,
    time,
    selection,
    target.world,
    { clientX: 12, clientY: 14 },
    axes,
    [a, d],
    { before: 0, after: 0 }
  );
  expect(point.gesture.original.results[0].poses).toHaveLength(result.poses.length + 1);
  expect(point.gesture.selected.pose).toMatch(/^step_\d+$/);
  expect(point.seconds).toBeCloseTo(Math.round(time * 1000) / 1000, 6);
});

test('a drag within slider resolution edits the existing key instead of adding one', () => {
  const move = load();
  const result = resultOf(move);
  const at = result.poses[0].seconds;
  const snapped = dragKeyAt(move, result, at + 0.001);
  expect(snapped.move).toBe(move);
  expect(snapped.key).toBe(result.poses[0].id);
  expect(snapped.seconds).toBe(at);
  const added = dragKeyAt(move, result, at + 0.02);
  expect(added.key).toMatch(/^step_\d+$/);
  expect(added.move.results[0].poses.find((p) => p.id === added.key)?.seconds).toBeCloseTo(at + 0.02, 6);
});

test('deleting a step shrinks its spans to the neighbours and removes its size overrides', () => {
  const move = load();
  const result = resultOf(move);
  for (const pose of result.poses)
    for (const who of ['attacker', 'defender'] as const) {
      pose[who].leftFoot.slides = 'yes';
      pose[who].rightFoot.slides = 'yes';
    }
  const [, p1, p2, p3] = result.poses;
  result.contacts.push({
    id: 'grip_span',
    hold: 'grip',
    who: 'attacker',
    part: 'left_hand',
    against: { kind: 'mat' },
    fromPose: p1.id,
    toPose: p3.id,
  });
  result.props.push({
    id: 'swing',
    item: 'chair',
    who: 'attacker',
    hand: 'left',
    fromPose: p1.id,
    toPose: p3.id,
    angles: [
      { id: p1.id, points: { forward: 1, up: 0, right: 0 } },
      { id: p2.id, points: { forward: 0, up: 1, right: 0 } },
      { id: p3.id, points: { forward: 0, up: 0, right: 1 } },
    ],
  });
  move.sizeOverrides.push({
    result: result.id,
    pose: p2.id,
    who: 'attacker',
    attackerSize: 'small',
    defenderSize: 'huge',
    man: structuredClone(p2.attacker),
  });
  expect(readMove(move).ok).toBe(true);

  const removed = removeKey(move, result.id, p2.id);
  const next = resultOf(removed);
  expect(next.poses.map((p) => p.id)).toEqual(result.poses.filter((p) => p.id !== p2.id).map((p) => p.id));
  expect(next.contacts.find((c) => c.id === 'grip_span')).toMatchObject({ fromPose: p1.id, toPose: p3.id });
  expect(next.props.find((p) => p.id === 'swing')?.angles.map((a) => a.id)).toEqual([p1.id, p3.id]);
  expect(move.sizeOverrides.some((o) => o.pose === p2.id)).toBe(true);
  expect(removed.sizeOverrides.some((o) => o.pose === p2.id)).toBe(false);
  expect(readMove(removed).ok).toBe(true);

  const fromCut = removeKey(move, result.id, p1.id);
  expect(resultOf(fromCut).contacts.find((c) => c.id === 'grip_span')).toMatchObject({
    fromPose: p2.id,
    toPose: p3.id,
  });
  const toCut = removeKey(move, result.id, p3.id);
  expect(resultOf(toCut).contacts.find((c) => c.id === 'grip_span')).toMatchObject({ fromPose: p1.id, toPose: p2.id });
});

test('a held step and an unknown step are protected from deletion', () => {
  const move = load();
  const result = resultOf(move);
  const held = result.poses[1].id;
  result.heldPose = held;
  expect(() => removeKey(move, result.id, held)).toThrow(/hold or pin/);
  expect(() => removeKey(move, result.id, 'no_such_pose')).toThrow(/Select a step/);
});

test('a draft with broken move rules stays navigable, but an unusable timeline or ready file does not', () => {
  const broken = { ...load(), status: 'draft' as const, category: 'diving' as const };
  expect(readMove(broken).ok).toBe(false);
  expect(navigable(broken)).toBe(true);
  expect(historySafe(broken)).toBe(true);
  const editable = readEditableMove(broken);
  expect(editable.ok).toBe(true);
  if (editable.ok) expect(editable.warnings.join(' ')).toContain('diving move starts');

  const duplicate = load();
  duplicate.results[0].poses[1].id = duplicate.results[0].poses[0].id;
  expect(navigable(duplicate)).toBe(false);
  expect(historySafe(duplicate)).toBe(false);
  expect(readEditableMove(duplicate).ok).toBe(false);

  const missingContact = load();
  missingContact.results[0].contacts.push({
    id: 'dangling',
    hold: 'press',
    who: 'attacker',
    part: 'left_hand',
    against: { kind: 'mat' },
    fromPose: 'missing_pose',
    toPose: missingContact.results[0].poses.at(-1)!.id,
  });
  expect(navigable(missingContact)).toBe(false);

  const readyWithFault = { ...broken, status: 'ready' as const };
  expect(historySafe(readyWithFault)).toBe(false);
  expect(historySafe({ ...load(), status: 'ready' as const })).toBe(true);
});
