import { nativeExitDepth } from './nativeExitDepth';
import type { Move, Result } from '../../data/moveFile/move';
import type { PairScene } from '../three/pairRenderer';
import type { PairEnvelope } from '../three/pairBounds';
import { stagePixelsPerMetre } from '../three/modelScale';
import { authoredPlacementRequired } from './nativePreparation';
import { divePlacement } from './divePlacement';
import { entryDirection, fitLiveEntry } from './nativeEntry';
import { fitNativePlacement } from './nativeRingFit';
import { groundedEgressFits } from './groundedTravel';
import type { Leg } from './nativeRun';
import { clamp, type PlayOptions, type RingGeometry } from './types';

const A_AT = -0.3;
const B_AT = 0.53;
const EDGE = 0.9;
const WALK_MS_PER_METRE = 230;
const RUN_MS_PER_METRE = 150;

/** Resolve the complete native entry once, without shifting a downed wrestler. */
export function planNativePlacement(
  o: PlayOptions,
  ring: RingGeometry,
  scene: PairScene,
  file: Move | undefined,
  result: Result | undefined,
  preparedBounds?: PairEnvelope
) {
  const a = o.attacker.sprite;
  const t = o.target.sprite;
  if (!a || !t) return undefined;
  const fallbackDir = o.attacker.team === 'player' ? 1 : -1;
  const metre = stagePixelsPerMetre(o.attacker.unitScale);
  const baseFloor = o.target.homeY;
  const continuous = Boolean(o.attacker.spatialContinuity && o.target.spatialContinuity);
  const liveEntry = continuous && authoredPlacementRequired(o, ring);
  let floor = continuous && o.target.stance !== 'top' ? t.y : baseFloor;
  const initial: ReturnType<PairScene['draw']> = scene.file ? scene.draw(0) : { a: A_AT, b: B_AT, up: { a: 1, b: 1 } };
  const actorA = { x: a.x, y: a.y, stance: o.attacker.stance };
  const actorB = { x: t.x, y: t.y, stance: o.target.stance };
  const dir =
    o.groundedTravel?.direction ?? (liveEntry ? entryDirection(actorA, actorB, initial, fallbackDir) : fallbackDir);
  const dive =
    file && result && o.move.group === 'diving' && result.poses[0]?.attacker.hips.from === 'corner'
      ? divePlacement(file, result, ring, dir, metre, t.x, initial.b, floor)
      : undefined;
  const preferred = t.x - dir * initial.b * metre;
  // A named explicit egress stays anchored at entry and validates its actual sampled route.
  const travelRequested = Boolean(o.groundedTravel);
  const frames =
    travelRequested && o.internalFile && liveEntry && actorA.stance === 'up' && actorB.stance === 'down'
      ? scene.placementFrames?.()
      : undefined;
  const groundedTravel =
    frames && initial.depth && groundedEgressFits(frames, preferred, floor, metre, dir, ring)
      ? { ring, initialDepth: initial.depth.b }
      : undefined;
  if (travelRequested && !groundedTravel) return undefined;
  const envelope =
    !travelRequested && !dive && authoredPlacementRequired(o, ring)
      ? (preparedBounds ?? scene.placementBounds?.())
      : undefined;
  const fitted = groundedTravel
    ? { origin: preferred, floor }
    : envelope &&
      (liveEntry
        ? fitLiveEntry(actorA, actorB, initial, metre, dir, ring, envelope)
        : fitNativePlacement(preferred, floor, metre, dir, ring, envelope));
  const anchored =
    !o.internalFile ||
    !fitted ||
    (Math.abs(fitted.origin + dir * initial.b * metre - t.x) < 0.001 && Math.abs(fitted.floor - t.y) < 0.001);
  if (((liveEntry || envelope) && !fitted) || !anchored) {
    return undefined;
  }
  floor = fitted?.floor ?? floor;
  const origin =
    dive?.origin ?? fitted?.origin ?? clamp(preferred, ring.left + EDGE * metre, ring.right - EDGE * metre);
  const start = origin + dir * initial.a * metre;
  const leg = (from: number, to: number, perMetre: number): Leg => ({
    from,
    to,
    ms: clamp((Math.abs(to - from) / metre) * perMetre, 1, 900),
  });
  let legs = dive ? [] : [leg(a.x, start, WALK_MS_PER_METRE)];
  if (!file && o.move.group === 'running') {
    // off the ropes behind him
    const rope =
      dir > 0 ? (ring.ropeAt?.(floor) ?? ring.left) : ring.left + ring.right - (ring.ropeAt?.(floor) ?? ring.left);
    legs = [leg(a.x, rope, RUN_MS_PER_METRE), leg(rope, start, RUN_MS_PER_METRE)];
  }
  const target = leg(t.x, origin + dir * initial.b * metre, WALK_MS_PER_METRE);
  if (fitted && legs[0]) legs[0].ms = Math.max(legs[0].ms, target.ms, Math.abs(floor - baseFloor) * 2);
  // Ground-to-ground moves and holds have independent placement contracts.
  // Only a typed corner exit that starts with a perched receiver and ends
  // with both on the mat uses the shared depth projection.
  const depthExitRequested =
    continuous &&
    ring.nativeDepth &&
    file?.category === 'toprope' &&
    actorB.stance === 'top' &&
    result &&
    scene.file?.held === undefined &&
    result.attackerEnds !== 'on_top_rope' &&
    result.defenderEnds !== 'on_top_rope';
  let exitDepth;
  if (depthExitRequested) {
    const end = scene.draw(scene.length);
    scene.draw(0);
    exitDepth = nativeExitDepth(ring, floor, metre, initial.depth, end.depth);
    if (!exitDepth) return;
  }
  return {
    exitDepth,
    continuous,
    liveEntry,
    metre,
    baseFloor,
    initial,
    dir,
    dive,
    envelope,
    fitted,
    origin,
    floor,
    legs,
    target,
    groundedTravel,
  };
}
