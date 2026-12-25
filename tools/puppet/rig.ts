/** The puppet's skeleton: where each painted part hangs, and how dragging moves it. Pure arithmetic. */

export type Vec = readonly [x: number, y: number];
export type View = 'front' | 'front34' | 'side' | 'back34' | 'back';
export const VIEWS: readonly View[] = ['front', 'front34', 'side', 'back34', 'back'];

export const BONES = [
  'hips', 'belly', 'chest', 'head',
  'upperarmNear', 'forearmNear', 'handNear', 'upperarmFar', 'forearmFar', 'handFar',
  'thighNear', 'shinNear', 'footNear', 'thighFar', 'shinFar', 'footFar',
] as const;
export type Bone = (typeof BONES)[number];

export const PARENT: Record<Bone, Bone | null> = {
  hips: null, belly: null, chest: 'belly', head: 'chest',
  upperarmNear: 'chest', forearmNear: 'upperarmNear', handNear: 'forearmNear',
  upperarmFar: 'chest', forearmFar: 'upperarmFar', handFar: 'forearmFar',
  thighNear: 'hips', shinNear: 'thighNear', footNear: 'shinNear',
  thighFar: 'hips', shinFar: 'thighFar', footFar: 'shinFar',
};

export const rotate = ([x, y]: Vec, deg: number): Vec => {
  const r = (deg * Math.PI) / 180;
  return [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)];
};
export const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1]];
export const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1]];
export const length = ([x, y]: Vec): number => Math.hypot(x, y);
/** Direction in degrees, clockwise on screen. */
export const heading = ([x, y]: Vec): number => (Math.atan2(y, x) * 180) / Math.PI;
export const wrap = (deg: number): number => ((((deg + 180) % 360) + 360) % 360) - 180;

/**
 * Bends a two-bone limb so its end lands on `target`, or points straight at it when out of reach.
 * `upper` and `lower` are the two bones as they lie with no turn on them. Returns each bone's turn
 * from that, both measured on screen. `bend` picks which way the middle joint goes.
 */
export function reach(root: Vec, target: Vec, upper: Vec, lower: Vec, bend: 1 | -1): [upperTurn: number, lowerTurn: number] {
  const [a, b] = [length(upper), length(lower)];
  const to = sub(target, root);
  const d = Math.min(Math.max(length(to), Math.abs(a - b) + 0.01), a + b - 0.01);
  const inner = (Math.acos((a * a + d * d - b * b) / (2 * a * d)) * 180) / Math.PI;
  const upperHeading = heading(to) + bend * inner;
  const elbow = add(root, rotate([a, 0], upperHeading));
  const end = add(root, rotate([d, 0], heading(to)));
  return [wrap(upperHeading - heading(upper)), wrap(heading(sub(end, elbow)) - heading(lower))];
}
