import type { Capsule } from '../../data/moveFile/clipping';
import { MATCH_STAGE_TURN } from './matchAngle';

export type PairBoundsX = readonly [number, number];

/** Orthographic x projection of the posed body envelopes, with margin for hair and gear. */
export function projectedPairBounds(capsules: readonly Capsule[], padding = 0.12): PairBoundsX | undefined {
  if (!capsules.length) return undefined;
  const cos = Math.cos(MATCH_STAGE_TURN);
  const sin = Math.sin(MATCH_STAGE_TURN);
  let left = Infinity;
  let right = -Infinity;
  for (const { start, end, radius } of capsules) {
    const a = cos * start[0] + sin * start[2];
    const b = cos * end[0] + sin * end[2];
    left = Math.min(left, a - radius, b - radius);
    right = Math.max(right, a + radius, b + radius);
  }
  return [left - padding, right + padding];
}

/** Slide the orthographic window only when the full body would cross its edge.
 * Caller compensates the picture's world position by exactly the same shift. */
export function pairCanvasCentre([left, right]: PairBoundsX, preferred: number, half: number): number {
  const min = right - half;
  const max = left + half;
  if (min > max) return (left + right) / 2;
  return Math.max(min, Math.min(max, preferred));
}

export function includePairWorldBounds(
  previous: PairBoundsX | undefined,
  [left, right]: PairBoundsX,
  origin: number,
  direction: 1 | -1,
  metre: number
): PairBoundsX {
  const a = origin + direction * left * metre;
  const b = origin + direction * right * metre;
  return [Math.min(a, b, previous?.[0] ?? Infinity), Math.max(a, b, previous?.[1] ?? -Infinity)];
}
