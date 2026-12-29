/** Puts two skeletons into one moment of a move file. */
import type { Man, Target } from '../../../data/moveFile/body';
import type { Moment, Role } from '../../../data/moveFile/sample';
import { about, add, bend, mix, type Quat, scale, stance, times, turn, type Vec } from '../../../data/moveFile/vec';
import { partAt } from './parts';
import type { Skeleton } from './skeleton';

/** The height the files are written for, in metres. */
export const REFERENCE = 1.8;
/** The top of the turnbuckle pad, and how far the posts and ropes are from the start mark, in metres. */
const CORNER = 1.5;
const ROPES = 2.4;

export type Men = Record<Role, Skeleton>;
const ROLES: Role[] = ['attacker', 'defender'];
const LIMBS = [
  { name: 'leftHand', bones: ['upperarm_l', 'lowerarm_l', 'hand_l'], side: -1, arm: true },
  { name: 'rightHand', bones: ['upperarm_r', 'lowerarm_r', 'hand_r'], side: 1, arm: true },
  { name: 'leftFoot', bones: ['thigh_l', 'calf_l', 'foot_l'], side: -1, arm: false },
  { name: 'rightFoot', bones: ['thigh_r', 'calf_r', 'foot_r'], side: 1, arm: false },
] as const;

const num = (a: number, b: number, t: number) => a + (b - a) * t;
/** The diver's corner is behind him; a man sent up top sits in the one behind the defender. */
const cornerX = (category: string) => (category === 'toprope' ? CORNER : -CORNER);

export function poseMen(men: Men, moment: Moment, category: string): void {
  const { from, to, share } = moment;
  const size = (who: Role) => men[who].height() / REFERENCE;
  const spread = (size('attacker') + size('defender')) / 2;
  const place = (p: { from: 'start' | 'corner'; forward: number; up: number; right: number }, high: number): Vec => [
    (p.from === 'corner' ? cornerX(category) : 0) + p.forward * spread,
    p.up * (p.from === 'corner' ? 1 : high),
    p.right * spread,
  ];
  const turns: Record<Role, Quat> = { attacker: [0, 0, 0, 1], defender: [0, 0, 0, 1] };

  // bodies first: hands and feet may hold either man
  for (const who of ROLES) {
    const man = men[who];
    const [a, b] = [from[who], to[who]];
    man.reset();
    const whole = stance(num(a.facing, b.facing, share), num(a.pitch, b.pitch, share), num(a.roll, b.roll, share));
    turns[who] = whole;
    man.stand(whole, mix(place(a.hips, size(who)), place(b.hips, size(who)), share));
    const axis = (v: Vec) => turn(whole, v);
    const chest = (key: keyof Man['chest']) => num(a.chest[key], b.chest[key], share) / 3;
    for (const spine of ['spine_01', 'spine_02', 'spine_03']) {
      man.turnBone(spine, times(about(axis([0, 0, 1]), -chest('bend')), about(axis([1, 0, 0]), chest('side'))));
      man.turnBone(spine, about(axis([0, 1, 0]), -chest('twist')));
    }
    man.turnBone('Head', about(axis([0, 0, 1]), -num(a.head.nod, b.head.nod, share)));
    man.turnBone('Head', about(axis([0, 1, 0]), -num(a.head.turn, b.head.turn, share)));
  }

  // twice, so a hand on the other man's arm finds where that arm ended up
  for (let pass = 0; pass < 2; pass++) {
    for (const who of ROLES) {
      const man = men[who];
      const own = (v: Vec) => turn(turns[who], v);
      for (const limb of LIMBS) {
        const [upper, lower, end] = limb.bones;
        const root = man.at(upper);
        const lengths = [man.span(upper, lower), man.span(lower, end)];
        /** Where the wrist or ankle should be for one key pose. */
        const goal = (pose: Man): Vec => {
          const target: Target = pose[limb.name].target;
          const sole = limb.arm ? 0 : man.stood(end)[1];
          if (target.kind === 'relaxed') {
            const down: Vec = limb.arm ? [0.06, -1, limb.side * 0.16] : [0, -1, limb.side * 0.04];
            return add(root, scale(own(down), (lengths[0] + lengths[1]) * 0.96));
          }
          if (target.kind === 'space') return add(place(target, size(who)), [0, sole, 0]);
          if (target.kind === 'body') {
            const { forward, up, right } = target.offset;
            return partAt(men[target.who], target.part, [forward, up, right]);
          }
          const { forward, up, right } = target.offset;
          return add(ringAt(target.part, cornerX(category)), [forward, up, right]);
        };
        const want = mix(goal(from[who]), goal(to[who]), share);
        const hint = (share < 0.5 ? from : to)[who][limb.name];
        const given = 'elbow' in hint ? hint.elbow : hint.knee;
        const natural: Vec = limb.arm ? [-0.6, -0.5, limb.side * 0.6] : [1, 0, limb.side * 0.15];
        const pole = own(given ? [given.forward, given.up, given.right] : natural);
        const { joint, end: reached } = bend(root, want, lengths[0], lengths[1], pole);
        man.aim(upper, lower, joint);
        man.aim(lower, end, reached);
        // a foot on something stays level and points the way he faces
        if (!limb.arm && from[who][limb.name].target.kind === 'space') {
          man.setTurned(end, about([0, 1, 0], -num(from[who].facing, to[who].facing, share)));
        }
      }
    }
  }
}

function ringAt(part: string, corner: number): Vec {
  if (part === 'corner_post') return [corner, 1.4, 0];
  if (part === 'top_turnbuckle') return [corner, 1.3, 0];
  if (part === 'apron') return [ROPES + 0.2, 0, 0];
  const high = part.includes('top') ? 1.2 : 0.75;
  if (part.startsWith('near')) return [-ROPES, high, 0];
  if (part.startsWith('far')) return [ROPES, high, 0];
  return [0, high, part.startsWith('left') ? -ROPES : ROPES];
}
