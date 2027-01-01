import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import { momentAt } from '../src/data/moveFile/sample';
import { partAt } from '../src/scenes/three/fromFile/parts';
import { poseMen } from '../src/scenes/three/fromFile/pose';
import { referenceSkeleton } from '../tools/moves/referenceRig';
import { bodyTargets, uniqueTargets } from '../tools/moves/editorPicking';
import { cameraAxes, project } from '../tools/moves/editorView';
import { beginManipulation, previewManipulation } from '../tools/moves/editorManipulation';
import { finishBodyDrag } from '../tools/moves/editorSticky';
import { captureGesture, type ActiveDrag } from '../tools/moves/editorGesture';
import type { Selection } from '../tools/moves/editorEdit';

function fixture() {
  const parsed = readMove(JSON.parse(readFileSync('tests/fixtures/legacy-grapple-ready.json', 'utf8')));
  if (!parsed.ok) throw Error(parsed.problems.join(','));
  const move = parsed.move,
    result = move.results[0],
    pose = result.poses[0];
  const men = { attacker: referenceSkeleton(), defender: referenceSkeleton() };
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
  if (!target) throw Error('missing hand target');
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
  const rect = { left: 100, top: 50, width: 800, height: 500 };
  const frame = {
    pane: { element: { getBoundingClientRect: () => rect } },
    axes,
    width: 800,
    height: 500,
  } satisfies NonNullable<Parameters<typeof finishBodyDrag>[5]>;
  return { move, men, gesture, axes, rect, frame };
}

function overChest(
  men: ReturnType<typeof fixture>['men'],
  axes: ReturnType<typeof cameraAxes>,
  rect: { left: number; top: number }
) {
  const [x, y] = project(partAt(men.defender, 'chest', [0, 0, 0]), axes, 800, 500);
  return { clientX: rect.left + x, clientY: rect.top + y };
}

test('a drag commit can attach a visible target; a pointer outside the pane does not snap', () => {
  const { move, men, gesture, axes, rect, frame } = fixture();
  const preview = previewManipulation(gesture, 30, 20);
  expect(preview).not.toBe(move);
  const point = overChest(men, axes, rect);
  const drag = {
    gesture,
    before: move,
    timeBefore: 0,
    x: point.clientX - 30,
    y: point.clientY - 20,
    pointer: 1,
  } satisfies ActiveDrag;

  const attached = finishBodyDrag(drag, preview, false, point, men, frame);
  expect(attached.committed).toBe(true);
  expect(attached.inserted).toBe(false);
  expect(attached.message).toContain('leftHand holds defender chest');
  expect(attached.move.results[0].poses[0].attacker.leftHand.target.kind).toBe('body');

  const outside = { clientX: rect.left - 10, clientY: point.clientY };
  const loose = finishBodyDrag(drag, preview, false, outside, men, frame);
  expect(loose.committed).toBe(true);
  expect(loose.message).toBeUndefined();
  expect(loose.move.results[0].poses[0].attacker.leftHand.target.kind).toBe('space');
});

test('cancel, unchanged previews and inserted steps report one transaction correctly', () => {
  const { move, men, gesture, axes, rect, frame } = fixture();
  const preview = previewManipulation(gesture, 30, 20);
  const point = overChest(men, axes, rect);
  const drag = {
    gesture,
    before: move,
    timeBefore: 0,
    x: point.clientX - 30,
    y: point.clientY - 20,
    pointer: 1,
  } satisfies ActiveDrag;

  const cancelled = finishBodyDrag(drag, preview, true, point, men, frame);
  expect(cancelled.committed).toBe(false);
  expect(cancelled.move).toBe(move);

  const still = finishBodyDrag(drag, gesture.original, false, point, men, frame);
  expect(still.committed).toBe(false);
  expect(still.move).toBe(move);

  const result = move.results[0];
  const time = (result.poses[0].seconds + result.poses[1].seconds) / 2;
  poseMen(men, momentAt(move, result, time, 'medium', 'medium'), move.category);
  const target = uniqueTargets(bodyTargets(men)).find((t) => t.who === 'attacker' && t.part === 'leftHand');
  if (!target) throw Error('missing hand target at inserted time');
  const captured = captureGesture(
    { ...point, pointerId: 2 },
    move,
    result,
    time,
    men,
    gesture.selected,
    target,
    axes,
    500,
    { before: 0, after: 0 },
    false
  );
  const keyCount = result.poses.length;
  const insertedOriginal = captured.gesture.original.results[0];
  expect(captured.before).toBe(move);
  expect(insertedOriginal.poses).toHaveLength(keyCount + 1);
  const selectedKey = captured.gesture.selected.pose;
  expect(result.poses.some((p) => p.id === selectedKey)).toBe(false);
  expect(insertedOriginal.poses.find((p) => p.id === selectedKey)?.seconds).toBeCloseTo(time, 3);
  const insertedPreview = previewManipulation(captured.gesture, 30, 20);
  const aborted = finishBodyDrag(captured, insertedPreview, true);
  expect(aborted.committed).toBe(false);
  expect(aborted.move).toBe(move);
  expect(aborted.move.results[0].poses).toHaveLength(keyCount);
  const untouched = finishBodyDrag(captured, captured.gesture.original, false);
  expect(untouched.committed).toBe(false);
  expect(untouched.move).toBe(move);
  const inserted = finishBodyDrag(captured, insertedPreview, false);
  expect(inserted.committed).toBe(true);
  expect(inserted.inserted).toBe(true);
  expect(inserted.selected).toBe(selectedKey);
  expect(inserted.move.results[0].poses).toHaveLength(keyCount + 1);
  expect(inserted.move.results[0].poses.find((p) => p.id === selectedKey)?.attacker.leftHand.target).not.toEqual(
    insertedOriginal.poses.find((p) => p.id === selectedKey)?.attacker.leftHand.target
  );
});
