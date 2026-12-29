import type { Man } from '../../src/data/moveFile/body';
import { SIZES, type Move, type Result } from '../../src/data/moveFile/move';
import { manFor } from '../../src/data/moveFile/plants';
import type { Role, Size } from '../../src/data/moveFile/sample';
import { add, scale, stance, sub, turn, unit, type Vec } from '../../src/data/moveFile/vec';
import { REFERENCE_RADII } from '../../src/scenes/three/fromFile/capsules';
import { REFERENCE, sizeOf } from '../../src/scenes/three/fromFile/parts';
import { cornerX, worldPoint, type Men } from '../../src/scenes/three/fromFile/pose';
import type { Skeleton } from '../../src/scenes/three/fromFile/skeleton';
import { selectionAt } from './editorEdit';
import { pairScales, type PairSizes } from './editorPairGeometry';
import { referencePoseRig } from './referenceBind';
import { dragKeyAt } from './editorTimeline';

export type Preset = 'Face up' | 'Face down' | 'Standing';
export const PRESETS: Preset[] = ['Face up', 'Face down', 'Standing'];
type SpaceTarget = Extract<Man['leftFoot']['target'], { kind: 'space' }>;

const planted = (target: Man['leftFoot']['target'] | undefined): target is SpaceTarget =>
  target?.kind === 'space' && target.up <= 0;

/** Calculate in named anatomy / ring space, not raw bone rotations. The preset is
 * explicitly posed (not loose) so straight limbs do not swing into the mat. */
export function presetMan(
  original: Man,
  man: Pick<Skeleton, 'height' | 'stood' | 'span'>,
  spread: number,
  category: string,
  preset: Preset,
  next?: Man
): Man {
  const height = man.height() / REFERENCE;
  const pitch = preset === 'Standing' ? 0 : preset === 'Face up' ? 270 : 90;
  const facing = original.facing;
  const q = stance(facing, pitch, 0);
  const pelvis = man.stood('pelvis');
  const rel = (bone: string) => turn(q, sub(man.stood(bone), pelvis));
  const corner = cornerX(category);
  const old = worldPoint(original.hips, corner, spread, height);
  const upright = pitch === 0;
  const point = (v: Vec): Man['hips'] => ({
    from: 'start',
    forward: v[0] / spread,
    up: Math.max(0, v[1] / height),
    right: v[2] / spread,
  });
  const spacePoint = (v: Vec): SpaceTarget => ({ kind: 'space', ...point(v) });
  const nextMan: Man = {
    ...structuredClone(original),
    pitch,
    roll: 0,
    chest: { bend: 0, side: 0, twist: 0 },
    head: { nod: 0, turn: 0 },
  };
  const sides = [
    { side: 'l', hand: 'leftHand', foot: 'leftFoot', lateral: -1 },
    { side: 'r', hand: 'rightHand', foot: 'rightFoot', lateral: 1 },
  ] as const;
  const restFoot = { l: rel('foot_l'), r: rel('foot_r') };
  const restThigh = { l: rel('thigh_l'), r: rel('thigh_r') };
  const ankleHeight = { l: man.stood('foot_l')[1], r: man.stood('foot_r')[1] };
  const legLength = {
    l: man.span('thigh_l', 'calf_l') + man.span('calf_l', 'foot_l'),
    r: man.span('thigh_r', 'calf_r') + man.span('calf_r', 'foot_r'),
  };
  const placed = new Map<string, { target: SpaceTarget; slides: 'no' | 'yes' }>();
  let hips: Vec;

  /** Put the hip midpoint over the ankle midpoint and solve the height for straight legs. */
  const straightHips = (footL: Vec, footR: Vec): Vec => {
    const ankle = {
      l: [footL[0], ankleHeight.l, footL[2]] as Vec,
      r: [footR[0], ankleHeight.r, footR[2]] as Vec,
    };
    const ankleMid: Vec = [(ankle.l[0] + ankle.r[0]) / 2, 0, (ankle.l[2] + ankle.r[2]) / 2];
    const thighMid: Vec = [(restThigh.l[0] + restThigh.r[0]) / 2, 0, (restThigh.l[2] + restThigh.r[2]) / 2];
    const rise = (side: 'l' | 'r') => {
      const a: Vec = [ankle[side][0] - ankleMid[0], 0, ankle[side][2] - ankleMid[2]];
      const d: Vec = [restThigh[side][0] - thighMid[0], 0, restThigh[side][2] - thighMid[2]];
      const flat = Math.hypot(a[0] - d[0], a[2] - d[2]);
      return Math.sqrt(Math.max(0, legLength[side] ** 2 - flat ** 2));
    };
    const y = (ankle.l[1] + rise('l') - restThigh.l[1] + ankle.r[1] + rise('r') - restThigh.r[1]) / 2;
    return [ankleMid[0] - thighMid[0], y, ankleMid[2] - thighMid[2]];
  };

  if (upright) {
    const own = { l: original.leftFoot.target, r: original.rightFoot.target };
    const after = { l: next?.leftFoot.target, r: next?.rightFoot.target };
    const fixed = {
      l: planted(own.l)
        ? { target: { ...own.l }, slides: original.leftFoot.slides }
        : planted(after.l)
          ? { target: { ...after.l }, slides: 'yes' as const }
          : null,
      r: planted(own.r)
        ? { target: { ...own.r }, slides: original.rightFoot.slides }
        : planted(after.r)
          ? { target: { ...after.r }, slides: 'yes' as const }
          : null,
    };
    if (!fixed.l && !fixed.r) {
      hips = [old[0], pelvis[1], old[2]];
      for (const { side, foot } of sides) {
        placed.set(foot, {
          target: spacePoint([hips[0] + restFoot[side][0], 0, hips[2] + restFoot[side][2]]),
          slides: 'yes',
        });
      }
    } else {
      const world: Record<'l' | 'r', Vec> = {
        l: fixed.l ? worldPoint(fixed.l.target, corner, spread, height) : [0, 0, 0],
        r: fixed.r ? worldPoint(fixed.r.target, corner, spread, height) : [0, 0, 0],
      };
      if (!fixed.l) {
        world.l = [world.r[0] + restFoot.l[0] - restFoot.r[0], 0, world.r[2] + restFoot.l[2] - restFoot.r[2]];
        fixed.l = { target: spacePoint(world.l), slides: 'yes' };
      }
      if (!fixed.r) {
        world.r = [world.l[0] + restFoot.r[0] - restFoot.l[0], 0, world.l[2] + restFoot.r[2] - restFoot.l[2]];
        fixed.r = { target: spacePoint(world.r), slides: 'yes' };
      }
      hips = straightHips(world.l, world.r);
      placed.set('leftFoot', { target: fixed.l.target, slides: fixed.l.slides });
      placed.set('rightFoot', { target: fixed.r.target, slides: fixed.r.slides });
    }
  } else {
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
    hips = [old[0], Math.max(0.04 * height, -lowest), old[2]];
  }

  for (const { side, hand, foot, lateral } of sides) {
    const arm = man.span('upperarm_' + side, 'lowerarm_' + side) + man.span('lowerarm_' + side, 'hand_' + side);
    const along = (out: number) => turn(q, unit([0, -1, lateral * out]));
    const armGoal = add(
      add(hips, rel('upperarm_' + side)),
      scale(along(0.35), arm + 0.6 * man.span('hand_' + side, 'middle_01_' + side))
    );
    nextMan[hand] = {
      target: spacePoint(armGoal),
      shape: 'open',
      palm: { forward: 0, up: 0, right: -lateral },
      elbow: { forward: 0, up: 0, right: lateral },
    };
    let footPlace = placed.get(foot);
    if (!footPlace) {
      const legGoal = add(add(hips, rel('thigh_' + side)), scale(along(0.04), legLength[side]));
      footPlace = {
        target: spacePoint([legGoal[0], Math.max(0.04 * height, legGoal[1]), legGoal[2]]),
        slides: 'yes',
      };
    }
    nextMan[foot] = {
      target: footPlace.target,
      touches: 'sole',
      slides: footPlace.slides,
      knee: { forward: 1, up: 0, right: 0 },
    };
  }
  nextMan.hips = point(hips);
  return nextMan;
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
  const added = dragKeyAt(doc, result, seconds, scales, sizes);
  const next = structuredClone(added.move);
  const selected = { result: result.id, pose: added.key, who, handle: 'hips' as const, sizes, pairingOnly };
  const source = selectionAt(added.move, selected);
  const at = source.result.poses.findIndex((p) => p.id === source.pose.id);
  const after = source.result.poses[at + 1];
  const afterFor = (pair: readonly [Size, Size]) =>
    after ? manFor(added.move, source.result, after, who, pair[0], pair[1]) : undefined;
  const updated = presetMan(source.man, men[who], (scales[0] + scales[1]) / 2, doc.category, preset, afterFor(sizes));
  const { pose } = selectionAt(next, selected);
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
    // A common edit applies the same desired pose across all nine pairings. The actor's
    // measured bind geometry is available only for his current class; other classes
    // use the canonical model-free reference skeleton. Never reuse another actor's anatomy.
    pose[who] = updated;
    const actor = who === 'attacker' ? 0 : 1;
    next.sizeOverrides = next.sizeOverrides.filter(
      (o) => !(o.result === result.id && o.pose === pose.id && o.who === who)
    );
    for (const attackerSize of SIZES)
      for (const defenderSize of SIZES) {
        const pair: PairSizes = [attackerSize, defenderSize];
        const original = manFor(added.move, source.result, source.pose, who, attackerSize, defenderSize);
        const [a, d] = pairScales(scales, sizes, pair);
        const rig = pair[actor] === sizes[actor] ? men[who] : referencePoseRig(actor === 0 ? a : d);
        const variant = presetMan(original, rig, (a + d) / 2, doc.category, preset, afterFor(pair));
        if (JSON.stringify(variant) !== JSON.stringify(updated))
          next.sizeOverrides.push({
            result: result.id,
            pose: pose.id,
            who,
            attackerSize,
            defenderSize,
            man: variant,
          });
      }
  }
  next.status = 'draft';
  return { move: next, key: added.key, seconds: added.seconds };
}
