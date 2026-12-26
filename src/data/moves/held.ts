import type { MoveKey } from './format';

/**
 * When a hold that stays on stops playing: at its crowd beat, where the hold is fully on, or shortly after first
 * contact if it has none. Stopping at contact froze the camel clutch half-way, kneeling, before he sat back.
 */
export function heldAt(keys: readonly MoveKey[], contact: number): number {
  const peak = keys.find((k) => k.fx === 'crowd');
  return peak ? peak.t : Math.min(contact + 200, keys[keys.length - 1].t);
}
