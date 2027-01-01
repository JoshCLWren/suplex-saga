import { GYM } from '../../data/arenaFile/gym';
import type { Man, Target } from '../../data/moveFile/body';
import type { Move, Pose } from '../../data/moveFile/move';
import type { RingGeometry } from '../stage/types';

/** An internal, non-offensive single-actor transition. Contact locations come from the same ring geometry. */
const point = (forward: number, up: number, right: number): Man['hips'] => ({ from: 'corner', forward, up, right });
const space = (x: number, y: number, z: number): Target => ({ kind: 'space', ...point(x, y, z) });
const foot = (x: number, y: number, z: number): Man['leftFoot'] => ({
  target: space(x, y, z),
  touches: 'sole',
  slides: 'no',
  knee: null,
});
const hand = (target: Target, shape: Man['leftHand']['shape']): Man['leftHand'] => ({
  target,
  shape,
  palm: null,
  elbow: null,
});
const relaxed = hand({ kind: 'relaxed' }, 'grip');
const legs = (right: Man['rightFoot'], left: Man['leftFoot']) => ({ rightFoot: right, leftFoot: left });
const hands = (right: Man['rightHand'], left: Man['leftHand']) => ({ rightHand: right, leftHand: left });
const standing = (x: number, y: number, facing: number, bend = 0): Man => ({
  hips: point(x, y, 0),
  facing,
  pitch: 0,
  roll: 0,
  chest: { bend, side: 0, twist: 0 },
  head: { nod: 0, turn: 0 },
  ...hands(relaxed, relaxed),
  ...legs(foot(x + 0.09, y - 0.94, -0.15), foot(x - 0.09, y - 0.94, 0.15)),
});

export function climbMotion(padHeight: number): Move {
  const projected = (height: number) => (height * padHeight) / GYM.authoring.padTop;
  const bottom = projected(GYM.model.ropeHeights.bottom);
  const middle = projected(GYM.model.ropeHeights.middle);
  const grip = hands(hand(space(0.04, padHeight, -0.15), 'grip'), hand(space(0.04, padHeight, 0.15), 'grip'));
  // The second solver actor is not shown or used in gameplay. It remains uninvolved.
  const defender = standing(2, 0.94, 0);
  const pose = (id: string, seconds: number, attacker: Man): Pose => ({
    id,
    seconds,
    ease: 'smooth',
    attacker,
    defender,
  });
  const start = standing(0.63, 0.94, 180);
  const rearOnMat = foot(0.68, 0, 0.15);
  const rightLow = foot(0.16, bottom, -0.13);
  const leftLow = foot(0.2, bottom, 0.13);
  const rightMid = foot(0.12, middle, -0.13);
  const leftMid = foot(0.15, middle, 0.13);
  const rightTop = foot(0.035, padHeight, -0.1);
  const leftTop = foot(0.035, padHeight, 0.1);
  return {
    format: '1',
    id: 'internal_corner_climb',
    name: 'Corner climb',
    category: 'strike',
    status: 'draft',
    rules: { stamina: 0, momentum: 0, foe: ['standing'], foeHealthMax: 100, myStaminaMin: 0, power: 0 },
    sizeOverrides: [],
    results: [
      {
        id: 'hit',
        impact: null,
        heldPose: null,
        attackerEnds: 'on_top_rope',
        defenderEnds: 'standing',
        contacts: [],
        props: [],
        poses: [
          pose('approach_end', 0, start),
          pose('hands_and_first_foot', 0.3, { ...standing(0.5, 0.94, 180, 18), ...grip, ...legs(rightLow, rearOnMat) }),
          pose('first_step', 0.55, { ...standing(0.35, bottom + 0.88, 180, 15), ...grip, ...legs(rightLow, leftLow) }),
          pose('second_step', 0.82, { ...standing(0.28, middle + 0.53, 180, 18), ...grip, ...legs(rightMid, leftLow) }),
          pose('middle_brace', 1.08, {
            ...standing(0.24, middle + 0.64, 180, 12),
            ...grip,
            ...legs(rightMid, leftMid),
          }),
          pose('top_step', 1.35, { ...standing(0.15, middle + 0.82, 180, 16), ...legs(rightTop, leftMid) }),
          pose('both_soles_on_pad', 1.57, {
            ...standing(0.035, padHeight + 0.65, 180, 10),
            ...legs(rightTop, leftTop),
          }),
          pose('pivot_on_pad', 1.82, {
            ...standing(0.035, padHeight + 0.76, 90, 8),
            ...legs(foot(0.105, padHeight, 0), foot(-0.035, padHeight + 0.12, 0)),
          }),
          pose('turn_inward', 2.05, {
            ...standing(0.035, padHeight + 0.9, 0),
            ...legs(foot(0.035, padHeight, 0.1), foot(0.035, padHeight, -0.1)),
          }),
        ],
      },
    ],
  };
}

export interface CornerRoute {
  inward: 1 | -1;
  startInward: number;
  startFloorOffset: number;
  startDepth?: number;
  padHeight: number;
  entryInward: number;
}

/** Fix the physical corner and entry offset; never keep stale screen coordinates across resize. */
export function cornerRoute(
  ring: RingGeometry,
  inward: 1 | -1,
  x: number,
  y: number,
  metre: number,
  entryInward: number
): CornerRoute | undefined {
  if (!(metre > 0) || !Number.isFinite(metre)) return;
  const post = inward > 0 ? ring.postLeft : ring.postRight;
  const cornerFloor =
    ring.nativeDepth?.floor(-ring.nativeDepth.halfZ + GYM.model.padInset) ?? ring.postY + GYM.authoring.padTop * metre;
  const padHeight = (cornerFloor - ring.postY) / metre;
  if (!Number.isFinite(padHeight) || padHeight <= 0 || !Number.isFinite(entryInward) || entryInward < 0) return;
  return {
    inward,
    startInward: ((x - post) * inward) / metre,
    startFloorOffset: (y - cornerFloor) / metre,
    startDepth: ring.nativeDepth?.at(y),
    padHeight,
    entryInward,
  };
}

export function projectCorner(route: CornerRoute, ring: RingGeometry, metre: number, progress: number) {
  const post = route.inward > 0 ? ring.postLeft : ring.postRight;
  const floor = ring.postY + route.padHeight * metre;
  const startY =
    route.startDepth === undefined
      ? floor + route.startFloorOffset * metre
      : (ring.nativeDepth?.floor(route.startDepth) ?? floor + route.startFloorOffset * metre);
  const t = Math.max(0, Math.min(1, progress));
  return {
    x: post + route.inward * metre * (route.startInward + (route.entryInward - route.startInward) * t),
    y: startY + (floor - startY) * t,
    post,
    floor,
  };
}
