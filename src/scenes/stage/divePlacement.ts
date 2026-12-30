import type { Move, Result } from '../../data/moveFile/move';
import { ringAt } from '../three/fromFile/limbs';
import { cornerX } from '../three/fromFile/pose';
import { MATCH_STAGE_TURN } from '../three/matchAngle';
import type { RingGeometry } from './types';
import { clamp, smooth } from './types';

export function divePlacement(
  move: Move,
  result: Result,
  ring: RingGeometry,
  direction: 1 | -1,
  metresToPixels: number,
  defenderX: number,
  defenderLocalX: number,
  floorY: number
) {
  const origin = defenderX - direction * defenderLocalX * metresToPixels;
  const postX = direction === 1 ? ring.postLeft : ring.postRight;
  const pad = ringAt('top_turnbuckle', cornerX(move.category));
  const localX = (postX - origin) / (direction * metresToPixels) - pad[0] * Math.cos(MATCH_STAGE_TURN);
  const localY = (floorY - ring.postY) / metresToPixels - pad[1];
  const release = result.poses.find((pose) => pose.attacker.hips.from !== 'corner')?.seconds ?? 0;
  const impact = result.poses.find((pose) => pose.id === result.impact?.pose)?.seconds ?? release;
  // Hold the placement on the pad. Blend out during flight so the authored impact
  // and recovery stay relative to the defender.
  return {
    origin,
    postX,
    postY: ring.postY,
    cameraX: localX / 2,
    at(ms: number): readonly [number, number] {
      const duration = Math.max(0.001, impact - release);
      const remaining = 1 - smooth(clamp((ms / 1000 - release) / duration, 0, 1));
      return [localX * remaining, localY * remaining];
    },
  };
}
