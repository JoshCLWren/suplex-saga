import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import type { Man } from '../src/data/moveFile/body';

// Landing-footprint guard for Shove Him Off (#1014, review on PR #1028).
// Plan view in the corner frame (forward, right). The receiver's body segment
// runs from his estimated head (hips + 0.80 m toward the head end when flat)
// to the midpoint of his feet. From landing through finish the attacker's
// mat-level feet and hips must stay clear of that segment, and the receiver's
// head must stay clear of the post at the corner origin. The pre-fix file
// measured 0.25 m attacker clearance and 0.22 m head-to-post; this fails it.
// Sampled authored geometry only: not a mesh collision proof.
type Point = [number, number];

function segmentDistance(p: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const length = dx * dx + dy * dy;
  const t = length === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / length));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

function spacePoint(man: Man, limb: 'leftFoot' | 'rightFoot'): { point: Point; up: number } {
  const target = man[limb].target;
  if (target.kind !== 'space') throw Error('expected a space foot target');
  return { point: [target.forward, target.right], up: target.up };
}

function receiverSegment(defender: Man): [Point, Point] {
  const hips: Point = [defender.hips.forward, defender.hips.right];
  const facing = (defender.facing * Math.PI) / 180;
  const flat = Math.min(1, Math.abs(defender.pitch) / 90);
  const head: Point = [hips[0] - 0.8 * flat * Math.cos(facing), hips[1] - 0.8 * flat * Math.sin(facing)];
  const left = spacePoint(defender, 'leftFoot').point;
  const right = spacePoint(defender, 'rightFoot').point;
  return [head, [(left[0] + right[0]) / 2, (left[1] + right[1]) / 2]];
}

function lerpMan(a: Man, b: Man, t: number): Man {
  const man = structuredClone(a);
  for (const key of ['forward', 'up', 'right'] as const) {
    man.hips[key] = a.hips[key] + t * (b.hips[key] - a.hips[key]);
  }
  man.facing = a.facing + t * (b.facing - a.facing);
  man.pitch = a.pitch + t * (b.pitch - a.pitch);
  for (const limb of ['leftFoot', 'rightFoot'] as const) {
    const from = a[limb].target;
    const to = b[limb].target;
    const into = man[limb].target;
    if (from.kind !== 'space' || to.kind !== 'space' || into.kind !== 'space') {
      throw Error('expected space foot targets through the fall');
    }
    for (const key of ['forward', 'up', 'right'] as const) {
      into[key] = from[key] + t * (to[key] - from[key]);
    }
  }
  return man;
}

test('shove hit receiver lands flat clear of the attacker footprint and the post', () => {
  const read = readMove(JSON.parse(readFileSync('moves/shove_him_off.json', 'utf8')));
  if (!read.ok) throw Error(read.problems.join('; '));
  const hit = read.move.results.find((result) => result.id === 'hit');
  if (!hit) throw Error('missing hit');
  const byId = new Map(hit.poses.map((pose) => [pose.id, pose]));
  for (const id of ['landing', 'step_clear', 'settle', 'finish']) {
    const pose = byId.get(id)!;
    const [head, feet] = receiverSegment(pose.defender);
    expect(Math.hypot(head[0], head[1]), `${id} head to post`).toBeGreaterThanOrEqual(0.55);
    expect(pose.defender.pitch, `${id} receiver flat`).toBeLessThanOrEqual(-85);
    expect(pose.defender.hips.up, `${id} receiver on mat`).toBeLessThanOrEqual(0.28);
    for (const limb of ['leftFoot', 'rightFoot'] as const) {
      const foot = spacePoint(pose.attacker, limb);
      if (foot.up <= 0.45) {
        expect(segmentDistance(foot.point, head, feet), `${id} attacker ${limb}`).toBeGreaterThanOrEqual(0.55);
      }
    }
    const attackerHips: Point = [pose.attacker.hips.forward, pose.attacker.hips.right];
    expect(segmentDistance(attackerHips, head, feet), `${id} attacker hips`).toBeGreaterThanOrEqual(0.55);
  }
  // Interpolated topple through finish: once the receiver is near the mat,
  // a mat-level attacker boot never enters his footprint.
  const topple = byId.get('topple')!;
  const fall = hit.poses.filter((pose) => pose.seconds >= topple.seconds);
  for (let i = 0; i + 1 < fall.length; i++) {
    for (let step = 0; step <= 20; step++) {
      const t = step / 20;
      const attacker = lerpMan(fall[i].attacker, fall[i + 1].attacker, t);
      const defender = lerpMan(fall[i].defender, fall[i + 1].defender, t);
      if (defender.hips.up > 0.6) continue;
      const [head, feet] = receiverSegment(defender);
      for (const limb of ['leftFoot', 'rightFoot'] as const) {
        const foot = spacePoint(attacker, limb);
        if (foot.up <= 0.45) {
          expect(segmentDistance(foot.point, head, feet)).toBeGreaterThanOrEqual(0.45);
        }
      }
    }
  }
  const finish = byId.get('finish')!;
  // Visible separation in the side projection too, not only in plan depth:
  // the attacker backs past the receiver's feet before the finish.
  const [, receiverFeet] = receiverSegment(finish.defender);
  expect(finish.attacker.hips.forward).toBeLessThan(receiverFeet[0] - 0.1);
  expect(Math.abs(finish.attacker.pitch)).toBeLessThan(20);
  expect(finish.attacker.hips.up).toBeGreaterThan(0.89);
  expect(hit.attackerEnds).toBe('standing');
  expect(hit.defenderEnds).toBe('down');
});
