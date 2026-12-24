/**
 * The editor's changes to a move, as plain functions, so that a script or an agent can make the same edits
 * as the buttons do.
 */
import type { BodyKey, MoveKey } from '../../src/data/moves/format';

/** A spot on a man, in body heights from the middle he turns about, as painted: y downwards, not mirrored. */
export interface Pin {
  lx: number;
  ly: number;
}

const radians = (degrees: number) => (degrees * Math.PI) / 180;
const hundredth = (v: number) => Math.round(v * 1000) / 1000;

/** Where the spot is from his middle once tilted: x forwards, y downwards. `flip` is -1 when mirrored. */
export function offsetOf(pin: Pin, degrees: number, flip: 1 | -1): [x: number, y: number] {
  const [c, s] = [Math.cos(radians(degrees)), Math.sin(radians(degrees))];
  return [flip * pin.lx * c - pin.ly * s, flip * pin.lx * s + pin.ly * c];
}

/** The spot on him that is at this place: x along the mat, height above it. */
export function pinPoint(b: BodyKey, x: number, height: number, flip: 1 | -1): Pin {
  const [dx, dy] = [x - b.x, b.y + 0.5 - height];
  const [c, s] = [Math.cos(radians(b.r)), Math.sin(radians(b.r))];
  return { lx: flip * (dx * c + dy * s), ly: -dx * s + dy * c };
}

/** Tilts him about the pinned spot, so the spot stays where it is. */
export function turnPinned(b: BodyKey, pin: Pin, degrees: number, flip: 1 | -1): void {
  const [x0, y0] = offsetOf(pin, b.r, flip);
  const [x1, y1] = offsetOf(pin, degrees, flip);
  b.x = hundredth(b.x + x0 - x1);
  b.y = hundredth(b.y - y0 + y1);
  b.r = degrees;
}

/** Gives every later step the same shift and tilt this step has just been given. */
export function carryLater(keys: MoveKey[], step: number, who: 'a' | 'd', before: BodyKey): void {
  const now = keys[step][who];
  const [dx, dy, dr] = [now.x - before.x, now.y - before.y, now.r - before.r];
  for (const k of keys.slice(step + 1)) {
    k[who].x = hundredth(k[who].x + dx);
    k[who].y = hundredth(k[who].y + dy);
    k[who].r += dr;
  }
}

/** Moves a step to a new time, keeping the gaps after it. */
export function retime(keys: MoveKey[], step: number, ms: number): void {
  if (step < 1) return;
  const shift = Math.max(keys[step - 1].t + 10, Math.round(ms / 10) * 10) - keys[step].t;
  for (const k of keys.slice(step)) k.t += shift;
}

/** Puts a copied position on a man. How high he arcs on the way there belongs to the step, so it stays. */
export function pastePose(target: BodyKey, copied: BodyKey): void {
  delete target.at;
  delete target.tuck;
  delete target.cut;
  const { arc: _, ...pose } = copied;
  Object.assign(target, pose);
}

/** Gives every step where he is in the same pose the layers this step has. Returns how many steps have it. */
export function copyLayers(keys: MoveKey[], step: number, who: 'a' | 'd'): number {
  const from = keys[step][who];
  const same = keys.map((k) => k[who]).filter((b) => b.p === from.p);
  for (const b of same) {
    if (b === from) continue;
    delete b.tuck;
    delete b.cut;
    if (from.tuck) b.tuck = true;
    if (from.cut) b.cut = from.cut;
  }
  return same.length;
}

/** A new pose starts whole: loops drawn round a leg in one picture mean nothing on another. */
export function setPose(b: BodyKey, pose: BodyKey['p']): void {
  if (b.p === pose) return;
  delete b.tuck;
  delete b.cut;
  b.p = pose;
}
