// Ordinary authored exchanges need a whole-outcome staging interval, not a margin around the hips.
import type { Move, Result } from '../../data/moveFile/move';
import type { Man } from '../../data/moveFile/body';
import type { PairBoundsX, PairEnvelope } from '../three/pairBounds';
import { clamp, type RingGeometry } from './types';

export function nativeUsesRingAnchors(move: Move, result: Result): boolean {
  if (move.category === 'diving' || move.category === 'toprope') return true;
  const anchored = (man: Man) =>
    man.hips.from === 'corner' ||
    [man.leftHand.target, man.rightHand.target, man.leftFoot.target, man.rightFoot.target].some(
      (target) => target.kind === 'ring' || (target.kind === 'space' && target.from === 'corner')
    );
  return (
    result.contacts.some((c) => c.against.kind === 'ring') ||
    result.poses.some((p) => anchored(p.attacker) || anchored(p.defender)) ||
    move.sizeOverrides.some((o) => o.result === result.id && anchored(o.man))
  );
}

/** The origin is fixed before the wrestlers approach. Mirrored clips occupy the reflected interval. */
export function fitNativeOrigin(
  preferred: number,
  metre: number,
  dir: 1 | -1,
  rope: PairBoundsX,
  pair: PairBoundsX
): number | undefined {
  const [a, b] = [dir * pair[0] * metre, dir * pair[1] * metre];
  const lo = rope[0] - Math.min(a, b);
  const hi = rope[1] - Math.max(a, b);
  return lo <= hi ? clamp(preferred, lo, hi) : undefined;
}

/** Find the nearest usable floor line, never change the athlete's metre scale.
 * The runtime pair is an orthographic image, so its rotated depth is compared with the
 * projected floor's metric calibration, not left/right screen coordinates. */
export function fitNativePlacement(
  preferred: number,
  floor: number,
  metre: number,
  dir: 1 | -1,
  ring: RingGeometry,
  pair: PairEnvelope
): { origin: number; floor: number } | undefined {
  if (!ring.interiorAt) return undefined;
  const depth = ring.nativeDepth;
  if (!depth) {
    const origin = fitNativeOrigin(preferred, metre, dir, ring.interiorAt(floor), pair.x);
    return origin === undefined ? undefined : { origin, floor };
  }
  const safeFloor = clamp(floor, depth.floor(-depth.halfZ), depth.floor(depth.halfZ));
  const preferredZ = depth.at(safeFloor);
  const candidates = [preferredZ];
  for (let z = -depth.halfZ; z <= depth.halfZ; z += 0.025) candidates.push(z);
  candidates.sort((a, b) => Math.abs(a - preferredZ) - Math.abs(b - preferredZ));
  for (const z of candidates) {
    const y = z === preferredZ ? safeFloor : depth.floor(z);
    if (y < ring.top || y > ring.bottom) continue;
    const span = ring.interiorAt(y);
    const k = (metre * 2 * depth.halfX) / (span[1] - span[0]);
    if (z + pair.z[0] * k < -depth.halfZ || z + pair.z[1] * k > depth.halfZ) continue;
    const origin = fitNativeOrigin(preferred, metre, dir, span, pair.x);
    if (origin !== undefined) return { origin, floor: y };
  }
  return undefined;
}
