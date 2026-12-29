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

export function bodyCapsules(
  who: Role,
  man: Pick<Skeleton, 'at' | 'height' | 'turned'>,
  measurements: PartRadii = {}
): Capsule[] {
  const k = man.height() / REFERENCE;
  const radius = (part: ProxyPart) => {
    const r = measurements[part] ?? REFERENCE_RADII[part] * k;
    if (!Number.isFinite(r) || r <= 0) throw new RangeError(`Invalid ${who} ${part} radius; use positive metres.`);
    return r;
  };
  const segment = (part: ProxyPart, a: string, b: string): Capsule => ({
    who,
    part,
    start: man.at(a),
    end: man.at(b),
    radius: radius(part),
  });
  const head = man.at('Head');
  const result: Capsule[] = [
    {
      who,
      part: 'head',
      start: head,
      end: add(head, turn(man.turned('Head'), scale([0, 0.04, 0], k))),
      radius: radius('head'),
    },
    segment('neck', 'neck_01', 'Head'),
    segment('chest', 'spine_02', 'spine_03'),
    segment('belly', 'pelvis', 'spine_02'),
    segment('hips', 'thigh_l', 'thigh_r'),
  ];
  for (const side of ['left', 'right'] as const) {
    const suffix = side === 'left' ? 'l' : 'r';
    const limb = (part: ProxyPart, a: string, b: string) => segment(part, `${a}_${suffix}`, `${b}_${suffix}`);
    result.push(
      limb(`${side}_upper_arm`, 'upperarm', 'lowerarm'),
      limb(`${side}_forearm`, 'lowerarm', 'hand'),
      limb(`${side}_hand`, 'hand', 'middle_01'),
      limb(`${side}_thigh`, 'thigh', 'calf'),
      limb(`${side}_shin`, 'calf', 'foot'),
      limb(`${side}_foot`, 'foot', 'ball')
    );
  }
  return result;
}
