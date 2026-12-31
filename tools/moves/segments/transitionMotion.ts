import type { Pose } from '../../../src/data/moveFile/move';
import type { Role } from '../../../src/data/moveFile/sample';
import { length, scale, sub, type Vec } from '../../../src/data/moveFile/vec';
import { displacement, limbs, roles, same, spot } from './transitionFrame';
import type { TransitionBlock, TransitionCandidate, TransitionGeometry } from './transitionTypes';
type Reason = Omit<TransitionBlock, 'kind' | 'exit' | 'entry' | 'disposition'>;
export const reason = (
  intermediate: Reason['intermediate'],
  code: string,
  description: string,
  role?: Role
): Reason => ({
  intermediate,
  code,
  reason: description,
  role,
});

type Velocity = { linear: Vec; angular: Vec };
function endpointVelocity(
  keys: Pose[],
  side: 'exit' | 'entry',
  who: Role,
  g: TransitionGeometry
): Velocity | undefined | 'snap' {
  if (keys.length < 2) return undefined;
  const [a, b] = side === 'exit' ? keys.slice(-2) : keys.slice(0, 2),
    dt = b.seconds - a.seconds;
  if (dt <= 0 || a[who].hips.from !== b[who].hips.from) return undefined;
  const x = a[who],
    y = b[who];
  const linear = sub(spot(y.hips, who, g), spot(x.hips, who, g)),
    angular: Vec = [y.facing - x.facing, y.pitch - x.pitch, y.roll - x.roll];
  if (b.ease === 'snap') return same(x, y) ? { linear: [0, 0, 0], angular: [0, 0, 0] } : 'snap';
  const factor =
    b.ease === 'smooth'
      ? 0
      : b.ease === 'steady'
        ? 1
        : b.ease === 'speed_up'
          ? side === 'exit'
            ? 2
            : 0
          : side === 'exit'
            ? 0
            : 2;
  return { linear: scale(linear, factor / dt), angular: scale(angular, factor / dt) };
}
export function velocityCheck(
  a: Pose[],
  b: Pose[],
  g: TransitionGeometry,
  bridge: boolean
): TransitionCandidate['velocity'] | Reason {
  let missing = false;
  for (const who of roles) {
    const v = endpointVelocity(a, 'exit', who, g),
      w = endpointVelocity(b, 'entry', who, g);
    if (v === 'snap' || w === 'snap')
      return reason(
        'settle',
        'snap-adjacency',
        'A discontinuous authored snap neighbours the seam; add an intentional settling key.',
        who
      );
    if (!v || !w) {
      if (bridge)
        return reason(
          'settle',
          'unknown-bridge-velocity',
          'A generated bridge needs a neighbouring key on each side to estimate motion. Author a settling key.',
          who
        );
      missing = true;
      continue;
    }
    // Actual ease derivatives of the role root/orientation intervals; not the full rig/loose-limb velocity.
    if (
      bridge &&
      (Math.max(length(v.linear), length(w.linear)) > 0.25 || Math.max(length(v.angular), length(w.angular)) > 35)
    )
      return reason(
        'settle',
        'moving-bridge',
        'A moving root cannot enter a stationary-ended automatic blend. Author a continuation, step or pivot that retains momentum.',
        who
      );
    if (!bridge && (displacement(v.linear, w.linear) > 0.15 || displacement(v.angular, w.angular) > 20))
      return reason(
        'settle',
        'velocity-discontinuity',
        'The endpoint root motion differs. Author deceleration or a continuing movement rather than coalescing the seam.',
        who
      );
  }
  return missing ? 'missing-neighbour' : 'bounded-root-tangents';
}
export function poseDistance(a: Pose, b: Pose, g: TransitionGeometry, duration: number): Reason | undefined {
  for (const who of roles) {
    const x = a[who],
      y = b[who],
      p = spot(x.hips, who, g),
      q = spot(y.hips, who, g);
    if (x.hips.from !== y.hips.from)
      return reason('align', 'root-origin', 'The roots use different coordinate origins.', who);
    if (Math.abs(p[1] - q[1]) > 0.07 || Math.abs(x.pitch - y.pitch) > 30 || Math.abs(x.roll - y.roll) > 30)
      return reason(
        q[1] - p[1] > 0.07 ? 'get_up' : 'author',
        'body-height-or-tilt',
        'Root height/tilt changes too much for a small blend. Author a rise, fall, turnover or other supported intermediary.',
        who
      );
    if (Math.abs(x.facing - y.facing) > 20)
      return reason(
        'turn',
        'facing',
        'Facing differs by more than 20 signed degrees. Insert a deliberate pivot/turn (never shorten a full authored rotation).',
        who
      );
    if (displacement(p, q) > Math.min(0.12, (0.9 * duration) / 1.5))
      return reason(
        'step',
        'root-travel',
        'The role would travel too far for a small transition. Insert an actual step.',
        who
      );
    const angles = [
      x.pitch - y.pitch,
      x.roll - y.roll,
      x.facing - y.facing,
      x.chest.bend - y.chest.bend,
      x.chest.side - y.chest.side,
      x.chest.twist - y.chest.twist,
      x.head.nod - y.head.nod,
      x.head.turn - y.head.turn,
    ];
    if (angles.some((v) => Math.abs(v) > Math.min(20, (140 * duration) / 1.5)))
      return reason(
        'author',
        'articulation',
        'The authored articulation delta exceeds a bounded bridge; insert a deliberate pose.',
        who
      );
    for (const limb of limbs) {
      const p = x[limb].target,
        q = y[limb].target;
      if (
        p.kind === 'space' &&
        q.kind === 'space' &&
        displacement(spot(p, who, g), spot(q, who, g)) > Math.min(0.18, (1.4 * duration) / 1.5)
      )
        return {
          ...reason(
            limb.endsWith('Foot') ? 'step' : 'author',
            'limb-travel',
            'A free limb would travel too far; insert a deliberate step/reach.',
            who
          ),
          limb,
        };
    }
  }
}
