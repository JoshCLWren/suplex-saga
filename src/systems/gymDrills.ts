import type { SaveData } from '../types';

// The existing Ring Drills result, shared with its old training screen and current gym lobby.
export const RING_DRILL_REWARD = Object.freeze({ staGain: 6, hpGain: 10, cashEarned: 16 });

/** Only player settlements increment wins/losses (not booking, rest, reload or simulated rivals). */
export function gymMatchCount(data: Pick<SaveData, 'wins' | 'losses'>): number {
  return data.wins + data.losses;
}

/** A new/older gym save starts available. Missed intervals cannot be banked. */
export function canRunGymDrill(data: SaveData, id: string): boolean {
  return (
    Boolean(data.gym && data.rosterIds[0] === id && data.wrestlers[id]) &&
    (data.gymDrillAtMatch ?? -1) < gymMatchCount(data)
  );
}
