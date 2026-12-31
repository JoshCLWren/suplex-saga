/** A move file at one moment: both men between two key poses, for one pairing of sizes. */
import type { Man } from './body';
import type { Move, Pose, Result, SIZES } from './move';
import { sampleScalar } from '../../choreography/scalarTrack';
import { manFor } from './plants';

export type Size = (typeof SIZES)[number];
export type Role = 'attacker' | 'defender';

/** The two key poses around a moment, and how far from the first to the second (0 to 1, already eased). */
export interface Moment {
  from: Record<Role, Man>;
  to: Record<Role, Man>;
  share: number;
  /** Explicit track-owned heads do not acquire automatic loose-head motion. */
  drivenHeads?: readonly Role[];
}

const EASES: Record<Pose['ease'], (t: number) => number> = {
  steady: (t) => t,
  speed_up: (t) => t * t,
  slow_down: (t) => 1 - (1 - t) * (1 - t),
  smooth: (t) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2),
  snap: (t) => (t < 1 ? 0 : 1),
};

export function momentAt(move: Move, result: Result, seconds: number, attackerSize: Size, defenderSize: Size): Moment {
  const { poses } = result;
  let i = 0;
  while (i < poses.length - 2 && seconds >= poses[i + 1].seconds) i++;
  const first = poses[i];
  const next = poses[i + 1] ?? first;
  const span = next.seconds - first.seconds;
  const raw = span > 0 ? Math.min(1, Math.max(0, (seconds - first.seconds) / span)) : 0;
  const men = (pose: Pose): Record<Role, Man> => ({
    attacker: manFor(move, result, pose, 'attacker', attackerSize, defenderSize),
    defender: manFor(move, result, pose, 'defender', attackerSize, defenderSize),
  });
  const moment: Moment = { from: men(first), to: men(next), share: EASES[next.ease](raw) };
  if (!result.headTracks?.length) return moment;
  const driven = new Set<Role>();
  for (const track of result.headTracks) {
    const field = track.kind === 'head_nod' ? 'nod' : 'turn';
    const value = sampleScalar(track.keys, seconds, (ease, t) => EASES[ease](t));
    const who = track.who;
    // Both endpoints receive the exact independently sampled scalar, so body easing cannot alter it.
    for (const endpoint of [moment.from, moment.to]) {
      const man = endpoint[who];
      endpoint[who] = { ...man, head: { ...man.head, [field]: value } };
    }
    driven.add(who);
  }
  return { ...moment, drivenHeads: [...driven] };
}

export const lengthOf = (result: Result): number => result.poses[result.poses.length - 1]?.seconds ?? 0;
