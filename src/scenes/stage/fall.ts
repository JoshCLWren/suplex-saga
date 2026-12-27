// A move off the top rope starts up on the corner and has to end down on the mat.
import type { MoveKey } from '../../data/moves';

/** How long the drop takes when the move has no leap marked before the landing. */
const DROP_MS = 400;

/**
 * The floor under both men at this moment, in screen pixels. It is the corner's height until they leave
 * the top, then falls with them to the mat, so they land out in the ring and not up by the ropes.
 * A move where only one man comes down keeps the corner's height.
 */
export function floorUnder(keys: MoveKey[], ms: number, corner: number, mat: number): number {
  const last = keys[keys.length - 1];
  const lands = keys.find((k) => k.fx === 'slam')?.t;
  if (lands === undefined || last.a.p !== 'onback' || last.d.p !== 'onback') return corner;
  const leaps = keys.find((k) => k.fx === 'whoosh' && k.t < lands)?.t ?? Math.max(0, lands - DROP_MS);
  const t = Math.min(1, Math.max(0, (ms - leaps) / Math.max(1, lands - leaps)));
  // slow off the corner, fast into the mat
  return corner + (mat - corner) * t * t;
}
