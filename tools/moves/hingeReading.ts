import { cross, dot, length, REACH_EPSILON, scale, sub, turn, unit, type Vec } from '../../src/data/moveFile/vec';
import type { Skeleton } from '../../src/scenes/three/fromFile/skeleton';

export const joints = ['left_knee', 'right_knee', 'left_elbow', 'right_elbow'] as const;
type Joint = (typeof joints)[number];
type Rig = Pick<Skeleton, 'has' | 'stood' | 'at' | 'turned'>;
const project = (v: Vec, normal: Vec) => sub(v, scale(normal, dot(v, normal)));
const usable = (v: Vec) => v.every(Number.isFinite) && length(v) > REACH_EPSILON;
const degrees = (y: number, x: number) => (Math.atan2(y, x) * 180) / Math.PI;

function measure(upper: Vec, lower: Vec, forward: Vec) {
  const axis = unit(upper);
  const bend = unit(project(forward, axis));
  const along = dot(lower, bend);
  const lateral = dot(lower, cross(axis, bend));
  const axial = dot(lower, axis);
  return {
    along,
    lateral,
    flexionDegrees: degrees(Math.hypot(along, lateral), axial),
    signedDegrees: degrees(along, axial),
  };
}

/** Distal segment relative to the upper bone. Positive means heel back or wrist forward.
 * Straight is geometric zero, not necessarily the rig's bind pose. */
export function readHinge(man: Rig, joint: Joint) {
  const suffix = joint.startsWith('left') ? 'l' : 'r';
  const knee = joint.endsWith('knee');
  const [a, b, c, toe] = (knee ? ['thigh', 'calf', 'foot', 'ball'] : ['upperarm', 'lowerarm', 'hand']).map(
    (name) => name + '_' + suffix
  );
  const unknown = (reason: string) => ({ joint, status: 'unknown', reason }) as const;
  for (const bone of [a, b, c, ...(knee ? [toe] : [])]) if (!man.has(bone)) return unknown('Missing ' + bone);
  const restUpper = sub(man.stood(b), man.stood(a)),
    restLower = sub(man.stood(c), man.stood(b));
  const root = man.at(a),
    pivot = man.at(b),
    end = man.at(c);
  const upper = sub(pivot, root),
    lower = sub(end, pivot);
  if (![restUpper, restLower, upper, lower].every(usable)) return unknown('Invalid or collapsed segment');
  // A knee's bind bow can point backwards. Use the opposite of horizontal toe-forward.
  const reference = knee ? sub(man.stood(c), man.stood(toe)) : restLower;
  const direction: Vec = knee ? [reference[0], 0, reference[2]] : reference;
  const forward = project(direction, unit(restUpper));
  if (!usable(forward)) return unknown('No bind bend plane');
  const rotation = man.turned(a);
  if (!rotation.every(Number.isFinite) || !Math.hypot(...rotation)) return unknown('Invalid upper bone frame');
  const posed = turn(rotation, unit(forward));
  if (!usable(project(posed, unit(upper)))) return unknown('Collapsed posed bend plane');
  const bind = measure(restUpper, restLower, forward);
  const current = measure(upper, lower, posed);
  const { along, lateral } = current;
  const witness = { joint, root, pivot, end, reference: knee ? 'toe' : 'bind-elbow', bind, current };
  // Dominance is a geometric classification, not a clinical range of motion.
  if (Math.hypot(along, lateral) <= REACH_EPSILON)
    return { ...witness, status: 'unknown', reason: 'No resolved bend direction' } as const;
  if (Math.abs(lateral) >= Math.abs(along))
    return { ...witness, status: 'unknown', reason: 'Predominantly sideways' } as const;
  if (along < 0) {
    if (current.signedDegrees >= bind.signedDegrees - degrees(REACH_EPSILON, length(restLower)))
      return { ...witness, status: 'unknown', reason: 'Within reverse bind bow' } as const;
    return { ...witness, status: 'fail', reason: 'Reversed bend' } as const;
  }
  return { ...witness, status: 'pass', reason: 'Forward bend' } as const;
}
