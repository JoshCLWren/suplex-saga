/** Puts two skeletons into one moment of a move file. */
export type { Men };
import type { Man } from '../../../data/moveFile/body';
import type { Moment, Role } from '../../../data/moveFile/sample';
import { type Hang, STEP, swing, type Weight } from '../../../data/moveFile/loose';
import { about, length, mix, stance, sub, times, turn, type Vec } from '../../../data/moveFile/vec';
import { LIMBS, type Men, poseLimb } from './limbs';
import { sizeOf } from './parts';

/** The top of the turnbuckle pad, and how far the posts and ropes are from the start mark, in metres. */
const CORNER = 1.5;

const ROLES: Role[] = ['attacker', 'defender'];

const num = (a: number, b: number, t: number) => a + (b - a) * t;
/** The diver's corner is behind him; a man sent up top sits in the one behind the defender. */
const cornerX = (category: string) => (category === 'toprope' ? CORNER : -CORNER);

/** How stiffly each loose part is held. */
const FIRM = { head: 120 };

/**
 * Poses both men. `loose` gives where the weight of each loose part is now; the answer says where each would rest,
 * to step those weights on.
 */
export function poseMen(men: Men, moment: Moment, category: string, loose = new Map<string, Vec>()): Map<string, Hang> {
  const hangs = new Map<string, Hang>();
  const { from, to, share } = moment;
  const corner = cornerX(category);
  const size = (who: Role) => sizeOf(men[who]);
  const spread = (size('attacker') + size('defender')) / 2;
  const place = (p: { from: 'start' | 'corner'; forward: number; up: number; right: number }, high: number): Vec => [
    (p.from === 'corner' ? cornerX(category) : 0) + p.forward * spread,
    p.up * (p.from === 'corner' ? 1 : high),
    p.right * spread,
  ];

  // bodies first: hands and feet may hold either man
  for (const who of ROLES) {
    const man = men[who];
    const [a, b] = [from[who], to[who]];
    man.reset();
    const whole = stance(num(a.facing, b.facing, share), num(a.pitch, b.pitch, share), num(a.roll, b.roll, share));
    man.stand(whole, mix(place(a.hips, size(who)), place(b.hips, size(who)), share));
    const axis = (v: Vec) => turn(whole, v);
    const chest = (key: keyof Man['chest']) => num(a.chest[key], b.chest[key], share) / 3;
    for (const spine of ['spine_01', 'spine_02', 'spine_03']) {
      man.turnBone(spine, times(about(axis([0, 0, 1]), -chest('bend')), about(axis([1, 0, 0]), chest('side'))));
      man.turnBone(spine, about(axis([0, 1, 0]), -chest('twist')));
    }
    const chested = (v: Vec) => turn(man.turned('spine_03'), v);
    man.turnBone('Head', about(chested([0, 0, 1]), -num(a.head.nod, b.head.nod, share)));
    man.turnBone('Head', about(chested([0, 1, 0]), -num(a.head.turn, b.head.turn, share)));
    // a head nobody has turned lolls, once he is tipped far enough that he is not holding it up himself
    if (chested([0, 1, 0])[1] < 0.5 && ![a, b].some((pose) => pose.head.nod || pose.head.turn)) {
      const root = man.at('neck_01');
      const rest = man.at('Head');
      hangs.set(`${who}.head`, { root, rest, reach: length(sub(rest, root)), firm: FIRM.head });
      const heavy = loose.get(`${who}.head`);
      if (heavy) man.aim('neck_01', 'Head', heavy);
    }
  }

  // twice, so a hand on the other man's arm finds where that arm ended up
  for (let pass = 0; pass < 2; pass++) {
    for (const who of ROLES) {
      for (const limb of LIMBS) {
        const hang = poseLimb({
          men,
          who,
          limb,
          from: from[who],
          to: to[who],
          share,
          place,
          corner,
          loose,
          last: pass === 1,
        });
        if (hang) hangs.set(`${who}.${limb.name}`, hang);
      }
    }
  }
  return hangs;
}

/** Metres a braced arm or leg can trail behind the body. */
const GIVE = 0.1;
const SLACK = 0.15;
const SLACK_FOR = 0.45;

/** A move at one moment, with the weight of every loose part stepped up to it from the start. */
export function poseAt(
  men: Men,
  at: (seconds: number) => Moment,
  seconds: number,
  category: string,
  impact?: number
): void {
  poseSequence(men, at, category, impact)(seconds);
}

/** A chronological scan reuses fixed physics steps without changing the result of scrubbing.
 * One cursor per immutable move/outcome, roster and size pairing. Rewinding restarts it. */
export function poseSequence(men: Men, at: (seconds: number) => Moment, category: string, impact?: number) {
  let i = 0,
    last = -Infinity;
  const weights = new Map<string, Weight>();
  const ends = () => new Map([...weights].map(([key, weight]) => [key, weight.at]));
  return (seconds: number) => {
    if (seconds < last) {
      i = 0;
      weights.clear();
    }
    last = seconds;
    for (; i * STEP <= seconds; i++) {
      const hangs = poseMen(men, at(i * STEP), category, ends());
      // a part that is being held again stops swinging
      for (const key of weights.keys()) if (!hangs.has(key)) weights.delete(key);
      // braced until the slam; then the man who took it goes slack for a moment
      const slack = impact !== undefined && i * STEP >= impact && i * STEP < impact + SLACK_FOR;
      for (const [key, hang] of hangs) {
        const firm = slack && key.startsWith('defender.') ? hang.firm * SLACK : hang.firm;
        const give = firm === hang.firm && !key.endsWith('.head') ? GIVE : undefined;
        weights.set(key, swing(weights.get(key), { ...hang, firm, give }));
      }
    }
    poseMen(men, at(seconds), category, ends());
  };
}
