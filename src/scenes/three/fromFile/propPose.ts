/** The one held-object sampler used by both game and editor. */
import type { Result } from '../../../data/moveFile/move';
import { about, arc, length, mix, turn, unit, type Vec } from '../../../data/moveFile/vec';
import { partAt } from './parts';
import type { Men } from './pose';
type Prop = Result['props'][number];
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
