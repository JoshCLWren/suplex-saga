import type { Skeleton } from '../../../src/scenes/three/fromFile/skeleton';
import {
  about,
  times,
  turn,
  bend,
  sub,
  length,
  unit,
  dot,
  scale,
  REACH_EPSILON,
  type Vec,
} from '../../../src/data/moveFile/vec';
import { plantReach } from '../../moves/plantReach';
import type { SoleSurface } from '../../../src/scenes/three/soleSurface';

export type Foot = { ball: readonly number[]; x: number; z: number; low: number };
export type Goal = { x: number; z: number; weight: number };
export type Key = Goal | null;
type Sample = { seconds: number; left: Foot; right: Foot };
/** Infer support on a straight walk only. Override keys explicitly for known releases. */
export function plan(rows: Sample[], side: 'left' | 'right', speed: number, band: number, blend: number): Key[] {
  if (rows.length < 2 || ![speed, band, blend].every((v) => Number.isFinite(v) && v > 0))
    throw Error('Invalid plant settings');
  const support = rows.map((row, i) => {
    const a = rows[Math.max(i - 1, 0)],
      b = rows[Math.min(i + 1, rows.length - 1)];
    const foot = row[side];
    if (
      foot.ball?.length !== 3 ||
      ![row.seconds, foot.x, foot.z, foot.low, ...foot.ball].every(Number.isFinite) ||
      (i && row.seconds <= rows[i - 1].seconds)
    )
      throw Error('Invalid foot track');
    return (
      Math.abs(foot.low) <= band &&
      Math.hypot(a[side].x - b[side].x, a[side].z - b[side].z) <= speed * (b.seconds - a.seconds)
    );
  });
  const keys: Key[] = rows.map(() => null);
  for (let i = 0; i < rows.length; i++) {
    if (!support[i]) continue;
    const start = i;
    while (support[i + 1]) i++;
    // A middle sample avoids pinning to an early heel strike. Ease each non-truncated edge.
    const mid = rows[Math.floor((start + i) / 2)][side];
    for (let j = start; j <= i; j++) {
      const t = Math.min(
        1,
        start === 0 ? 1 : (rows[j].seconds - rows[start].seconds) / blend,
        i === rows.length - 1 ? 1 : (rows[i].seconds - rows[j].seconds) / blend
      );
      if (t > 0) {
        const f = rows[j][side];
        // Target the forefoot, allowing the ankle to travel as the boot rolls.
        // This uses the source offset; measure residual travel again after the pitch solve.
        const x = mid.ball[0] - f.ball[0] + f.x;
        const z = mid.ball[2] - f.ball[2] + f.z;
        keys[j] = { x, z, weight: t * t * (3 - 2 * t) };
      }
    }
  }
  return keys;
}

// Match the existing toes contact attitude in fromFile/limbs.ts. The iteration
// budget bounds mesh queries. A residual above REACH_EPSILON is a failed solve.
const TOE_LIMIT = 35;
const BISECTIONS = 12;

/** Apply after the uncorrected pose, before measurement/render. A free foot
 * can lift out of penetration but is never pulled down to the floor. */
export function correct(man: Skeleton, soles: Pick<SoleSurface, 'low'>, side: 'l' | 'r', goal: Key) {
  const a = 'thigh_' + side,
    b = 'calf_' + side,
    c = 'foot_' + side;
  const root = man.at(a),
    knee = man.at(b),
    ankle = man.at(c),
    rotation = man.turned(c);
  const upper = man.span(a, b),
    lower = man.span(b, c);
  if (
    goal !== null &&
    (!goal || ![goal.x, goal.z, goal.weight].every(Number.isFinite) || goal.weight <= 0 || goal.weight > 1)
  )
    throw Error('Invalid plant key');
  const surface = () => {
    const low = soles.low(side);
    if (low === undefined || !Number.isFinite(low)) throw Error('Missing sole ' + side);
    return low;
  };
  const low = surface();
  if (!goal && low >= 0) return;
  if (![upper, lower].every((v) => Number.isFinite(v) && v > REACH_EPSILON)) throw Error('Invalid leg lengths');
  const w = goal?.weight ?? 0;
  const target: Vec = [
    ankle[0] + w * ((goal?.x ?? ankle[0]) - ankle[0]),
    ankle[1] - Math.min(low, 0) - w * Math.max(low, 0),
    ankle[2] + w * ((goal?.z ?? ankle[2]) - ankle[2]),
  ];
  // Keep at least the source knee bend by preserving hip-to-ankle radius.
  // During heel strike, allow extension instead of snapping a raised toe down.
  const horizontal = Math.hypot(target[0] - root[0], target[2] - root[2]);
  const radius = length(sub(ankle, root));
  const minY = horizontal < radius ? root[1] - Math.sqrt(radius * radius - horizontal * horizontal) : target[1];
  const requested: Vec = [
    target[0],
    turn(rotation, [1, 0, 0])[1] > 0 && w < 1 ? target[1] : Math.max(target[1], minY),
    target[2],
  ];
  const axis = unit(sub(ankle, root)),
    thigh = sub(knee, root);
  const pole = sub(thigh, scale(axis, dot(thigh, axis)));
  if (length(pole) <= REACH_EPSILON) throw Error('Undefined knee plane');
  const check = (solved: Vec) =>
    plantReach(
      { role: 'attacker', limb: side === 'l' ? 'leftFoot' : 'rightFoot', root, upper, lower, requested, solved },
      REACH_EPSILON
    );
  const feasibility = check(requested);
  if (feasibility.status !== 'pass')
    return {
      ...check(ankle),
      status: feasibility.status === 'unknown' ? ('unknown' as const) : ('fail' as const),
      reason: 'Unreachable or unavailable ankle target',
    };
  const solved = bend(root, requested, upper, lower, pole);
  man.aim(a, b, solved.joint);
  man.aim(b, c, solved.end);
  man.setTurned(c, rotation);
  const desired = (1 - w) * Math.max(0, low);
  const gap = () => surface() - desired;
  let miss = gap();
  let pitch = 0;
  if (miss > REACH_EPSILON) {
    const lateral = turn(rotation, [0, 0, 1]);
    const apply = (angle: number) => {
      man.setTurned(c, times(about(lateral, -angle), rotation));
      return gap();
    };
    let l = 0,
      h = TOE_LIMIT;
    if (apply(h) <= 0) {
      for (let i = 0; i < BISECTIONS; i++) {
        pitch = (l + h) / 2;
        miss = apply(pitch);
        if (Math.abs(miss) <= REACH_EPSILON) break;
        if (miss > 0) l = pitch;
        else h = pitch;
      }
    } else miss = apply(0);
  }
  const reading = check(man.at(c));
  if (Math.abs(miss) > REACH_EPSILON)
    return { ...reading, pitch, miss, desired, status: 'fail' as const, reason: 'Residual sole gap after toe roll' };
  return { ...reading, pitch, miss, desired };
}
