import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { readMove } from '../src/data/moveFile/check';
import { poseMen } from '../src/scenes/three/fromFile/pose';
import { referenceSkeleton } from '../tools/moves/referenceRig';
import { momentAt } from '../src/data/moveFile/sample';
import { beginManipulation, previewManipulation } from '../tools/moves/editorManipulation';
import { bodyTargets, pickBody, pointHandle, uniqueTargets } from '../tools/moves/editorPicking';
import { cameraAxes, project } from '../tools/moves/editorView';
import type { Selection } from '../tools/moves/editorEdit';
import type { BodyHandle } from '../tools/moves/editorPicking';

function fixture(part: BodyHandle, turning = false) {
  const read = readMove(JSON.parse(readFileSync('tests/fixtures/legacy-grapple-ready.json', 'utf8')));
  if (!read.ok) throw new Error(read.problems.join('\n'));
  const move = read.move,
    result = move.results[0],
    pose = result.poses[0];
  const men = { attacker: referenceSkeleton(), defender: referenceSkeleton() };
  poseMen(men, momentAt(move, result, pose.seconds, 'medium', 'medium'), move.category);
  const targets = bodyTargets(men),
    axes = cameraAxes('side', 0, 0);
  const target = uniqueTargets(targets).find((t) => t.who === 'attacker' && t.part === part);
  if (!target) throw new Error('missing target');
  const selection: Selection = {
    result: result.id,
    pose: pose.id,
    who: 'attacker',
    handle: pointHandle(part) ? part : 'hips',
    sizes: ['medium', 'medium'],
    pairingOnly: false,
  };
  const gesture = beginManipulation(
    move,
    selection,
    target,
    men.attacker,
    axes,
    500,
    { before: 0, after: 0 },
    { spread: 1, height: 1, corner: -1.5 },
    turning
  );
  return { move, pose, targets, target, axes, gesture };
}
test('visible body picking and direct manipulation preserve endpoints except explicit endpoint drag', () => {
  for (const part of ['leftElbow', 'leftKnee', 'head', 'chest', 'hips'] as const) {
    const { move, pose, targets, axes, target, gesture } = fixture(part);
    const [x, y] = project(target.world, axes, 800, 500);
    expect(pickBody(targets, axes, 800, 500, x, y)).toBeDefined();
    expect(previewManipulation(gesture, 1, 1)).toBe(move);
    const edited = previewManipulation(gesture, 20, 15).results[0].poses[0].attacker;
    expect(edited).not.toEqual(pose.attacker);
    for (const h of ['leftHand', 'rightHand', 'leftFoot', 'rightFoot'] as const)
      expect(edited[h].target).toEqual(pose.attacker[h].target);
  }
});
test('palm turn preserves grip and release affects only selected foot on deliberate drag', () => {
  const palm = fixture('leftHand', true);
  const turned = previewManipulation(palm.gesture, 30, 0).results[0].poses[0].attacker;
  expect(turned.leftHand.palm).not.toEqual(palm.pose.attacker.leftHand.palm);
  expect(turned.leftHand.target).toEqual(palm.pose.attacker.leftHand.target);
  expect(turned.leftHand.shape).toEqual(palm.pose.attacker.leftHand.shape);
  const foot = fixture('leftFoot');
  const lifted = previewManipulation(foot.gesture, 30, -15).results[0].poses[0].attacker;
  expect(lifted.leftFoot.target).not.toEqual(foot.pose.attacker.leftFoot.target);
  expect(lifted.rightFoot.target).toEqual(foot.pose.attacker.rightFoot.target);
  expect(lifted.leftHand.target).toEqual(foot.pose.attacker.leftHand.target);
});
