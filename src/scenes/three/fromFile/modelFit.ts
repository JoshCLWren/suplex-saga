/** Bind-time fit, kept per loaded wrestler, never per character name. Metres at actual model scale. */
import type { Part } from '../../../data/moveFile/clipping';
import type { Size } from '../../../data/moveFile/sample';
import { add, cross, dot, length, scale, sub, turn, unit, type Vec } from '../../../data/moveFile/vec';
import { capsuleFor, type PartRadii, type ProxyPart } from './capsules';
import { partAt, REFERENCE } from './parts';
import type { Skeleton } from './skeleton';

const profiles = new WeakMap<Skeleton, PartRadii>();
export function setSurfaceProfile(man: Skeleton, radii: PartRadii): void {
  profiles.set(man, radii);
}

export function surfaceProfile(man: Skeleton): PartRadii {
  return profiles.get(man) ?? {};
}

/** Preserve existing size bands. Bind height is stable when a man crouches or is lifted. */
export function measuredSize(man: Skeleton): Size {
  const height = man.height();
  return height < 1.7 ? 'small' : height > 2 ? 'huge' : 'medium';
}
function proxy(part: Part): ProxyPart {
  switch (part) {
    case 'upper_back':
      return 'chest';
    case 'lower_back':
      return 'belly';
    case 'left_shoulder':
      return 'left_upper_arm';
    case 'right_shoulder':
      return 'right_upper_arm';
    case 'left_elbow':
      return 'left_forearm';
    case 'right_elbow':
      return 'right_forearm';
    case 'left_wrist':
      return 'left_hand';
    case 'right_wrist':
      return 'right_hand';
    case 'left_knee':
      return 'left_shin';
    case 'right_knee':
      return 'right_shin';
    case 'left_ankle':
      return 'left_foot';
    case 'right_ankle':
      return 'right_foot';
    default:
      return part;
  }
}
function perpendicular(v: Vec, axis: Vec): Vec {
  return sub(v, scale(axis, dot(axis, v)));
}

/** Project an interior target to the capsule skin. Explicit outside offsets stay outside.
 * An authored chest/back is on its named side, even if reached around from the other side.
 * For an axial target approach from the reaching shoulder or thigh rather than use random side. */
export function surfaceAt(man: Skeleton, part: Part, offset: Vec, approach: Vec): Vec {
  const shape = capsuleFor('attacker', man, proxy(part), profiles.get(man));
  const side = part === 'chest' || part === 'belly' ? 1 : part === 'upper_back' || part === 'lower_back' ? -1 : 0;
  // partAt exposes the historical 12cm reference landmark to clip extraction; replace its depth
  // here only, so ungripped space targets and editor bone handles keep their original meaning.
  const correction = side * ((shape.radius * REFERENCE) / man.height() - 0.12);
  const aim = partAt(man, part, add(offset, [correction, 0, 0]));
  const segment = sub(shape.end, shape.start);
  const len = length(segment);
  const axis = len > 1e-9 ? scale(segment, 1 / len) : ([0, 0, 0] satisfies Vec);
  const along = Math.max(0, Math.min(len, dot(sub(aim, shape.start), axis)));
  const nearest = add(shape.start, scale(axis, along));
  const radial = sub(aim, nearest);
  if (length(radial) >= shape.radius) return aim;
  let direction = radial;
  if (length(direction) < 1e-8) {
    const from = sub(approach, nearest);
    // The round ends can also be approached along the axis from outside.
    direction =
      (along <= 0 && dot(from, axis) < 0) || (along >= len && dot(from, axis) > 0) ? from : perpendicular(from, axis);
    if (length(direction) < 1e-8) direction = perpendicular(turn(man.turned('pelvis'), [1, 0, 0]), axis);
    if (length(direction) < 1e-8) direction = cross(axis, Math.abs(axis[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1]);
  }
  return add(nearest, scale(unit(direction), shape.radius));
}
