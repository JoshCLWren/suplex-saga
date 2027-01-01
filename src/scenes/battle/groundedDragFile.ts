import type { Man, Target } from '../../data/moveFile/body';
import type { Move, Pose } from '../../data/moveFile/move';

type Vec = readonly [number, number];
const point = (x: number, y: number, z: number): Man['hips'] => ({ from: 'start', forward: x, up: y, right: z });
const spot = (x: number, y: number, z: number): Target => ({ kind: 'space', ...point(x, y, z) });
const hand = (target: Target, grip = false): Man['leftHand'] => ({
  shape: grip ? 'grip' : 'open',
  target,
  palm: null,
  elbow: null,
});
const foot = (
  target: Target,
  touches: Man['leftFoot']['touches'] = 'sole',
  slides: Man['leftFoot']['slides'] = 'no'
): Man['leftFoot'] => ({ target, touches, slides, knee: null });
const relaxed: Target = { kind: 'relaxed' };
const torso = { chest: { bend: 0, side: 0, twist: 0 }, head: { nod: 0, turn: 0 } };
const WALK_STEP = 0.28;
const STEP_SECONDS = 0.26;

export function groundedDragFile(travel: Vec, yaw: 0 | 180, faceDown: boolean): Move {
  const length = Math.hypot(...travel);
  const [ux, uz] = travel.map((v) => v / length);
  const head = (yaw === 180 ? 1 : -1) * (faceDown ? -1 : 1);
  const wrists = ux * head > 0;
  const facing = (Math.atan2(-uz, -ux) * 180) / Math.PI;
  const reach = wrists ? 0.76 : 1.16;
  const grip = (side: 'left' | 'right'): Target => ({
    kind: 'body',
    who: 'defender',
    part: wrists ? `${side}_wrist` : `${side}_ankle`,
    offset: { forward: 0, up: 0, right: 0 },
  });
  const target = (d: number): Man => {
    const x = d * ux,
      z = d * uz;
    return {
      ...torso,
      hips: point(x, 0.18, z),
      facing: yaw,
      pitch: faceDown ? 90 : -90,
      roll: 0,
      leftHand: hand(spot(x + 0.2 * head, 0.12, z + 0.24)),
      rightHand: hand(spot(x + 0.2 * head, 0.12, z - 0.24)),
      leftFoot: foot(spot(x - 0.86 * head, 0.16, z + 0.18), 'heel', 'yes'),
      rightFoot: foot(spot(x - 0.86 * head, 0.16, z - 0.18), 'heel', 'yes'),
    };
  };
  const actor = (
    d: number,
    left: number,
    right: number,
    leftLift: number,
    rightLift: number,
    holding: boolean
  ): Man => ({
    ...torso,
    hips: point((d + reach) * ux, holding ? 0.55 : 0.94, (d + reach) * uz),
    facing,
    pitch: holding ? 45 : 0,
    roll: 0,
    leftHand: hand(holding ? grip('left') : relaxed, holding),
    rightHand: hand(holding ? grip('right') : relaxed, holding),
    leftFoot: foot(spot((left + reach) * ux + 0.15 * uz, leftLift, (left + reach) * uz - 0.15 * ux)),
    rightFoot: foot(spot((right + reach) * ux - 0.15 * uz, rightLift, (right + reach) * uz + 0.15 * ux)),
  });
  const poses: Pose[] = [];
  const add = (id: string, seconds: number, d: number, a: Man) =>
    poses.push({ id, seconds, attacker: a, defender: target(d), ease: 'smooth' });
  add('approach', 0, 0, actor(0, 0.08, -0.08, 0, 0, false));
  add('grip', 0.52, 0, actor(0, 0.08, -0.08, 0, 0, true));
  const count = Math.ceil(length / WALK_STEP);
  let left = 0.08,
    right = -0.08,
    at = 0,
    time = 0.52;
  for (let i = 0; i < count; i++) {
    const next = (length * (i + 1)) / count;
    const isLeft = i % 2 === 0;
    const planted = next + 0.08;
    time += STEP_SECONDS / 2;
    add(
      `step_${i}_lift`,
      time,
      (at + next) / 2,
      actor(
        (at + next) / 2,
        isLeft ? (left + planted) / 2 : left,
        isLeft ? right : (right + planted) / 2,
        isLeft ? 0.1 : 0,
        isLeft ? 0 : 0.1,
        true
      )
    );
    if (isLeft) left = planted;
    else right = planted;
    at = next;
    time += STEP_SECONDS / 2;
    add(`step_${i}_plant`, time, at, actor(at, left, right, 0, 0, true));
  }
  add('release', time + 0.32, length, actor(length, left, right, 0, 0, false));
  return {
    format: '1',
    id: 'internal_grounded_drag',
    name: 'Drag away from ropes',
    category: 'ground',
    status: 'draft',
    rules: { stamina: 0, momentum: 0, foe: ['down'], foeHealthMax: 100, myStaminaMin: 0, power: 0 },
    results: [
      {
        id: 'hit',
        impact: { pose: 'grip', sound: 'whoosh' },
        attackerEnds: 'standing',
        defenderEnds: 'down',
        heldPose: null,
        poses,
        contacts: [],
        props: [],
      },
    ],
    sizeOverrides: [],
  };
}
