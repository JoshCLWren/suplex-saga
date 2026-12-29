import type { Man } from '../../src/data/moveFile/body';
import type { Move, Result } from '../../src/data/moveFile/move';
import type { Role, Size } from '../../src/data/moveFile/sample';
import { add, scale, stance, sub, turn, unit, type Vec } from '../../src/data/moveFile/vec';
import { REFERENCE_RADII } from '../../src/scenes/three/fromFile/capsules';
import { sizeOf } from '../../src/scenes/three/fromFile/parts';
import { cornerX, worldPoint, type Men } from '../../src/scenes/three/fromFile/pose';
import type { Skeleton } from '../../src/scenes/three/fromFile/skeleton';
import { selectionAt } from './editorEdit';
import { dragKeyAt } from './editorTimeline';

export type Preset = 'Face up' | 'Face down' | 'Standing';
export const PRESETS: Preset[] = ['Face up', 'Face down', 'Standing'];

/** Calculate in named anatomy / ring space, not raw bone rotations. The preset is
 * explicitly posed (not loose) so straight limbs do not swing into the mat. */
export function presetMan(original: Man, man: Skeleton, spread: number, category: string, preset: Preset): Man {
  const height = sizeOf(man);
  const pitch = preset === 'Standing' ? 0 : preset === 'Face up' ? 270 : 90;
  const facing = original.facing;
  const q = stance(facing, pitch, 0);
  const pelvis = man.stood('pelvis');
  const rel = (bone: string) => turn(q, sub(man.stood(bone), pelvis));
  const old = worldPoint(original.hips, cornerX(category), spread, height);
  const upright = pitch === 0;
  // Reference capsule clearance is intentionally an estimate, not an actual mesh floor test.
  const lowest = Math.min(
    rel('spine_03')[1] - REFERENCE_RADII.chest * height,
    rel('spine_02')[1] - REFERENCE_RADII.belly * height,
    rel('Head')[1] - REFERENCE_RADII.head * height,
    rel('thigh_l')[1] - REFERENCE_RADII.left_thigh * height,
    rel('thigh_r')[1] - REFERENCE_RADII.right_thigh * height,
    rel('upperarm_l')[1] - REFERENCE_RADII.left_upper_arm * height,
    rel('upperarm_r')[1] - REFERENCE_RADII.right_upper_arm * height
  );
  const hips: Vec = [old[0], upright ? pelvis[1] : Math.max(0.04 * height, -lowest), old[2]];
  const point = (v: Vec): Man['hips'] => ({
    from: 'start',
    forward: v[0] / spread,
    up: Math.max(0, v[1] / height),
    right: v[2] / spread,
  });
  const next: Man = {
    ...structuredClone(original),
    hips: point(hips),
    pitch,
    roll: 0,
    chest: { bend: 0, side: 0, twist: 0 },
    head: { nod: 0, turn: 0 },
  };
  for (const [side, hand, foot, lateral] of [
    ['l', 'leftHand', 'leftFoot', -1],
    ['r', 'rightHand', 'rightFoot', 1],
  ] as const) {
    const arm = man.span('upperarm_' + side, 'lowerarm_' + side) + man.span('lowerarm_' + side, 'hand_' + side);
    const leg = man.span('thigh_' + side, 'calf_' + side) + man.span('calf_' + side, 'foot_' + side);
    const along = (out: number) => turn(q, unit([0, -1, lateral * out]));
    const armGoal = add(
      add(hips, rel('upperarm_' + side)),
      scale(along(0.16), arm + 0.6 * man.span('hand_' + side, 'middle_01_' + side))
    );
    const legGoal = upright
      ? add(hips, rel('foot_' + side))
      : add(add(hips, rel('thigh_' + side)), scale(along(0.04), leg));
    next[hand] = {
      target: { kind: 'space', ...point(armGoal) },
      shape: 'open',
      palm: { forward: 0, up: 0, right: -lateral },
      elbow: { forward: 0, up: 0, right: lateral },
    };
    next[foot] = {
      target: { kind: 'space', ...point([legGoal[0], upright ? 0 : Math.max(0.04 * height, legGoal[1]), legGoal[2]]) },
      touches: 'sole',
      slides: upright ? 'no' : 'yes',
      knee: { forward: 1, up: 0, right: 0 },
    };
  }
  return next;
}

/** Add a step if necessary and apply only the selected actor in one immutable edit. */
export function applyPreset(
  doc: Move,
  result: Result,
  seconds: number,
  men: Men,
  sizes: [Size, Size],
  pairingOnly: boolean,
  who: Role,
  preset: Preset
) {
  const scales = [sizeOf(men.attacker), sizeOf(men.defender)] as const;
  const added = dragKeyAt(doc, result, seconds, scales);
  const next = structuredClone(added.move);
  const selected = { result: result.id, pose: added.key, who, handle: 'hips' as const, sizes, pairingOnly };
  const { pose, man } = selectionAt(next, selected);
  const updated = presetMan(man, men[who], (scales[0] + scales[1]) / 2, doc.category, preset);
  if (pairingOnly) {
    const [attackerSize, defenderSize] = sizes;
    next.sizeOverrides = next.sizeOverrides.filter(
      (o) =>
        !(
          o.result === result.id &&
          o.pose === pose.id &&
          o.who === who &&
          o.attackerSize === attackerSize &&
          o.defenderSize === defenderSize
        )
    );
    next.sizeOverrides.push({ result: result.id, pose: pose.id, who, attackerSize, defenderSize, man: updated });
  } else {
    pose[who] = updated;
    // A base edit applies to all sizes; preserve unrelated actor overrides and reapply the
    // same preset using each override’s original anchor/facing rather than erasing them.
    next.sizeOverrides = next.sizeOverrides.map((o) =>
      o.result === result.id && o.pose === pose.id && o.who === who
        ? { ...o, man: presetMan(o.man, men[who], (scales[0] + scales[1]) / 2, doc.category, preset) }
        : o
    );
  }
  next.status = 'draft';
  return { move: next, key: added.key, seconds: added.seconds };
}
