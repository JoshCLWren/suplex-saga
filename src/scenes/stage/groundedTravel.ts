import { exitFloor } from './nativeExitDepth';
import type { PairPlacementFrame } from '../three/pairRenderer';
import type { PairEnvelope } from '../three/pairBounds';
import type { Running } from './nativeRun';
import { clamp, type RingGeometry } from './types';

/** A drag can withdraw existing rope overlap, never push a new body into a rope. */
const EGRESS_TOLERANCE_METRES = 0.02;
export interface GroundedTravel {
  ring: RingGeometry;
  initialDepth: number;
}

/** Same world-depth calibration used by ordinary native ring placement. */
export function depthScale(ring: RingGeometry, floor: number, metre: number): number | undefined {
  const span = ring.interiorAt?.(floor);
  const depth = ring.nativeDepth;
  if (!depth || !span || !(metre > 0) || !(span[1] > span[0])) return undefined;
  return (metre * 2 * depth.halfX) / (span[1] - span[0]);
}

/** Distances beyond each rope plane, in ring metres. Test both ends of the depth
 * interval because a perspective-projected ring is narrower farther from the camera. */
function intrusion(
  envelope: PairEnvelope,
  origin: number,
  floor: number,
  metre: number,
  dir: 1 | -1,
  ring: RingGeometry
): readonly number[] | undefined {
  const depth = ring.nativeDepth;
  const k = depthScale(ring, floor, metre);
  if (!depth || k === undefined || !ring.interiorAt) return undefined;
  const z = depth.at(floor);
  const lo = z + envelope.z[0] * k;
  const hi = z + envelope.z[1] * k;
  const a = ring.interiorAt(depth.floor(clamp(lo, -depth.halfZ, depth.halfZ)));
  const b = ring.interiorAt(depth.floor(clamp(hi, -depth.halfZ, depth.halfZ)));
  const x = [origin + dir * envelope.x[0] * metre, origin + dir * envelope.x[1] * metre];
  return [
    Math.max(0, Math.max(a[0], b[0]) - Math.min(...x)) / metre,
    Math.max(0, Math.max(...x) - Math.min(a[1], b[1])) / metre,
    Math.max(0, -depth.halfZ - lo),
    Math.max(0, hi - depth.halfZ),
  ];
}

/** Explicit egress only. Every native sampled frame may retain at most the
 * receiver's existing starting intrusion, with bounded numeric tolerance. The
 * final full pair must be inside all four ropes. An ordinary attack never uses this. */
export function groundedEgressFits(
  frames: readonly PairPlacementFrame[],
  origin: number,
  floor: number,
  metre: number,
  dir: 1 | -1,
  ring: RingGeometry
): boolean {
  if (frames.length < 2) return false;
  const initial = intrusion(frames[0].target, origin, floor, metre, dir, ring);
  if (!initial) return false;
  for (const [i, frame] of frames.entries()) {
    const over = intrusion(frame.target, origin, floor, metre, dir, ring);
    const actor = intrusion(frame.actor, origin, floor, metre, dir, ring);
    if (
      !over ||
      !actor ||
      actor.some((value) => value > EGRESS_TOLERANCE_METRES) ||
      over.some((value, side) => value > (i === frames.length - 1 ? 0 : initial[side]) + EGRESS_TOLERANCE_METRES)
    )
      return false;
  }
  return true;
}

/** The pair camera is horizontal. A native grounded travel additionally projects
 * its actual local ground depth onto the mat's floor line rather than jumping at the end. */
export function groundedTravelFloor(m: Running, role: 'a' | 'b' = 'b'): number {
  const travel = m.groundedTravel;
  const local = m.hips.depth?.[role];
  if (m.exitDepth && local !== undefined) return exitFloor(m.exitDepth, m.floor, m.metre, local);
  if (!travel || local === undefined) return m.floor;
  return projectTravelFloor(travel, m.floor, m.metre, local);
}

export function projectTravelFloor(travel: GroundedTravel, floor: number, metre: number, local: number): number {
  const depth = travel.ring.nativeDepth;
  const k = depthScale(travel.ring, floor, metre);
  return !depth || k === undefined ? floor : depth.floor(depth.at(floor) + (local - travel.initialDepth) * k);
}

/** A failed corner exit is still perched. All other supported endpoints use
 * the active pair projection, with old noncontinuous legacy clips unchanged. */
export function nativeSettledFloor(
  m: Running,
  role: 'a' | 'b',
  unit: { stance: string; sprite?: { y: number } }
): number {
  const end = role === 'a' ? m.scene.file?.attackerEnds : m.scene.file?.defenderEnds;
  if (m.continuous && unit.stance === 'top' && end === 'on_top_rope' && unit.sprite) return unit.sprite.y;
  return m.dive || m.entryFloor || m.continuous ? groundedTravelFloor(m, role) : (unit.sprite?.y ?? m.floor);
}
