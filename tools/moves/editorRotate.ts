import { pairGeometry, sizeForScale, type PairSizes } from './editorPairGeometry';
import { about, add, sub, stance, times, turn as rotateVec, type Vec, type Quat } from '../../src/data/moveFile/vec';
import { worldPoint } from '../../src/scenes/three/fromFile/pose';
import type { Man } from '../../src/data/moveFile/body';
import type { Move } from '../../src/data/moveFile/move';

/** The world axis the camera looks along most directly, and which way along it the viewer stands. */
export interface ViewAxis {
  axis: 'forward' | 'up' | 'right';
  toward: 1 | -1;
}

export function viewAxis(toViewer: readonly [number, number, number]): ViewAxis {
  const [x, y, z] = toViewer.map(Math.abs);
  const i = x >= y && x >= z ? 0 : y >= z ? 1 : 2;
  return { axis: (['forward', 'up', 'right'] as const)[i], toward: toViewer[i] < 0 ? -1 : 1 };
}

type Spot = Man['hips'];
type Geometry = { corner: number; spread: number; height: number };
const AXES: Record<ViewAxis['axis'], Vec> = { forward: [1, 0, 0], up: [0, 1, 0], right: [0, 0, 1] };
const deg = (r: number) => (r * 180) / Math.PI;
const rad = (d: number) => (d * Math.PI) / 180;

function around(value: number, reference: number) {
  let n = value + 360 * Math.round((reference - value) / 360);
  if (n > 1080) n -= 360;
  if (n < -1080) n += 360;
  return Math.abs(n - reference) < 1e-10 ? reference : Math.abs(n - Math.round(n)) < 1e-10 ? Math.round(n) : n;
}

/** Inverts the file's intrinsic Y(-facing), Z(-pitch), X(roll) order.
 * Choose the equivalent Euler branch nearest the old angles (important for neighbouring poses). */
function euler(q: Quat, m: Man) {
  const x = rotateVec(q, [1, 0, 0]),
    y = rotateVec(q, [0, 1, 0]),
    z = rotateVec(q, [0, 0, 1]);
  const b = Math.atan2(x[1], Math.hypot(x[0], x[2]));
  const make = (a: number, b: number, c: number) => ({
    facing: around(-deg(a), m.facing),
    pitch: around(-deg(b), m.pitch),
    roll: around(deg(c), m.roll),
  });
  if (Math.hypot(x[0], x[2]) < 1e-8) {
    const c = rad(m.roll);
    return make(Math.atan2(z[0], z[2]) - Math.sign(b) * c, b, c);
  }
  const a = Math.atan2(-x[2], x[0]),
    c = Math.atan2(-z[1], y[1]);
  const first = make(a, b, c),
    other = make(a + Math.PI, Math.PI - b, c + Math.PI);
  const cost = (v: typeof first) => (v.facing - m.facing) ** 2 + (v.pitch - m.pitch) ** 2 + (v.roll - m.roll) ** 2;
  return cost(first) <= cost(other) ? first : other;
}

function orbit(spot: Spot, hips: Spot, rotation: Quat, g: Geometry): Spot {
  const center = worldPoint(hips, g.corner, g.spread, g.height);
  const before = worldPoint(spot, g.corner, g.spread, g.height);
  const [x, y, z] = add(center, rotateVec(rotation, sub(before, center)));
  return {
    from: spot.from,
    forward: (x - (spot.from === 'corner' ? g.corner : 0)) / g.spread,
    up: Math.max(0, y) / (spot.from === 'corner' ? 1 : g.height),
    right: z / g.spread,
  };
}

/** A whole-man world rotation: compose the stance, then rotate space targets in the actual ring. */
export function rotateMan(
  man: Man,
  axis: ViewAxis['axis'],
  turn: number,
  g: Geometry = { corner: -1.5, spread: 1, height: 1 }
): Man {
  const rotation = about(AXES[axis], turn);
  const next = { ...structuredClone(man), ...euler(times(rotation, stance(man.facing, man.pitch, man.roll)), man) };
  for (const limb of ['leftHand', 'rightHand', 'leftFoot', 'rightFoot'] as const) {
    const target = next[limb].target;
    if (target.kind === 'space') next[limb].target = { kind: 'space', ...orbit(target, next.hips, rotation, g) };
  }
  return next;
}

export interface Rotation {
  outcome: string;
  key: string;
  who: 'attacker' | 'defender';
  axis: ViewAxis['axis'];
  turn: number;
  later: boolean;
  scales?: readonly [number, number];
  sizes?: PairSizes;
}

export function rotateSteps(doc: Move, r: Rotation): Move {
  const next = structuredClone(doc);
  const poses = next.results.find((v) => v.id === r.outcome)?.poses ?? [];
  const from = poses.findIndex((p) => p.id === r.key);
  if (from < 0 || !r.turn) return doc;
  const scales = r.scales ?? [1, 1];
  const current: PairSizes = r.sizes ?? [sizeForScale(scales[0]), sizeForScale(scales[1])];
  const geometry = (wanted: PairSizes) => pairGeometry(doc.category, r.who, scales, current, wanted);
  const chosen = poses.slice(from, r.later ? poses.length : from + 1);
  for (const pose of chosen) pose[r.who] = rotateMan(pose[r.who], r.axis, r.turn, geometry(current));
  for (const o of next.sizeOverrides)
    if (o.result === r.outcome && o.who === r.who && chosen.some((p) => p.id === o.pose))
      o.man = rotateMan(o.man, r.axis, r.turn, geometry([o.attackerSize, o.defenderSize]));
  next.status = 'draft';
  return next;
}
