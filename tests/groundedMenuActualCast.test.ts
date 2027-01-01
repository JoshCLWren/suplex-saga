import { expect, test, vi } from 'vitest';
vi.mock('phaser', () => ({ default: {} }));
import { physicalModel } from '../tools/moves/physicalModel';
import { bodyCapsules } from '../src/scenes/three/fromFile/capsules';
import { filePlayback } from '../src/scenes/three/fromFile/matchPlayback';
import { samplePairEnvelope } from '../src/scenes/three/pairBounds';
import { MATCH_STAGE_TURN } from '../src/scenes/three/matchAngle';
import { NativePreparation, nativeFile } from '../src/scenes/stage/nativePreparation';
import { groundMoveSpace, groundPinSpace } from '../src/scenes/battle/groundedSpace';
import { ordinaryPinCandidates } from '../src/scenes/battle/pinCover';
import { matchFiles, matchSpec, resultOf } from '../src/data/moveFile/catalogue';
import { ARENA_RING_BOUNDS, stageRingGeometry } from '../src/scenes/battle/ringGeometry';
import type { CombatUnit } from '../src/scenes/battle/types';
import type { NativeRequest } from '../src/scenes/stage/nativePreparation';
import stomp from '../moves/stomp.json';
import elbow from '../moves/elbow_drop.json';
import leg from '../moves/leg_drop.json';

test('real Preecha/Haoran corner ground actions refuse before playback, same cached cast reopens at center', async () => {
  const [a, b] = await Promise.all([physicalModel('preecha-rattanakul'), physicalModel('haoran-deng')]);
  const mat = { left: 283.375, right: 740.625, top: 301.25, bottom: 394 };
  const bounds = ARENA_RING_BOUNDS.arena_indie;
  const width = (mat.right - mat.left) / (bounds.matRight - bounds.matLeft),
    height = (mat.bottom - mat.top) / (bounds.matBottom - bounds.matTop);
  const ring = stageRingGeometry(
    mat,
    bounds,
    { left: mat.left - width * bounds.matLeft, top: mat.top - height * bounds.matTop, width, height },
    true,
    true
  );
  const metre = 119.07695878181562;
  const floor = ring.nativeDepth!.floor(ring.nativeDepth!.halfZ - 0.24);
  const span = ring.interiorAt!(floor),
    x = span[0] + 0.75 * metre;
  const actor = {
    team: 'player',
    spatialContinuity: true,
    stance: 'up',
    outCold: false,
    unitScale: (metre * 1.85) / 118,
    homeY: floor,
    appearance: { model: 'preecha-rattanakul' },
    sprite: { x: x + 1.3 * metre, y: floor, flipX: true },
  } as CombatUnit;
  const target = {
    team: 'rival',
    spatialContinuity: true,
    stance: 'down',
    outCold: false,
    homeY: floor,
    appearance: { model: 'haoran-deng' },
    sprite: { x, y: floor, flipX: false },
    lieFace: 'up',
  } as CombatUnit;
  const files = [stomp, elbow, leg].map((raw) => {
    const r = matchFiles.put(raw);
    if (!r.ok) throw Error(r.problems.join('; '));
    return r.move;
  });
  let samples = 0;
  const prep = new NativePreparation(async (o) => {
    const file = nativeFile(o)!;
    const result = resultOf(file, o.outcome)!;
    const motion = filePlayback({ attacker: a.skeleton, defender: b.skeleton }, file, result, {
      attackerOutCold: o.attacker.outCold,
      defenderOutCold: o.target.outCold,
      defenderKnockout: o.defenderKnockout,
    });
    return {
      length: motion.length,
      draw: () => {
        throw Error('CPU geometry must not paint');
      },
      placementStart: () => {
        const { a, b } = motion.draw(0),
          cos = Math.cos(MATCH_STAGE_TURN),
          sin = Math.sin(MATCH_STAGE_TURN);
        return { a: cos * a[0] + sin * a[2], b: cos * b[0] + sin * b[2] };
      },
      placementBounds: () => {
        samples++;
        return samplePairEnvelope(
          motion.length,
          result.poses.map((p) => p.seconds * 1000),
          (ms) => {
            motion.draw(ms);
            return [
              ...bodyCapsules('attacker', a.skeleton, a.profile.radii),
              ...bodyCapsules('defender', b.skeleton, b.profile.radii),
            ];
          }
        );
      },
      dispose: () => {},
    };
  });
  const stage = {
    ring,
    groundSpace: (o: NativeRequest) => prep.verdict(o, ring),
    warmGroundSpace: (o: NativeRequest) => prep.warm(o, ring),
  };
  try {
    const requests: NativeRequest[] = [
      ...files.map((file) => ({
        attacker: actor,
        target,
        move: matchSpec(file),
        outcome: 'land' as const,
        fitRing: true,
      })),
      ...ordinaryPinCandidates(actor, target).map((file) => ({
        attacker: actor,
        target,
        move: matchSpec(file),
        internalFile: file,
        outcome: 'land' as const,
      })),
    ];
    await Promise.all(requests.map((o) => prep.warm(o, ring)));
    expect(samples).toBe(5);
    for (const file of files) expect(groundMoveSpace(stage, actor, target, matchSpec(file)), file.id).toBe('no-room');
    expect(groundPinSpace(stage, actor, target)).toBe('no-room');
    // Preserve the previously recorded drag destination (no movement by query).
    target.sprite!.x = 500.34214517462067;
    target.sprite!.y = 345.25391098530497;
    actor.sprite!.x = 592.2028880594295;
    actor.sprite!.y = 328.67558869981644;
    for (const file of files) expect(groundMoveSpace(stage, actor, target, matchSpec(file)), file.id).toBe('fits');
    expect(groundPinSpace(stage, actor, target)).toBe('fits');
    expect(samples).toBe(5);
    expect(target.sprite!.x).toBe(500.34214517462067);
  } finally {
    prep.dispose();
    for (const file of files) matchFiles.remove(file.id);
  }
}, 30000);
