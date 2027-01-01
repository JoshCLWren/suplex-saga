// A bounded entry translation uses the actual authored starting roots, not assigned team sides.
import type { CombatUnit } from '../BattleScene';
import { MATCH_STAGE_TURN } from '../three/matchAngle';
import type { PairEnvelope } from '../three/pairBounds';
import { fitNativePlacement } from './nativeRingFit';
import { clamp, type RingGeometry } from './types';

interface EntryActor {
  x: number;
  y: number;
  stance: CombatUnit['stance'];
}
export function entryDirection(
  a: EntryActor,
  b: EntryActor,
  roots: { a: number; b: number },
  fallback: 1 | -1
): 1 | -1 {
  const gap = roots.b - roots.a;
  if (Math.abs(gap) < 0.01 || Math.abs(b.x - a.x) < 1) return fallback;
  return (b.x - a.x) * gap < 0 ? -1 : 1;
}

export function facingLeft(yaw: number, direction: 1 | -1): boolean {
  return direction * Math.cos((yaw * Math.PI) / 180 - MATCH_STAGE_TURN) < 0;
}

/** Exact rigid common placement preserves all clip contacts. A non-standing actor must
 * already be at its required entry point; do not drag a grounded body to make room. */
export function fitLiveEntry(
  a: EntryActor,
  b: EntryActor,
  roots: { a: number; b: number },
  metre: number,
  dir: 1 | -1,
  ring: RingGeometry,
  envelope: PairEnvelope
): { origin: number; floor: number } | undefined {
  const preferred = b.x - dir * roots.b * metre;
  const fit = fitNativePlacement(preferred, b.y, metre, dir, ring, envelope);
  if (!fit) return undefined;
  const canStep = (actor: EntryActor, x: number) =>
    actor.stance === 'up' || actor.stance === 'back' || Math.hypot(x - actor.x, fit.floor - actor.y) <= metre * 0.02;
  if (!canStep(a, fit.origin + dir * roots.a * metre) || !canStep(b, fit.origin + dir * roots.b * metre))
    return undefined;
  return fit;
}

export function entryProgress(elapsed: number, duration: number): number {
  return clamp(elapsed / Math.max(1, duration), 0, 1);
}
