/** Puts two skeletons into one moment of a move file. */
export type { Men };
import { GYM } from '../../../data/arenaFile/gym';
import type { Man } from '../../../data/moveFile/body';
import type { Moment, Role } from '../../../data/moveFile/sample';
import { constrainHang, type Hang, STEP, swing, type Weight } from '../../../data/moveFile/loose';
import { about, add, scale, length, mix, stance, sub, times, turn, type Vec } from '../../../data/moveFile/vec';
import { type ObservePlant, LIMBS, type Men, poseLimb } from './limbs';
import { sizeOf } from './parts';

/** The top of the turnbuckle pad, and how far the posts and ropes are from the start mark, in metres. */
const CORNER = GYM.authoring.cornerOffset;

const ROLES: Role[] = ['attacker', 'defender'];

const num = (a: number, b: number, t: number) => a + (b - a) * t;
/** The diver's corner is behind him; a man sent up top sits in the one behind the defender. */
export const cornerX = (category: string) => (category === 'toprope' ? CORNER : -CORNER);

/** How stiffly each loose part is held. */
const FIRM = { head: 120 };

/** The same conversion serves sampling, posing and editor insertion. Corner height is absolute. */
export function worldPoint(p: Man['hips'], corner: number, spread: number, height: number): Vec {
  return [
    (p.from === 'corner' ? corner : 0) + p.forward * spread,
    p.up * (p.from === 'corner' ? 1 : height),
    p.right * spread,
  ];
}

export interface PoseContext {
  /** Seconds on this outcome's timeline. Omit a conscious wrestler; zero means already unconscious. */
  outColdAt?: Partial<Record<Role, number>>;
}
const KO_FOLD_TIME = 0.2;
function coldAmount(context: PoseContext, who: Role, seconds: number): number {
  const at = context.outColdAt?.[who];
  if (at === undefined || seconds < at) return 0;
  if (at === 0) return 1;
  return Math.min(1, (seconds - at) / KO_FOLD_TIME);
}

/**
 * Poses both men. `loose` gives where the weight of each loose part is now; the answer says where each would rest,
 * to step those weights on.
 */
export function poseMen(
  men: Men,
  moment: Moment,
  category: string,
  loose = new Map<string, Vec>(),
  cold: (who: Role) => number = () => 0,
  renderBraced = false,
  observePlant?: ObservePlant
): Map<string, Hang> {
  const hangs = new Map<string, Hang>();
  const { from, to, share } = moment;
  const corner = cornerX(category);
  const size = (who: Role) => sizeOf(men[who]);
  const spread = (size('attacker') + size('defender')) / 2;
  const place = (p: Man['hips'], high: number): Vec => worldPoint(p, corner, spread, high);

  // bodies first: hands and feet may hold either man
  for (const who of ROLES) {
    const man = men[who];
    const [a, b] = [from[who], to[who]];
    man.reset();
    const whole = stance(num(a.facing, b.facing, share), num(a.pitch, b.pitch, share), num(a.roll, b.roll, share));
    man.stand(whole, mix(place(a.hips, size(who)), place(b.hips, size(who)), share));
    const axis = (v: Vec) => turn(whole, v);
    // An authored torso stays as written. Planted feet and held hands are solved independently below.
    const canFold = [a, b].every((p) => !p.chest.bend && !p.chest.side && !p.chest.twist);
    const chest = (key: keyof Man['chest']) =>
      (num(a.chest[key], b.chest[key], share) + (key === 'bend' && canFold ? 42 * cold(who) : 0)) / 3;
    for (const spine of ['spine_01', 'spine_02', 'spine_03']) {
      man.turnBone(spine, times(about(axis([0, 0, 1]), -chest('bend')), about(axis([1, 0, 0]), chest('side'))));
      man.turnBone(spine, about(axis([0, 1, 0]), -chest('twist')));
    }
    const chested = (v: Vec) => turn(man.turned('spine_03'), v);
    man.turnBone('Head', about(chested([0, 0, 1]), -num(a.head.nod, b.head.nod, share)));
    man.turnBone('Head', about(chested([0, 1, 0]), -num(a.head.turn, b.head.turn, share)));
    // a head nobody has turned lolls, once he is tipped far enough that he is not holding it up himself
    if (
      !moment.drivenHeads?.includes(who) &&
      (cold(who) > 0 || chested([0, 1, 0])[1] < 0.5) &&
      ![a, b].some((pose) => pose.head.nod || pose.head.turn)
    ) {
      const root = man.at('neck_01');
      const natural = man.at('Head');
      const lengthOfNeck = length(sub(natural, root));
      const rest = mix(natural, add(root, scale(chested([0.85, 0.53, 0]), lengthOfNeck)), cold(who));
      const hang = { root, rest, reach: length(sub(rest, root)), firm: FIRM.head };
      hangs.set(`${who}.head`, hang);
      const heavy = loose.get(`${who}.head`);
      if (heavy)
        man.aim(
          'neck_01',
          'Head',
          renderBraced && !cold(who) ? constrainHang(heavy, { ...hang, give: HEAD_GIVE }) : heavy
        );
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
          observePlant,
          cold: cold(who),
          renderGive: renderBraced && !cold(who) ? GIVE : undefined,
        });
        if (hang) hangs.set(`${who}.${limb.name}`, hang);
      }
    }
  }
  return hangs;
}

/** Metres a braced arm or leg can trail behind the body. */
const GIVE = 0.1;
const HEAD_GIVE = 0.04;
const SLACK = 0.15;
const SLACK_FOR = 0.45;

/** A move at one moment, with the weight of every loose part stepped up to it from the start. */
export function poseAt(
  men: Men,
  at: (seconds: number) => Moment,
  seconds: number,
  category: string,
  impact?: number,
  context: PoseContext = {}
): void {
  poseSequence(men, at, category, impact, context)(seconds);
}

/** A chronological scan reuses fixed physics steps without changing the result of scrubbing.
 * One cursor per immutable move/outcome, roster and size pairing. Rewinding restarts it. */
export function poseSequence(
  men: Men,
  at: (seconds: number) => Moment,
  category: string,
  impact?: number,
  context: PoseContext = {},
  observePlant?: ObservePlant
) {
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
      const cold = (who: Role) => coldAmount(context, who, i * STEP);
      const hangs = poseMen(men, at(i * STEP), category, ends(), cold);
      // a part that is being held again stops swinging
      for (const key of weights.keys()) if (!hangs.has(key)) weights.delete(key);
      // A conscious wrestler recoils briefly but is still braced. Only true KO removes the travel limit.
      const slack = impact !== undefined && i * STEP >= impact && i * STEP < impact + SLACK_FOR;
      for (const [key, hang] of hangs) {
        const who: Role = key.startsWith('defender.') ? 'defender' : 'attacker';
        const dead = cold(who) > 0;
        const firm = hang.firm * (dead ? SLACK : slack && who === 'defender' ? 0.65 : 1);
        const give = dead ? undefined : key.endsWith('.head') ? HEAD_GIVE : GIVE;
        weights.set(key, swing(weights.get(key), { ...hang, firm, give }));
      }
    }
    // The draw may fall between fixed steps. Keep conscious loose endpoints bounded against this
    // frame's body without feeding the rendered correction back into the physics cursor.
    poseMen(men, at(seconds), category, ends(), (who) => coldAmount(context, who, seconds), true, observePlant);
  };
}
