import { heldMatSlope } from './heldMatProjection';
import type { RingGeometry } from './types';
type DepthPair = { a: number; b: number };
export interface NativeExitDepth {
  ring: RingGeometry;
  reference: number;
}

/** An anchored top-rope exit starts at the existing receiver mat reference. A
 * shear preserves the unchanged metre and the actual pair's projected depth.
 * Reject an exit whose final roots cannot land on the real mat; never merge
 * their anchors by separately clamping them. */
export function nativeExitDepth(
  ring: RingGeometry,
  floor: number,
  metre: number,
  initial: DepthPair | undefined,
  end: DepthPair | undefined
): NativeExitDepth | undefined {
  if (!ring.nativeDepth || !initial || !end || ![initial.a, initial.b, end.a, end.b].every(Number.isFinite)) return;
  const exit = { ring, reference: initial.b };
  const slope = heldMatSlope(ring, floor, metre);
  if (!(slope > 0)) return;
  const lo = Math.max(ring.top, ring.nativeDepth.floor(-ring.nativeDepth.halfZ));
  const hi = Math.min(ring.bottom, ring.nativeDepth.floor(ring.nativeDepth.halfZ));
  if (
    [end.a, end.b].some((z) => {
      const y = exitFloor(exit, floor, metre, z);
      return y < lo || y > hi;
    })
  )
    return;
  return exit;
}
export function exitFloor(exit: NativeExitDepth, floor: number, metre: number, localDepth: number) {
  return floor + heldMatSlope(exit.ring, floor, metre) * metre * (localDepth - exit.reference);
}
