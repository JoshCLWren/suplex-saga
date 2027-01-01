// Route a standing wrestler around a fixed opponent at actual ring world coordinates.
import type { RingGeometry } from '../stage/types';
import { depthScale } from '../stage/groundedTravel';
import { REBOUND } from './reboundRules';

export type FacingIntent = 'front' | 'rear';
export interface MatPoint {
  x: number;
  z: number;
}
export interface FacingRoute {
  intent: FacingIntent;
  points: readonly MatPoint[];
  target: MatPoint;
  face: 1 | -1;
  distance: number;
  stamina: number;
}
const length = (a: MatPoint, b: MatPoint) => Math.hypot(b.x - a.x, b.z - a.z);
function inside(p: MatPoint, halfX: number, halfZ: number) {
  return Number.isFinite(p.x) && Number.isFinite(p.z) && Math.abs(p.x) <= halfX && Math.abs(p.z) <= halfZ;
}
export function matPoint(x: number, y: number, ring: RingGeometry): MatPoint | undefined {
  const span = ring.interiorAt?.(y),
    d = ring.nativeDepth;
  if (!span || !d || span[1] <= span[0] || !Number.isFinite(x) || !Number.isFinite(y)) return;
  const point = { x: d.halfX * ((2 * (x - span[0])) / (span[1] - span[0]) - 1), z: d.at(y) };
  return inside(point, d.halfX, d.halfZ) ? point : undefined;
}
export function projectMat(point: MatPoint, ring: RingGeometry): { x: number; y: number } | undefined {
  const d = ring.nativeDepth;
  if (!d || !inside(point, d.halfX, d.halfZ)) return;
  const y = d.floor(point.z),
    span = ring.interiorAt?.(y);
  if (!span || span[1] <= span[0]) return;
  return { x: span[0] + ((point.x / d.halfX + 1) * (span[1] - span[0])) / 2, y };
}
/** Exact planar closest approach of a line segment to the fixed opponent root. */
export function closestApproach(a: MatPoint, b: MatPoint, p: MatPoint): number {
  const dx = b.x - a.x,
    dz = b.z - a.z;
  const n = dx * dx + dz * dz;
  const t = n ? Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / n)) : 0;
  return Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz);
}

export function planFacingRoute(
  actor: { x: number; y: number },
  opponent: { x: number; y: number; flipX: boolean },
  intent: FacingIntent,
  metre: number,
  ring: RingGeometry
): FacingRoute | undefined {
  const d = ring.nativeDepth;
  const start = matPoint(actor.x, actor.y, ring),
    target = matPoint(opponent.x, opponent.y, ring);
  if (!d || !start || !target || !(metre > 0)) return;
  const forward = opponent.flipX ? -1 : 1;
  const face = (intent === 'front' ? forward : -forward) as 1 | -1;
  // Already on the requested side; a new route isn't needed or payable.
  if ((start.x - target.x) * face >= 0) return;
  const scales = [actor.y, opponent.y, d.floor(-d.halfZ), d.floor(d.halfZ)].map((y) => depthScale(ring, y, metre));
  if (scales.some((k) => k === undefined || !Number.isFinite(k))) return;
  // Use the existing one-athlete clearance from a rope rebound and half of that
  // as the conservative standing-body room at the sides/depth. Account for
  // the worst projected scale so a farther depth doesn't shrink the actor.
  const separation = REBOUND.returnDistance * Math.max(...(scales as number[]));
  const margin = separation / 2;
  const safeX = d.halfX - margin,
    safeZ = d.halfZ - margin;
  if (safeX <= 0 || safeZ <= 0) return;
  const end = { x: target.x + face * separation, z: target.z };
  if (!inside(end, safeX, safeZ)) return;
  const candidates: FacingRoute[] = [];
  for (const side of [-1, 1]) {
    const detourZ = target.z + side * separation;
    const a = { x: Math.max(-safeX, Math.min(safeX, start.x)), z: detourZ };
    const b = { x: end.x, z: detourZ };
    if (!inside(a, safeX, safeZ) || !inside(b, safeX, safeZ)) continue;
    const points = [start, a, b, end];
    // Existing close contact may be exited, but the first leg cannot move
    // closer. The rest of the path stays outside the full clearance.
    const near = Math.min(length(start, target), separation);
    if (
      closestApproach(start, a, target) + Number.EPSILON < near ||
      closestApproach(a, b, target) + Number.EPSILON < separation ||
      closestApproach(b, end, target) + Number.EPSILON < separation
    )
      continue;
    const distance = length(start, a) + length(a, b) + length(b, end);
    candidates.push({ intent, points, target, face, distance, stamina: Math.ceil(distance * REBOUND.staminaPerMetre) });
  }
  return candidates.sort((a, b) => a.distance - b.distance)[0];
}
