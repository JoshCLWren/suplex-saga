import type { Capsule } from '../../data/moveFile/clipping';
import { MATCH_STAGE_TURN } from './matchAngle';

export type PairBoundsX = readonly [number, number];
export interface PairEnvelope {
  x: PairBoundsX;
  z: PairBoundsX;
  /** World-space vertical body envelope (optional for legacy ring-only fixtures). */
  y?: PairBoundsX;
}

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

/** Full chronological clip sweep with all named keys and 30hz interpolated samples.
 * Uses the same deterministic solver as playback, not only the starting hips or keyframes. */
export function samplePairEnvelope(
  duration: number,
  keys: readonly number[],
  sample: (ms: number) => readonly Capsule[]
): PairEnvelope | undefined {
  const times = new Set([0, duration, ...keys]);
  for (let ms = 0; ms < duration; ms += 1000 / 30) times.add(ms);
  let bounds: PairBoundsX | undefined;
  let z0 = Infinity,
    z1 = -Infinity,
    y0 = Infinity,
    y1 = -Infinity;
  const cos = Math.cos(MATCH_STAGE_TURN),
    sin = Math.sin(MATCH_STAGE_TURN);
  for (const ms of [...times].sort((a, b) => a - b)) {
    // Keep modest margin for skin beyond the capsule envelope and between samples.
    const caps = sample(ms);
    const next = projectedPairBounds(caps, 0.04);
    for (const cap of caps)
      for (const p of [cap.start, cap.end]) {
        const z = -sin * p[0] + cos * p[2];
        z0 = Math.min(z0, z - cap.radius - 0.04);
        z1 = Math.max(z1, z + cap.radius + 0.04);
        y0 = Math.min(y0, p[1] - cap.radius - 0.12);
        y1 = Math.max(y1, p[1] + cap.radius + 0.12);
      }
    if (next) bounds = includePairWorldBounds(bounds, next, 0, 1, 1);
  }
  return bounds && { x: bounds, z: [z0, z1], y: [y0, y1] };
}
