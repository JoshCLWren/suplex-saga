/** Small vector and turn maths for posing. Axes: x forward, y up, z the attacker's right. */
export type Vec = readonly [x: number, y: number, z: number];
export type Quat = readonly [x: number, y: number, z: number, w: number];

export const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const length = (a: Vec): number => Math.hypot(a[0], a[1], a[2]);
export const unit = (a: Vec): Vec => {
  const l = length(a);
  return l < 1e-9 ? [0, 1, 0] : scale(a, 1 / l);
};
export const mix = (a: Vec, b: Vec, t: number): Vec => add(a, scale(sub(b, a), t));

export const about = (axis: Vec, degrees: number): Quat => {
  const half = (degrees * Math.PI) / 360;
  const [x, y, z] = scale(unit(axis), Math.sin(half));
  return [x, y, z, Math.cos(half)];
};
/** `b` first, then `a`. */
export const times = (a: Quat, b: Quat): Quat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
export const turn = (q: Quat, v: Vec): Vec => {
  const [x, y, z, w] = q;
  const [rx, ry, rz] = times(times(q, [v[0], v[1], v[2], 0]), [-x, -y, -z, w]);
  return [rx, ry, rz];
};

/** A man's whole-body turn: facing about the vertical, then pitch about his right, then roll about his front. */
export const stance = (facing: number, pitch: number, roll: number): Quat =>
  times(times(about([0, 1, 0], -facing), about([0, 0, 1], -pitch)), about([1, 0, 0], roll));

export const REACH_EPSILON = 1e-4;

/**
 * Where the middle joint of a two-bone limb goes so its end reaches `target`: an elbow or a knee. `pole` is the way
 * the joint should point. A target out of reach leaves the limb straight towards it.
 */
export function bend(root: Vec, target: Vec, upper: number, lower: number, pole: Vec): { joint: Vec; end: Vec } {
  const to = sub(target, root);
  const way = unit(to);
  const reach = Math.min(upper + lower - REACH_EPSILON, Math.max(Math.abs(upper - lower) + REACH_EPSILON, length(to)));
  const cos = Math.min(1, Math.max(-1, (upper * upper + reach * reach - lower * lower) / (2 * upper * reach)));
  let side = sub(pole, scale(way, dot(pole, way)));
  if (length(side) < 1e-6) side = sub([0, 0, 1], scale(way, way[2]));
  const joint = add(root, add(scale(way, upper * cos), scale(unit(side), upper * Math.sqrt(1 - cos * cos))));
  return { joint, end: add(root, scale(way, reach)) };
}

export const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const inverse = ([x, y, z, w]: Quat): Quat => [-x, -y, -z, w];

/** The shortest turn taking one direction to another. Opposite directions turn half way round a fixed side. */
export function arc(from: Vec, to: Vec): Quat {
  const [a, b] = [unit(from), unit(to)];
  const w = 1 + dot(a, b);
  if (w < 1e-9) return about(cross(a, Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]), 180);
  const [x, y, z] = cross(a, b);
  const l = Math.hypot(x, y, z, w);
  return [x / l, y / l, z / l, w / l];
}

/** The turn whose forward, up and right are these directions. */
export function frame(up: Vec, right: Vec): Quat {
  const u = unit(up);
  const r = unit(sub(right, scale(u, dot(right, u))));
  const f = cross(u, r);
  // columns of the rotation: where forward, up and right end up
  const [m00, m10, m20] = f;
  const [m01, m11, m21] = u;
  const [m02, m12, m22] = r;
  // solve from the largest part, so a half turn keeps its signs
  const trace = m00 + m11 + m22;
  if (trace > 0) {
    const s = 2 * Math.sqrt(1 + trace);
    return [(m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s, s / 4];
  }
  if (m00 > m11 && m00 > m22) {
    const s = 2 * Math.sqrt(1 + m00 - m11 - m22);
    return [s / 4, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s];
  }
  if (m11 > m22) {
    const s = 2 * Math.sqrt(1 + m11 - m00 - m22);
    return [(m01 + m10) / s, s / 4, (m12 + m21) / s, (m02 - m20) / s];
  }
  const s = 2 * Math.sqrt(1 + m22 - m00 - m11);
  return [(m02 + m20) / s, (m12 + m21) / s, s / 4, (m10 - m01) / s];
}
