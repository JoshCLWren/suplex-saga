import { ROLES, type Man } from '../../../src/data/moveFile/body';
import type { Move } from '../../../src/data/moveFile/move';

const floorTolerance = 0.01;
const minimumTravel = 0.05;

function distance(a: { forward: number; right: number }, b: { forward: number; right: number }) {
  return Math.hypot(b.forward - a.forward, b.right - a.right);
}

function soleTravel(a: Man['leftFoot'], b: Man['leftFoot']) {
  const p = a.target;
  const q = b.target;
  if (a.touches !== 'sole' || b.touches !== 'sole' || p.kind !== 'space' || q.kind !== 'space') return 0;
  if (p.from !== q.from || Math.abs(p.up) > floorTolerance || Math.abs(q.up) > floorTolerance) return 0;
  return distance(p, q);
}

/** Author advisory: two moving sole targets with a translating body, not a claim about posed mesh contact. */
export function glideCandidates(result: Move['results'][number]) {
  return result.poses.slice(1).flatMap((next, i) =>
    ROLES.flatMap((role) => {
      const prev = result.poses[i];
      const a = prev[role];
      const b = next[role];
      if (a.hips.from !== b.hips.from || next.seconds <= prev.seconds) return [];
      const hips = distance(a.hips, b.hips);
      const left = soleTravel(a.leftFoot, b.leftFoot);
      const right = soleTravel(a.rightFoot, b.rightFoot);
      if (Math.min(hips, left, right) < minimumTravel) return [];
      return [{ role, from: prev.id, to: next.id, hips, left, right }];
    })
  );
}
