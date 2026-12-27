// The chase after a jailbreak (#148): who is after you, where, and what ends it. The map draws it.
import type { OverworldRoomId, SaveData } from '../types';

/** The rooms the cops come into. Anywhere else indoors they wait for you to step back out. */
export const CHASE_ROOMS: readonly OverworldRoomId[] = ['jail', 'streets'];
export const MANHUNT = {
  /** Slower than your 265, so a clear run gets away. */
  speed: 190,
  /** They have to notice you before they run. */
  noticeSeconds: 0.9,
  reach: 44,
};

export function startManhunt(data: SaveData): void {
  data.manhunt = true;
}

/** Calls the chase off if something has ended it: home safe, locked up, or the warrant paid. */
export function settleManhunt(data: SaveData, room: OverworldRoomId): 'home' | 'off' | null {
  if (!data.manhunt) return null;
  const home = room === 'dojo';
  if (!home && !data.inJail && data.wantedLevel > 0) return null;
  data.manhunt = false;
  return home && !data.inJail ? 'home' : 'off';
}

/** One stride of a cop toward you, and whether he has you. */
export function chaseStep(
  cop: { x: number; y: number },
  you: { x: number; y: number },
  stride: number,
  reach: number
): { x: number; y: number; caught: boolean } {
  const dx = you.x - cop.x;
  const dy = you.y - cop.y;
  const dist = Math.hypot(dx, dy);
  const step = Math.min(stride, dist);
  const x = dist > 0 ? cop.x + (dx / dist) * step : cop.x;
  const y = dist > 0 ? cop.y + (dy / dist) * step : cop.y;
  return { x, y, caught: dist - step <= reach };
}
