import { expect, it, vi } from 'vitest';
import { ordinaryPinFile, showNativePin } from '../src/scenes/battle/pinCover';
import { readMove } from '../src/data/moveFile/check';
import { matchFiles } from '../src/data/moveFile/catalogue';

it.each([
  [0, false],
  [180, false],
  [0, true],
  [180, true],
] as const)('internal cover yaw %s faceDown=%s is authored and never in the menu', (yaw, faceDown) => {
  const file = ordinaryPinFile(yaw, faceDown);
  const checked = readMove(file);
  expect(checked.ok, checked.ok ? '' : checked.problems.join('; ')).toBe(true);
  expect(matchFiles.get(file.id)).toBeUndefined();
  const [hit] = file.results;
  const held = hit.poses.find((p) => p.id === hit.heldPose)!;
  expect(held.attacker.facing).toBe(90);
  expect(held.attacker.pitch).toBeGreaterThan(80);
  expect(held.defender.pitch).toBe(-90);
  expect(hit.poses.every((p) => p.defender.hips.forward === 0 && p.defender.hips.right === 0)).toBe(true);
  expect(hit.poses.at(-1)?.attacker.hips).toEqual(hit.poses[0].attacker.hips);
  expect(hit.defenderEnds).toBe('down');
});

it('both depth sides keep the same target anchor and rotate the coverer toward the receiver', () => {
  const far = ordinaryPinFile(180, false, -1).results[0].poses.find((p) => p.id === 'cover')!;
  const near = ordinaryPinFile(180, false, 1).results[0].poses.find((p) => p.id === 'cover')!;
  expect(far.attacker.hips.right).toBe(-near.attacker.hips.right);
  expect(far.attacker.facing).toBe(-near.attacker.facing);
  expect(far.defender.hips).toEqual(near.defender.hips);
});

it('tries reflected depth if the first exact-anchor cover cannot fit, with no catalogue mutation', async () => {
  const play = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  const attacker = { spatialContinuity: true, sprite: { x: 100, flipX: false } };
  const target = { spatialContinuity: true, sprite: { x: 200, flipX: true }, lieFace: 'up' };
  expect(await Reflect.apply(showNativePin, undefined, [{ play }, attacker, target])).toBe(true);
  expect(play).toHaveBeenCalledTimes(2);
  const [a, b] = play.mock.calls.map(([options]) =>
    ordinaryPinFile(180, false, options.internalFile.results[0].poses[2].attacker.hips.right < 0 ? -1 : 1)
  );
  expect(a.results[0].poses[2].attacker.hips.right).toBe(-b.results[0].poses[2].attacker.hips.right);
  expect(matchFiles.get('internal_cross_body_pin')).toBeUndefined();
  const refused = vi.fn().mockResolvedValue(false);
  expect(await Reflect.apply(showNativePin, undefined, [{ play: refused }, attacker, target])).toBe(false);
  expect(refused).toHaveBeenCalledTimes(2);
});
