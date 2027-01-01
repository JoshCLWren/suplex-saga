import type { RingGeometry } from './types';

/** The native pair uses the same constant metres-to-pixels scale as its
 * support sprites. A horizontal camera omits local ground depth from y.
 * A first-order mat-line shear restores that component without changing
 * upright height, x, body geometry, or the actors' world anchors. */
export function heldMatSlope(ring: RingGeometry, floor: number, metre: number): number {
  const depth = ring.nativeDepth;
  const span = ring.interiorAt?.(floor);
  if (!depth || !span || !(span[1] > span[0]) || !(metre > 0)) return 0;
  const z = depth.at(floor);
  const scale = (metre * 2 * depth.halfX) / (span[1] - span[0]);
  // A small central difference in ring metres, including perspective at the
  // current anchor. Use one-sided difference when on the rope-plane limit.
  const lower = Math.max(-depth.halfZ, z - 0.05);
  const upper = Math.min(depth.halfZ, z + 0.05);
  if (!(upper > lower)) return 0;
  return ((depth.floor(upper) - depth.floor(lower)) * scale) / ((upper - lower) * metre);
}

/** Convert the orthographic matrix to a depth-sheared projection.
 * cameraLocalZ is local projected depth minus distance from scene origin.
 * Y scale is unchanged; the origin at z=0 stays on the exact same mat line. */
export function shearHeldProjection(elements: number[], slope: number, distance: number): void {
  const coefficient = -elements[5] * slope;
  elements[9] = coefficient;
  elements[13] += coefficient * distance;
}
