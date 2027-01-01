/**
 * One arm or leg. A target is where the palm or the named part of the foot goes, so the wrist or ankle is worked
 * back from it, with the hand or foot turned the way the pose asks.
 */
import { articulateWrist, blendTurn, CURL, fingerCurl, wristPalm } from './wrist';
import { GYM } from '../../../data/arenaFile/gym';
import type { Man } from '../../../data/moveFile/body';
import { constrainHang, type Hang } from '../../../data/moveFile/loose';
import type { Role } from '../../../data/moveFile/sample';
import {
  about,
  add,
  arc,
  bend,
  cross,
  dot,
  length,
  mix,
  scale,
  sub,
  times,
  turn,
  unit,
  type Vec,
} from '../../../data/moveFile/vec';
import { surfaceAt } from './modelFit';
import { sizeOf } from './parts';
import type { Skeleton } from './skeleton';

export type Men = Record<Role, Skeleton>;

export const LIMBS = [
  { name: 'leftHand', bones: ['upperarm_l', 'lowerarm_l', 'hand_l'], s: 'l', side: -1, arm: true },
  { name: 'rightHand', bones: ['upperarm_r', 'lowerarm_r', 'hand_r'], s: 'r', side: 1, arm: true },
  { name: 'leftFoot', bones: ['thigh_l', 'calf_l', 'foot_l'], s: 'l', side: -1, arm: false },
  { name: 'rightFoot', bones: ['thigh_r', 'calf_r', 'foot_r'], s: 'r', side: 1, arm: false },
] as const;
type Limb = (typeof LIMBS)[number];

/** Degrees the foot tips for the part that meets the target: toes down is positive. */
const TIP = { sole: 0, toes: 35, heel: -25, instep: 70 };

type Place = { from: 'start' | 'corner'; forward: number; up: number; right: number };
export interface PlantSolve {
  role: Role;
  limb: Limb['name'];
  root: Vec;
  upper: number;
  lower: number;
  /** Palm centre or ankle after applying the authored foot offset. */
  requested: Vec;
  solved: Vec;
}
export type ObservePlant = (solve: PlantSolve) => void;

export interface LimbJob {
  observePlant?: ObservePlant;
  men: Men;
  who: Role;
  limb: Limb;
  from: Man;
  to: Man;
  share: number;
  place: (p: Place, high: number) => Vec;
  corner: number;
  loose: Map<string, Vec>;
  /** The pass after which nothing moves again; fingers fold only then, or they fold twice. */
  last: boolean;
  cold?: number;
  /** Render-only bracing against the current pose, not a new physics step. */
  renderGive?: number;
}

const ROPES = GYM.authoring.ropeHalf;
export function ringAt(part: string, corner: number): Vec {
  if (part === 'corner_post') return [corner, GYM.authoring.postHeight, 0];
  if (part === 'top_turnbuckle') return [corner, GYM.authoring.padTop, 0];
  if (part === 'apron') return [ROPES + GYM.authoring.apronOutside, 0, 0];
  const high = part.includes('top') ? GYM.authoring.topRope : GYM.authoring.middleRope;
  if (part.startsWith('near')) return [-ROPES, high, 0];
  if (part.startsWith('far')) return [ROPES, high, 0];
  return [0, high, part.startsWith('left') ? -ROPES : ROPES];
}

const vec = (v: { forward: number; up: number; right: number }): Vec => [v.forward, v.up, v.right];

/** From the ankle to the part of the foot that meets the target, as the foot was bound. */
function sole(man: Skeleton, s: string, touches: keyof typeof TIP): Vec {
  const height = man.stood(`foot_${s}`)[1];
  const toe = man.stood(`ball_${s}`)[0] - man.stood(`foot_${s}`)[0];
  if (touches === 'toes') return [toe, -height, 0];
  if (touches === 'heel') return [-0.4 * toe, -height, 0];
  if (touches === 'instep') return [0.5 * toe, 0.3 * height, 0];
  return [0, -height, 0];
}

/** Turns the hand about its own length until the palm faces `want`, and folds the fingers. */
function shapeHand(man: Skeleton, s: string, curl: number, want: Vec | null, measured = 0): void {
  const hand = `hand_${s}`;
  const along = () => unit(sub(man.at(`middle_01_${s}`), man.at(hand)));
  // hands are bound palm down
  const palm = () => turn(man.turned(hand), [0, -1, 0]);
  if (want) {
    const axis = along();
    const flat = (v: Vec) => sub(v, scale(axis, dot(v, axis)));
    const [now, goal] = [flat(palm()), flat(want)];
    const degrees = (Math.atan2(dot(cross(now, goal), axis), dot(now, goal)) * 180) / Math.PI;
    man.turnBone(hand, about(axis, degrees));
  }
  if (!curl) return;
  const oldAxis = cross(along(), palm());
  const axis = measured ? mix(unit(oldAxis), unit(cross(along(), wristPalm(man, s))), measured) : oldAxis;
  for (const finger of ['index', 'middle', 'ring', 'pinky', 'thumb']) {
    for (const joint of ['01', '02', '03']) {
      const name = `${finger}_${joint}_${s}`;
      if (man.has(name)) man.turnBone(name, about(axis, curl * (finger === 'thumb' ? 0.5 : 1)));
    }
  }
}

/** Poses the limb, and says where it would rest when nobody has posed it. */
export function poseLimb(job: LimbJob): Hang | undefined {
  const { men, who, limb, from, to, share, place, corner, loose, last, cold = 0, renderGive } = job;
  const man = men[who];
  const [upper, lower, end] = limb.bones;
  const root = man.at(upper);
  const lengths = [man.span(upper, lower), man.span(lower, end)] as const;
  const key = `${who}.${limb.name}`;
  // elbows and palms go by the chest, knees by the hips
  const body = man.turned(limb.arm ? 'spine_03' : 'pelvis');
  const own = (v: Vec) => turn(body, v);
  let hang: Hang | undefined;

  /** The point the target names, or where a loose limb ends. */
  const point = (pose: Man): Vec => {
    const target = pose[limb.name].target;
    if (target.kind === 'relaxed') {
      const down: Vec = limb.arm ? [0.06, -1, limb.side * 0.16] : [0, -1, limb.side * 0.04];
      const reach = lengths[0] + lengths[1];
      const rest = add(root, scale(own(down), reach * (0.96 - (!limb.arm ? 0.24 * cold : 0))));
      hang = { root, rest, reach: reach * (0.99 - (!limb.arm ? 0.16 * cold : 0)), firm: limb.arm ? 70 : 140 };
      const heavy = loose.get(key);
      return heavy && renderGive !== undefined ? constrainHang(heavy, { ...hang, give: renderGive }) : (heavy ?? rest);
    }
    if (target.kind === 'space') return place(target, sizeOf(man));
    if (target.kind === 'body') return surfaceAt(men[target.who], target.part, vec(target.offset), root);
    return add(ringAt(target.part, corner), vec(target.offset));
  };
  const pole = (pose: Man): Vec => {
    const posed = pose[limb.name];
    const given = 'elbow' in posed ? posed.elbow : posed.knee;
    return given ? vec(given) : limb.arm ? [-0.6, -0.5, limb.side * 0.6] : [1, 0, limb.side * 0.15];
  };
  const hint = own(mix(pole(from), pole(to), share));
  const solve = (goal: Vec) => {
    const { joint, end: reached } = bend(root, goal, lengths[0], lengths[1], hint);
    man.aim(upper, lower, joint);
    man.aim(lower, end, reached);
  };
  const now = share < 0.5 ? from : to;
  const want = mix(point(from), point(to), share);
  const planted = (pose: Man) => pose[limb.name].target.kind !== 'relaxed';
  // a foot in the air is not standing on anything: the ankle goes to the point and the foot follows the shin
  const airborne = (pose: Man) => {
    const target = pose[limb.name].target;
    return target.kind === 'space' && target.up > 0.03;
  };

  const observe =
    job.observePlant && last && !airborne(now) && ['space', 'ring'].includes(now[limb.name].target.kind)
      ? job.observePlant
      : undefined;
  if (limb.arm) {
    const posed = now[limb.name];
    const palm = 'palm' in posed && posed.palm ? own(vec(posed.palm)) : null;
    const shape = 'shape' in posed ? posed.shape : 'open';
    const first = from[limb.name],
      next = to[limb.name];
    const articulated = 'shape' in first && 'shape' in next && (first.articulation || next.articulation);
    let palmReach = 0;
    const palmPoint = () => mix(man.at(end), man.at(`middle_01_${limb.s}`), 0.6);
    const reportPalm = () =>
      observe?.({
        role: who,
        limb: limb.name,
        root,
        upper: lengths[0],
        lower: palmReach,
        requested: want,
        solved: palmPoint(),
      });
    const plantPalm = () => {
      // Bend to the palm centre, not a wrist offset guessed before the elbow turns.
      const reach = length(sub(palmPoint(), man.at(lower)));
      palmReach = reach;
      const bent = bend(root, want, lengths[0], reach, hint);
      man.aim(upper, lower, bent.joint);
      const elbow = man.at(lower);
      man.turnBone(lower, arc(sub(palmPoint(), elbow), sub(bent.end, elbow)));
    };
    if (!articulated) {
      if (planted(now)) plantPalm();
      else solve(want);
      shapeHand(man, limb.s, last ? CURL[shape] : 0, palm);
      reportPalm();
      return hang;
    }
    // A sparse key must also meet the *old* pose on each side. Using the new
    // wrist convention for an entire adjacent segment makes the bare key pop.
    const weight = first.articulation ? (next.articulation ? 1 : 1 - share) : share;
    const old = first.articulation ? next : first;
    const oldRoll = old.palm ? own(vec(old.palm)) : null;
    const baseline =
      weight < 1
        ? (() => {
            if (planted(now)) plantPalm();
            else solve(want);
            shapeHand(man, limb.s, 0, oldRoll);
            return [man.turned(upper), man.turned(lower), man.turned(end)] as const;
          })()
        : undefined;
    if (weight > 0) {
      // Each contact pass starts from the same local angles.
      man.setTurned(upper, man.turned('spine_03'));
      man.setTurned(lower, man.turned(upper));
      man.setTurned(end, man.turned(lower));
      solve(want);
      articulateWrist(man, limb.s, first.articulation ? first : next, next.articulation ? next : first, share, own);
      if (planted(now)) plantPalm();
      if (baseline) {
        const turns = [man.turned(upper), man.turned(lower), man.turned(end)];
        for (const [i, bone] of [upper, lower, end].entries())
          man.setTurned(bone, blendTurn(baseline[i], turns[i], weight));
        if (planted(now)) plantPalm();
      }
    }
    shapeHand(man, limb.s, last ? fingerCurl(first, next, share) : 0, null, weight);
    reportPalm();
    return hang;
  }

  if (!planted(now) || airborne(now)) {
    solve(want);
    return hang;
  }
  // a foot on something stays level with the way he faces, tipped for the part that touches
  const facing = from.facing + (to.facing - from.facing) * share;
  const posed = now[limb.name];
  const touches = 'touches' in posed ? posed.touches : 'sole';
  const level = about([0, 1, 0], -facing);
  const foot = times(level, about([0, 0, 1], -TIP[touches]));
  const requested = sub(want, turn(foot, sole(man, limb.s, touches)));
  solve(requested);
  man.setTurned(end, foot);
  observe?.({ role: who, limb: limb.name, root, upper: lengths[0], lower: lengths[1], requested, solved: man.at(end) });
  return hang;
}
