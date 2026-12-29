/** Numerically defined soft-tissue envelopes, not meshes. Radii are in metres, not diameters. */
import type { Capsule } from '../../../data/moveFile/clipping';
import type { Role } from '../../../data/moveFile/sample';
import { add, scale, turn } from '../../../data/moveFile/vec';

import { REFERENCE } from './parts';
import type { Skeleton } from './skeleton';

/** Conservative 1.80 m defaults; the real model may supply any or all of these independently. */
export const REFERENCE_RADII = {
  head: 0.1,
  neck: 0.064,
  chest: 0.145,
  belly: 0.12,
  hips: 0.095,
  left_upper_arm: 0.058,
  right_upper_arm: 0.058,
  left_forearm: 0.045,
  right_forearm: 0.045,
  left_hand: 0.04,
  right_hand: 0.04,
  left_thigh: 0.085,
  right_thigh: 0.085,
  left_shin: 0.052,
  right_shin: 0.052,
  left_foot: 0.047,
  right_foot: 0.047,
};
export type ProxyPart = keyof typeof REFERENCE_RADII;
export type PartRadii = Readonly<Partial<Record<ProxyPart, number>>>;
export type WrestlerRadii = Readonly<Partial<Record<Role, PartRadii>>>;

const axes: Record<Exclude<ProxyPart, 'head'>, readonly [string, string]> = {
  neck: ['neck_01', 'Head'],
  chest: ['spine_02', 'spine_03'],
  belly: ['pelvis', 'spine_02'],
  hips: ['thigh_l', 'thigh_r'],
  left_upper_arm: ['upperarm_l', 'lowerarm_l'],
  right_upper_arm: ['upperarm_r', 'lowerarm_r'],
  left_forearm: ['lowerarm_l', 'hand_l'],
  right_forearm: ['lowerarm_r', 'hand_r'],
  left_hand: ['hand_l', 'middle_01_l'],
  right_hand: ['hand_r', 'middle_01_r'],
  left_thigh: ['thigh_l', 'calf_l'],
  right_thigh: ['thigh_r', 'calf_r'],
  left_shin: ['calf_l', 'foot_l'],
  right_shin: ['calf_r', 'foot_r'],
  left_foot: ['foot_l', 'ball_l'],
  right_foot: ['foot_r', 'ball_r'],
};
type Posed = Pick<Skeleton, 'at' | 'height' | 'turned'>;

/** Single-part lookup for IK; same axes and thickness as the warnings. */
export function capsuleFor(who: Role, man: Posed, part: ProxyPart, measurements: PartRadii = {}): Capsule {
  const k = man.height() / REFERENCE;
  const radius = measurements[part] ?? REFERENCE_RADII[part] * k;
  if (!Number.isFinite(radius) || radius <= 0)
    throw new RangeError(`Invalid ${who} ${part} radius; use positive metres.`);
  if (part === 'head') {
    const start = man.at('Head');
    return { who, part, start, end: add(start, turn(man.turned('Head'), scale([0, 0.04, 0], k))), radius };
  }
  const [a, b] = axes[part];
  return { who, part, start: man.at(a), end: man.at(b), radius };
}
function isPart(s: string): s is ProxyPart {
  return Object.hasOwn(REFERENCE_RADII, s);
}
export function bodyCapsules(who: Role, man: Posed, measurements: PartRadii = {}): Capsule[] {
  return Object.keys(REFERENCE_RADII)
    .filter(isPart)
    .map((part) => capsuleFor(who, man, part, measurements));
}
