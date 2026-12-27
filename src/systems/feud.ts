// A street fight with a wrestler is a short scuffle that gets broken up, then a booked grudge match (#172).
import type { SaveData } from '../types';
import { recordConflict } from './relationships';

/** Blows the two of them trade, either way, before somebody pulls them apart. */
export const SCUFFLE_BLOWS = 4;
/** What a booked grudge adds to the bad blood between him and your captain. */
const GRUDGE_HEAT = 20;

export interface Grudge {
  wrestlerId: string;
  stableId: string | null;
}

/** Books the grudge match. False when one with him is already on the card. */
export function bookGrudge(data: SaveData, wrestlerId: string, stableId: string | null): boolean {
  if (data.grudges.some((g) => g.wrestlerId === wrestlerId)) return false;
  data.grudges.push({ wrestlerId, stableId });
  const captain = data.rosterIds[0];
  if (captain && captain !== wrestlerId) recordConflict(data, captain, wrestlerId, GRUDGE_HEAT, 'Street scuffle');
  return true;
}

/** Any match against him settles it, however it was booked and whoever won. */
export function settleGrudges(data: SaveData, rivals: ReadonlyArray<{ id: string }>): void {
  data.grudges = data.grudges.filter((g) => !rivals.some((r) => r.id === g.wrestlerId));
}

export function cleanGrudges(raw: unknown): Grudge[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((g) => typeof g?.wrestlerId === 'string')
    .map((g) => ({ wrestlerId: g.wrestlerId, stableId: typeof g.stableId === 'string' ? g.stableId : null }));
}
