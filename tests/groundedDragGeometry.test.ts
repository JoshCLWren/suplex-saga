import { expect, test } from 'vitest';
import { physicalModel } from '../tools/moves/physicalModel';
import { bodyCapsules } from '../src/scenes/three/fromFile/capsules';
import { filePlayback } from '../src/scenes/three/fromFile/matchPlayback';
import { samplePairEnvelope } from '../src/scenes/three/pairBounds';
import { MATCH_STAGE_TURN } from '../src/scenes/three/matchAngle';
import { groundedDragPlan } from '../src/scenes/battle/groundedDrag';
import { groundedDragFile } from '../src/scenes/battle/groundedDragFile';
import { groundedEgressFits } from '../src/scenes/stage/groundedTravel';
import { ARENA_RING_BOUNDS, stageRingGeometry } from '../src/scenes/battle/ringGeometry';
import type { CombatUnit } from '../src/scenes/battle/types';

test('actual Preecha/Haoran paired drag withdraws grounded receiver from opposite near-corners', async () => {
  const [a, b] = await Promise.all([physicalModel('preecha-rattanakul'), physicalModel('haoran-deng')]);
  const mat = { left: 283.375, right: 740.625, top: 301.25, bottom: 394 };
  const bounds = ARENA_RING_BOUNDS.arena_indie;
  const width = (mat.right - mat.left) / (bounds.matRight - bounds.matLeft);
  const height = (mat.bottom - mat.top) / (bounds.matBottom - bounds.matTop);
  const ring = stageRingGeometry(
    mat,
    bounds,
    { left: mat.left - width * bounds.matLeft, top: mat.top - height * bounds.matTop, width, height },
    true,
    true
  );
  const metre = 119.07695878181562;
  for (const dir of [-1, 1] as const) {
    const floor = ring.nativeDepth!.floor(-dir * (ring.nativeDepth!.halfZ - 0.24));
    const span = ring.interiorAt!(floor);
    const x = dir === -1 ? span[0] + 0.75 * metre : span[1] - 0.75 * metre;
    const actor = {
      spatialContinuity: true,
      stance: 'up',
      unitScale: (metre * 1.85) / 118,
      sprite: { x: x - dir * 1.3 * metre, y: floor, flipX: dir === -1 },
    } as CombatUnit;
    const target = { spatialContinuity: true, stance: 'down', sprite: { x, y: floor, flipX: dir === 1 } } as CombatUnit;
    const plan = groundedDragPlan(actor, target, ring)!;
    expect(plan.direction).toBe(dir);
    const file = groundedDragFile(plan.travel, plan.yaw, false);
    const playback = filePlayback({ attacker: a.skeleton, defender: b.skeleton }, file, file.results[0]);
    const initial = playback.draw(0).b;
    const origin =
      x - dir * (Math.cos(MATCH_STAGE_TURN) * initial[0] + Math.sin(MATCH_STAGE_TURN) * initial[2]) * metre;
    const times = new Set([0, playback.length, ...file.results[0].poses.map((p) => p.seconds * 1000)]);
    for (let ms = 0; ms < playback.length; ms += 1000 / 30) times.add(ms);
    const frames = [...times]
      .sort((a, b) => a - b)
      .map((ms) => {
        playback.draw(ms);
        const ac = bodyCapsules('attacker', a.skeleton, a.profile.radii);
        const bc = bodyCapsules('defender', b.skeleton, b.profile.radii);
        return {
          ms,
          actor: samplePairEnvelope(0, [], () => ac)!,
          target: samplePairEnvelope(0, [], () => bc)!,
          pair: samplePairEnvelope(0, [], () => [...ac, ...bc])!,
        };
      });
    expect(groundedEgressFits(frames, origin, floor, metre, dir, ring), `direction ${dir}`).toBe(true);
  }
}, 30000);
