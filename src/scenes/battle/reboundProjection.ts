import { REBOUND, type ReboundPlan } from './reboundRules';
import type { RingGeometry } from '../stage/types';

type ReboundRing = Pick<RingGeometry, 'interiorAt' | 'nativeDepth'>;
type Leg = 'approach' | 'contact' | 'return';

/** Immutable physical travel from the accepted route; no pixel targets survive a layout change. */
export interface ReboundTraversal {
  readonly facing: 1 | -1;
  readonly startInward: number;
  readonly floorOffset: number;
  readonly depth?: number;
}

export function captureReboundTraversal(
  route: ReboundPlan,
  x: number,
  floor: number,
  homeY: number,
  metre: number,
  ring: ReboundRing
): ReboundTraversal {
  return {
    facing: route.facing,
    startInward: ((x - route.rope) * route.facing) / metre,
    floorOffset: (floor - homeY) / metre,
    depth: ring.nativeDepth?.at(floor),
  };
}

/** Re-evaluate the current rope and floor using the same physical distance/progress. */
export function projectReboundTraversal(
  traversal: ReboundTraversal,
  leg: Leg,
  share: number,
  homeY: number,
  metre: number,
  ring: ReboundRing
): { x: number; y: number; rope: number } | undefined {
  if (!Number.isFinite(metre) || metre <= 0 || !Number.isFinite(share)) return undefined;
  const y =
    traversal.depth !== undefined && ring.nativeDepth
      ? ring.nativeDepth.floor(traversal.depth)
      : homeY + traversal.floorOffset * metre;
  const span = ring.interiorAt?.(y);
  if (!span || !Number.isFinite(y) || !span.every(Number.isFinite)) return undefined;
  const rope = traversal.facing === 1 ? span[0] : span[1];
  const t = Math.max(0, Math.min(1, share));
  const clearance = REBOUND.backClearance;
  const inward =
    leg === 'approach'
      ? t === 1
        ? clearance
        : traversal.startInward + (clearance - traversal.startInward) * t
      : leg === 'return'
        ? clearance + REBOUND.returnDistance * t
        : clearance;
  if (!Number.isFinite(inward) || inward < 0 || inward * metre > span[1] - span[0]) return undefined;
  return { x: rope + traversal.facing * inward * metre, y, rope };
}
