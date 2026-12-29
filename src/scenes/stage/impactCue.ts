import type { Result } from '../../data/moveFile/move';
import type { Outcome } from './types';

export type MoveSound = NonNullable<Result['impact']>['sound'];
type Sfx = 'sfx_hit' | 'sfx_slam' | 'sfx_timing_miss';

export interface ImpactAudio {
  key: Sfx;
  options?: { volume?: number; rate?: number };
}

/** No rope/whoosh clips are bundled. Use the existing muted thump and miss cue,
 * rather than pretending there is a separate asset. Preserve legacy audio otherwise. */
export function impactAudio(cue: MoveSound | undefined, legacy: Sfx): ImpactAudio {
  switch (cue) {
    case 'slam':
      return { key: 'sfx_slam' };
    case 'hit':
      return { key: 'sfx_hit' };
    case 'rope':
      return { key: 'sfx_hit', options: { volume: 0.55, rate: 0.8 } };
    case 'whoosh':
      return { key: 'sfx_timing_miss' };
    default:
      return { key: legacy };
  }
}

/** Freeze/repeated frames cannot fire another impact. An authored miss or block can
 * make its own sound but never walks through the damage-bearing land callback. */
export function fireImpact(
  clock: { landed: boolean; clip: number; impact: number },
  outcome: Outcome,
  cue: MoveSound | undefined,
  land: (cue?: MoveSound) => void,
  whiff?: (cue?: MoveSound) => void
): void {
  if (clock.landed || clock.clip < clock.impact) return;
  clock.landed = true;
  if (outcome === 'land') land(cue);
  else whiff?.(cue);
}
