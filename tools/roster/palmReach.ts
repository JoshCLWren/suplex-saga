import { blendTurn } from '../../src/scenes/three/fromFile/wrist';
import type { Skeleton } from '../../src/scenes/three/fromFile/skeleton';
import {
  add,
  arc,
  bend,
  cross,
  dot,
  length,
  scale,
  sub,
  turn,
  unit,
  type Quat,
  type Vec,
} from '../../src/data/moveFile/vec';
import { planArmRoll } from './palmTransport';
const unknown = (reason: string) => ({ status: 'unknown', reason }) as const;
/** After wrist articulation, lower the wrist by the measured skin gap in metres.
 * Preserve world hand orientation, retract horizontally only as needed for elbow clearance.
 * Plan only. Use the same support plane for every sample. */
export function planPalmContact(rig: Skeleton, side: 'r' | 'l', gap: number, maxShift: number) {
  if (!Number.isFinite(gap) || gap < 0) return unknown('Invalid or penetrating contact');
  // Reserve ten micrometres for skinning roundoff.
  const drop = Math.max(0, gap - 1e-5);
  const [a, b, c] = ['upperarm', 'lowerarm', 'hand'].map((n) => n + '_' + side);
  if (![a, b, c].every((n) => rig.has(n))) return unknown('Missing arm');
  if (![drop, maxShift].every(Number.isFinite) || drop < 0 || drop > maxShift) return unknown('Invalid drop');
  const root = rig.at(a),
    pivot = rig.at(b),
    end = rig.at(c);
  const upper = sub(pivot, root),
    lower = sub(end, pivot),
    axis = sub(end, root);
  const u = length(upper),
    l = length(lower);
  if (
    ![u, l, length(axis)].every((x) => Number.isFinite(x) && x > 1e-5) ||
    length(cross(unit(upper), unit(lower))) < 1e-4
  )
    return unknown('Unresolved arm');
  const dy = axis[1] - drop;
  const maxReach = Math.sqrt(u * u + l * l + 2 * u * l * Math.cos((6 * Math.PI) / 180));
  if (Math.abs(dy) > maxReach) return unknown('Insufficient reach');
  const horizontal: Vec = [axis[0], 0, axis[2]];
  const limit = Math.sqrt(maxReach * maxReach - dy * dy);
  const delta = add(length(horizontal) > limit ? scale(unit(horizontal), limit) : horizontal, [0, dy, 0]);
  const shift = length(sub(delta, axis));
  if (shift > maxShift || dot(axis, delta) <= 0) return unknown('Excessive correction');
  const pole = turn(arc(axis, delta), upper);
  const target = add(root, delta);
  const solution = bend(root, target, u, l, pole);
  if (length(sub(solution.end, target)) > 1e-7) return unknown('Clamped target');
  return {
    status: 'ok',
    side,
    shift,
    maxShift,
    upper: arc(upper, sub(solution.joint, root)),
    lower: arc(lower, sub(target, solution.joint)),
  } as const;
}
type Contact = Extract<ReturnType<typeof planPalmContact>, { status: 'ok' }>;
/** Apply to a fresh articulated pose. Weight 1 is the contact frame.
 * Measure signed hand skin height in metres against the fixed support plane.
 * Reject penetration at every sample and require contact within 0.1 mm at the end. */
export function applyPalmContact(rig: Skeleton, contact: Contact, weight: number, gap: () => number | undefined) {
  if (!Number.isFinite(weight) || weight < 0 || weight > 1) return unknown('Invalid weight');
  const [a, b, c] = ['upperarm', 'lowerarm', 'hand'].map((n) => n + '_' + contact.side);
  if (![a, b, c].every((n) => rig.has(n))) return unknown('Missing arm');
  const original = [a, b, c].map((n) => rig.turned(n));
  const reject = (reason: string) => {
    [a, b, c].forEach((n, i) => rig.setTurned(n, original[i]));
    return unknown(reason);
  };
  const rotate = (q: Quat, v: Vec) => turn(blendTurn([0, 0, 0, 1], q, weight), v);
  const wrist = rig.at(c);
  const upper = rotate(contact.upper, sub(rig.at(b), rig.at(a)));
  const lower = rotate(contact.lower, sub(wrist, rig.at(b)));
  if (dot(unit(upper), unit(lower)) > Math.cos((6 * Math.PI) / 180) + 1e-6) return unknown('Elbow too straight');
  rig.aim(a, b, add(rig.at(a), upper));
  rig.aim(b, c, add(rig.at(b), lower));
  rig.setTurned(c, original[2]);
  const plan = planArmRoll(rig, contact.side);
  if (plan.status === 'unknown') return reject(plan.reason);
  rig.setTurned(a, plan.upper);
  rig.setTurned(b, plan.lower);
  rig.setTurned(c, plan.hand);
  const shift = length(sub(rig.at(c), wrist));
  if (!Number.isFinite(shift) || shift > contact.maxShift + 1e-6) return reject('Excessive correction');
  const y = gap();
  if (y === undefined || !Number.isFinite(y) || y < 0 || (weight === 1 && y > 1e-4))
    return reject('Invalid skin contact');
  return { ...plan, gap: y, shift };
}
