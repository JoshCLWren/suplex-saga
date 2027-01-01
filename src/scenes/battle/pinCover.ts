// Ordinary pins use their own typed native hold, not the public catalogue.
// The defender keeps his root while the coverer kneels, presses across and steps clear.
import type { Man, Target } from '../../data/moveFile/body';
import type { Move, Pose } from '../../data/moveFile/move';
import { matchSpec } from '../../data/moveFile/catalogue';
import type { CombatUnit } from './types';
import type { MoveStage } from '../MoveStage';

const point = (forward: number, up: number, right: number): Man['hips'] => ({ from: 'start', forward, up, right });
const space = (forward: number, up: number, right: number): Target => ({ kind: 'space', ...point(forward, up, right) });
const hand = (target: Target, shape: Man['leftHand']['shape'] = 'open'): Man['leftHand'] => ({
  shape,
  target,
  palm: null,
  elbow: null,
});
const foot = (target: Target, touches: Man['leftFoot']['touches'] = 'sole'): Man['leftFoot'] => ({
  target,
  touches,
  slides: 'yes',
  knee: null,
});
const torso = { chest: { bend: 0, side: 0, twist: 0 }, head: { nod: 0, turn: 0 } };
const relaxed: Target = { kind: 'relaxed' };
const onDefender = (part: 'left_shoulder' | 'right_shoulder'): Target => ({
  kind: 'body',
  who: 'defender',
  part,
  offset: { forward: 0.16, up: 0, right: 0 },
});
// Hook under the far shin: the forearm cradles the leg, it does not grab the boot.
const hookedShin: Target = {
  kind: 'body',
  who: 'defender',
  part: 'right_shin',
  offset: { forward: 0.18, up: 0, right: 0 },
};

export type PinCoverVariant = 'cover' | 'hooked_leg';

function standing(x: number, z: number, facing: number): Man {
  return {
    ...torso,
    hips: point(x, 0.94, z),
    facing,
    pitch: 0,
    roll: 0,
    leftHand: hand(relaxed),
    rightHand: hand(relaxed),
    leftFoot: foot(space(x - 0.15, 0, z + 0.16)),
    rightFoot: foot(space(x + 0.15, 0, z - 0.16)),
  };
}

// For a face-up man with yaw 180 the head points forward; yaw 0 is the reverse.
function lying(yaw: number, faceDown: boolean): Man {
  const headSide = (yaw === 180 ? 1 : -1) * (faceDown ? -1 : 1);
  return {
    ...torso,
    hips: point(0, 0.18, 0),
    facing: yaw,
    pitch: faceDown ? 90 : -90,
    roll: 0,
    leftHand: hand(space(-0.13 * headSide, 0.08, 0.62)),
    rightHand: hand(space(-0.13 * headSide, 0.08, -0.62)),
    leftFoot: foot(space(-0.86 * headSide, 0.16, 0.18), 'heel'),
    rightFoot: foot(space(-0.86 * headSide, 0.16, -0.18), 'heel'),
  };
}

function mirroredPart(part: string): string {
  if (part.startsWith('left_')) return `right_${part.slice(5)}`;
  if (part.startsWith('right_')) return `left_${part.slice(6)}`;
  return part;
}

// Reflect the whole cross-body track across the ring depth, including the anatomical hand.
function acrossMat(m: Man): Man {
  const mirroredTarget = (target: Target): Target => {
    if (target.kind === 'space') return { ...target, right: -target.right };
    if (target.kind === 'body')
      return {
        ...target,
        part: mirroredPart(target.part) as typeof target.part,
        offset: { ...target.offset, right: -target.offset.right },
      };
    return target;
  };
  return {
    ...m,
    hips: { ...m.hips, right: 0 - m.hips.right },
    facing: -m.facing,
    roll: -m.roll,
    leftHand: { ...m.rightHand, target: mirroredTarget(m.rightHand.target) },
    rightHand: { ...m.leftHand, target: mirroredTarget(m.leftHand.target) },
    leftFoot: { ...m.rightFoot, target: mirroredTarget(m.rightFoot.target) },
    rightFoot: { ...m.leftFoot, target: mirroredTarget(m.leftFoot.target) },
  };
}

export function ordinaryPinFile(
  defenderYaw: 0 | 180,
  faceDown: boolean,
  depthSide: 1 | -1 = -1,
  variant: PinCoverVariant = 'cover'
): Move {
  const yaw = faceDown ? (defenderYaw === 180 ? 0 : 180) : defenderYaw;
  const headSide = yaw === 180 ? 1 : -1;
  const chestX = 0.37 * headSide;
  const target = lying(yaw, false);
  const initial = lying(defenderYaw, faceDown);
  const side = standing(chestX, 1.02, -90);
  const kneel: Man = {
    ...torso,
    hips: point(chestX, 0.59, 0.83),
    facing: -90,
    pitch: 42,
    roll: 0,
    leftHand: hand(onDefender('left_shoulder')),
    rightHand: hand(space(chestX + 0.35, 0.04, 0.24)),
    leftFoot: foot(space(chestX - 0.22, 0.25, 1.24), 'instep'),
    rightFoot: foot(space(chestX + 0.25, 0.25, 1.24), 'instep'),
  };
  // A lateral press, not a sitting cover: one leg is long behind, the other
  // braces the knee beside the receiver. Both soles stay outside his body.
  const cover: Man = {
    ...torso,
    head: { nod: -15, turn: 0 },
    hips: point(chestX, 0.58, 0.53),
    facing: -90,
    pitch: 86,
    roll: -5,
    leftHand: hand(onDefender('left_shoulder')),
    rightHand: hand(space(chestX + 0.34, 0.05, -0.53)),
    leftFoot: foot(space(chestX - 0.22, 0.27, 1.04), 'toes'),
    rightFoot: foot(space(chestX + 0.25, 0, 1.34)),
  };
  // Hooked-leg cover (#954): chest across the receiver's torso/shoulders, far
  // forearm cradling the raised far shin, near knee braced beside his hip and
  // the other leg long behind with its sole on the mat. Neither of the
  // pinner's legs folds under the receiver; the receiver's root never moves.
  const hooked = variant === 'hooked_leg' && !faceDown;
  const hipX = 0.3 * headSide;
  const hookedKneel: Man = {
    ...torso,
    hips: point(hipX, 0.59, 0.83),
    facing: -90,
    pitch: 42,
    roll: 0,
    leftHand: hand(onDefender('left_shoulder')),
    rightHand: hand(space(-0.38 * headSide, 0.22, 0.28), 'grip'),
    leftFoot: foot(space(hipX - 0.24, 0.25, 1.24), 'instep'),
    rightFoot: foot(space(hipX + 0.26, 0.25, 1.24), 'instep'),
  };
  const hookedCover: Man = {
    ...torso,
    head: { nod: -15, turn: 0 },
    hips: point(hipX, 0.59, 0.49),
    facing: -90,
    pitch: 78,
    roll: -4,
    leftHand: hand(onDefender('left_shoulder')),
    rightHand: hand(hookedShin, 'grip'),
    leftFoot: foot(space(hipX - 0.28, 0.3, 1.05), 'toes'),
    rightFoot: foot(space(hipX + 0.3, 0, 1.28)),
  };
  // The hooked leg is raised and bent at the knee through the count; it lowers
  // back to the flat target pose on push_clear, which reads as the kickout.
  const hookedTarget: Man = {
    ...target,
    hips: point(0, 0.2, 0),
    roll: 3,
    leftHand: hand(space(-0.13 * headSide, 0.08, 0.46)),
    rightHand: hand(space(-0.13 * headSide, 0.08, -0.46)),
    rightFoot: foot(space(-0.54 * headSide, 0.5, -0.3), 'toes'),
  };
  const entry = standing(-0.85, 0, 0);
  const around = standing(-0.85, 0.96, -90);
  const pose = (id: string, seconds: number, attacker: Man, defender: Man = target): Pose => ({
    id,
    seconds,
    ease: 'smooth',
    attacker,
    defender,
  });
  const poses: Pose[] = [
    pose('approach', 0, entry, initial),
    pose('step_around', 0.42, around, initial),
    pose('beside', 0.8, side, initial),
  ];
  if (faceDown) {
    // A deliberate side roll on the mat, with the root fixed.
    const halfway: Man = { ...target, hips: point(0, 0.25, 0), facing: yaw + 90, pitch: 0, roll: 90 };
    poses.push(pose('roll_side', 1.06, kneel, halfway), pose('roll_back', 1.3, kneel));
  } else poses.push(pose('kneel', 1.1, hooked ? hookedKneel : kneel));
  const heldAt = faceDown ? 1.65 : 1.45;
  poses.push(
    hooked ? pose('cover', heldAt, hookedCover, hookedTarget) : pose('cover', heldAt, cover),
    pose('push_clear', heldAt + 0.28, hooked ? hookedKneel : kneel),
    pose('stand_clear', heldAt + 0.62, side),
    pose('step_back', heldAt + 1.0, around),
    pose('release', heldAt + 1.3, entry)
  );
  return {
    format: '1',
    id: 'internal_cross_body_pin',
    name: hooked ? 'Hooked-leg cover' : 'Cross-body cover',
    category: 'ground',
    status: 'draft',
    rules: { stamina: 0, momentum: 0, foe: ['down'], foeHealthMax: 100, myStaminaMin: 0, power: 0 },
    results: [
      {
        id: 'hit',
        impact: { pose: 'cover', sound: 'whoosh' },
        attackerEnds: 'standing',
        defenderEnds: 'down',
        heldPose: 'cover',
        poses:
          depthSide === 1
            ? poses
            : poses.map((p) => ({
                ...p,
                attacker: acrossMat(p.attacker),
                defender: acrossMat(p.defender),
              })),
        contacts: [],
        props: [],
      },
    ],
    sizeOverrides: [],
  };
}

const coverFiles = new Map<string, Move>();
export function ordinaryPinCandidates(attacker: CombatUnit, target: CombatUnit): Move[] {
  if (!attacker.spatialContinuity || !target.spatialContinuity || !attacker.sprite || !target.sprite) return [];
  const mirrored = attacker.sprite.x > target.sprite.x;
  const targetYaw = target.sprite.flipX === mirrored ? 0 : 180;
  const faceDown = target.lieFace === 'down';
  // Face-up receivers get the hooked-leg cover first, with the plain lateral
  // press as the envelope fallback; a face-down receiver keeps the roll cover.
  const variants: PinCoverVariant[] = faceDown ? ['cover'] : ['hooked_leg', 'cover'];
  return variants.flatMap((variant) =>
    ([-1, 1] as const).map((side) => {
      const key = `${targetYaw}:${faceDown}:${side}:${variant}`;
      let file = coverFiles.get(key);
      if (!file) {
        file = ordinaryPinFile(targetYaw, faceDown, side, variant);
        coverFiles.set(key, file);
      }
      return file;
    })
  );
}

export async function showNativePin(stage: MoveStage, attacker: CombatUnit, target: CombatUnit): Promise<boolean> {
  // Prefer the far side; if the envelope cannot fit try the reflected track.
  for (const file of ordinaryPinCandidates(attacker, target)) {
    if (
      await stage.play({
        attacker,
        target,
        move: matchSpec(file),
        internalFile: file,
        outcome: 'land',
        keep: true,
        impactDamage: 0,
        onImpact: () => {},
      })
    )
      return true;
  }
  return false;
}
