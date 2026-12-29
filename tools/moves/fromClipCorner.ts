import type { Man, Target, RING_PARTS } from '../../src/data/moveFile/body';
import type { Role } from '../../src/data/moveFile/sample';
import { sub, type Vec } from '../../src/data/moveFile/vec';
import { ringAt } from '../../src/scenes/three/fromFile/limbs';

export type RingSpan = {
  id: string;
  who: Role;
  limb: 'leftHand' | 'rightHand' | 'leftFoot' | 'rightFoot';
  part: (typeof RING_PARTS)[number];
  from: number;
  to: number;
  touches?: 'sole' | 'toes';
  /** Physical source surface height, rather than estimating it from a bone centre. */
  surfaceHeight?: number;
};
export interface ClipOrigin {
  middle: number;
  /** Source clip's corner post X, in metres, if this animation begins at a corner. */
  corner?: number;
  category: string;
}
const cm = (x: number) => Math.round(x * 100) / 100;
export const spot = (v: Vec) => ({ forward: cm(v[0]), up: cm(v[1]), right: cm(v[2]) });
export const cornerX = (category: string) => (category === 'toprope' ? 1.5 : -1.5);
/** Derive the start mark from the physical post, not the opening actors' midpoint. */
export const originX = (origin: ClipOrigin) =>
  origin.corner === undefined ? origin.middle : origin.corner - cornerX(origin.category);
/** Inverse of the runtime placement: corner height is not scaled with the wrestler. */
export function clipPlace(
  origin: ClipOrigin,
  p: Vec,
  spread: number,
  size: number,
  from: 'start' | 'corner'
): Man['hips'] {
  const worldX = p[0] - originX(origin);
  return {
    from,
    ...spot([
      (worldX - (from === 'corner' ? cornerX(origin.category) : 0)) / spread,
      p[1] / (from === 'corner' ? 1 : size),
      p[2] / spread,
    ]),
  };
}
export function ringTarget(origin: ClipOrigin, part: RingSpan['part'], p: Vec): Extract<Target, { kind: 'ring' }> {
  const world: Vec = [p[0] - originX(origin), p[1], p[2]];
  return { kind: 'ring', part, offset: spot(sub(world, ringAt(part, cornerX(origin.category)))) };
}
export function ringSpanAt(spans: readonly RingSpan[], who: Role, limb: RingSpan['limb'], seconds: number) {
  return spans.find((s) => s.who === who && s.limb === limb && seconds >= s.from && seconds <= s.to);
}
export function hipsOrigin(
  origin: ClipOrigin,
  who: Role,
  seconds: number,
  spans: readonly RingSpan[]
): 'corner' | 'start' {
  const perched =
    (origin.category === 'diving' && who === 'attacker') || (origin.category === 'toprope' && who === 'defender');
  return origin.corner !== undefined &&
    perched &&
    (seconds === 0 ||
      spans.some((s) => s.who === who && s.part === 'top_turnbuckle' && seconds >= s.from && seconds <= s.to))
    ? 'corner'
    : 'start';
}
