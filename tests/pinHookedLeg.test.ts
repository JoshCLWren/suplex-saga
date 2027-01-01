import { expect, test } from 'vitest';
import { ordinaryPinFile } from '../src/scenes/battle/pinCover';
import { readMove } from '../src/data/moveFile/check';

// Hooked-leg pin guard (#954). Authored geometry only: real-mesh support and
// leg clearance at the held key live in pinCoverGeometry.test.ts.
test.each([0, 180] as const)('hooked-leg cover yaw %s hooks the far shin with supported legs', (yaw) => {
  for (const side of [-1, 1] as const) {
    const file = ordinaryPinFile(yaw, false, side, 'hooked_leg');
    const checked = readMove(file);
    expect(checked.ok, checked.ok ? '' : checked.problems.join('; ')).toBe(true);
    expect(file.name).toBe('Hooked-leg cover');
    const [hit] = file.results;
    expect(hit.heldPose).toBe('cover');
    const held = hit.poses.find((pose) => pose.id === 'cover')!;
    // Receiver root fixed through the whole track; shoulders stay down.
    expect(hit.poses.every((p) => p.defender.hips.forward === 0 && p.defender.hips.right === 0)).toBe(true);
    expect(held.defender.pitch).toBe(-90);
    // Hooked leg raised and bent at the held key, flat again after release.
    const footUps = (man: typeof held.defender) =>
      [man.leftFoot.target, man.rightFoot.target].map((t) => (t.kind === 'space' ? t.up : -1));
    expect(Math.max(...footUps(held.defender))).toBeGreaterThan(0.4);
    expect(Math.max(...footUps(hit.poses.at(-1)!.defender))).toBeLessThan(0.2);
    // One hand cradles the far shin; the other presses the shoulder.
    const hands = [held.attacker.leftHand.target, held.attacker.rightHand.target];
    expect(hands.some((t) => t.kind === 'body' && t.part.endsWith('_shin'))).toBe(true);
    expect(hands.some((t) => t.kind === 'body' && t.part.endsWith('_shoulder'))).toBe(true);
    // Pinner legs never fold under the receiver: both feet stay on his own
    // side of the receiver's body axis, one sole planted on the mat.
    for (const foot of [held.attacker.leftFoot, held.attacker.rightFoot]) {
      if (foot.target.kind !== 'space') throw Error('expected space foot');
      expect(Math.abs(foot.target.right)).toBeGreaterThan(0.9);
      expect(Math.sign(foot.target.right)).toBe(side);
    }
    const soles = [held.attacker.leftFoot, held.attacker.rightFoot].filter((f) => f.touches === 'sole');
    expect(soles).toHaveLength(1);
    if (soles[0].target.kind === 'space') expect(soles[0].target.up).toBe(0);
    // Chest across the torso, not sitting on the lap.
    expect(Math.abs(held.attacker.pitch)).toBeGreaterThan(70);
    expect(held.attacker.hips.up).toBeGreaterThan(0.45);
    expect(held.attacker.hips.up).toBeLessThan(0.7);
  }
});

test('face-down receiver keeps the roll cover, never the hooked leg', () => {
  const file = ordinaryPinFile(180, true, -1, 'hooked_leg');
  expect(file.name).toBe('Cross-body cover');
  expect(file.results[0].poses.map((p) => p.id)).toContain('roll_back');
});
