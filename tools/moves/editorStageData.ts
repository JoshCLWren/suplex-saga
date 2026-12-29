import type { Move, Result } from '../../src/data/moveFile/move';
import { about, arc, length, mix, turn, unit, type Vec } from '../../src/data/moveFile/vec';
import { ringAt } from '../../src/scenes/three/fromFile/limbs';
import { partAt } from '../../src/scenes/three/fromFile/parts';
import { cornerX, type Men } from '../../src/scenes/three/fromFile/pose';

type Prop = Result['props'][number];
type Times = Pick<Result, 'poses'>;
export function neighbours(result: Times, seconds: number) {
  let before: number | undefined, after: number | undefined;
  for (const pose of result.poses) {
    if (pose.seconds < seconds) before = pose.seconds;
    if (pose.seconds > seconds) {
      after = pose.seconds;
      break;
    }
  }
  return { before, after };
}
const local = (p: Prop['angles'][number]): Vec => unit([p.points.forward, p.points.up, p.points.right]);
/** Shortest arc between unit directions, including a deterministic side for a half-turn. */
function swing(a: Vec, b: Vec, t: number): Vec {
  const [x, y, z, w] = arc(a, b);
  const axis: Vec = [x, y, z];
  if (length(axis) < 1e-8) return a;
  return turn(about(axis, ((2 * Math.acos(Math.min(1, Math.max(-1, w))) * 180) / Math.PI) * t), a);
}
export function propAt(men: Men, result: Result, prop: Prop, time: number) {
  const moments = new Map(result.poses.map((p) => [p.id, p.seconds]));
  const from = moments.get(prop.fromPose),
    until = moments.get(prop.toPose);
  if (from === undefined || until === undefined || time < from || time > until) return;
  const man = men[prop.who];
  const hand = (s: 'left_hand' | 'right_hand') => partAt(man, s, [0, 0, 0]);
  const grip =
    prop.hand === 'both'
      ? mix(hand('left_hand'), hand('right_hand'), 0.5)
      : hand(prop.hand === 'left' ? 'left_hand' : 'right_hand');
  const angles = prop.angles
    .flatMap((key) => {
      const t = moments.get(key.id);
      return t === undefined ? [] : [{ t, dir: local(key) }];
    })
    .sort((a, b) => a.t - b.t);
  const next = angles.find((k) => k.t >= time) ?? angles.at(-1);
  const prev = angles.filter((k) => k.t <= time).at(-1) ?? angles[0];
  const direction: Vec =
    prev && next ? swing(prev.dir, next.dir, next.t === prev.t ? 0 : (time - prev.t) / (next.t - prev.t)) : [0, 1, 0];
  return { grip, points: turn(man.turned('spine_03'), direction) };
}
export function ringLayout() {
  // Match the runtime hand/foot targets: each rope passes through its own anchor point.
  const near = ringAt('near_top_rope', 0)[0],
    far = ringAt('far_top_rope', 0)[0];
  const left = ringAt('left_top_rope', 0)[2],
    right = ringAt('right_top_rope', 0)[2];
  const rows = ['near_top_rope', 'near_middle_rope'].map((key) => ringAt(key, 0)[1]);
  return { near, far, left, right, rows, postHeight: ringAt('corner_post', 0)[1] };
}
export function previousResult(before: Move | undefined, current: Move, result: Result) {
  return before?.id === current.id ? before.results.find((r) => r.id === result.id && r.poses.length) : undefined;
}

/** The file poser uses a nearer, centred active corner, separate from the perimeter rope diagram. */
export function activeCorner(category: Move['category']) {
  const x = cornerX(category);
  return { post: ringAt('corner_post', x), pad: ringAt('top_turnbuckle', x) };
}
