// After a friendly run-in, that stable makes its pitch: shake on it, or say no and risk an enemy (#173).
import { WRESTLER_TEMPLATES } from '../data/roster';
import type { SaveData } from '../types';
import { getOrCreateRelationship } from './relationships';

/** The terms of the deal, kept here so they are easy to change. */
export const PITCH = { matches: 3, grudgeChance: 0.5, grudge: 25 } as const;

const bouts = (data: SaveData): number => data.wins + data.losses;

/** True while you have shaken hands with this stable and your matches with them are not used up. */
export const alliedWith = (data: SaveData, stableId: string): boolean => {
  const { alliance } = data;
  return !!alliance && alliance.stableId === stableId && bouts(data) < alliance.until;
};

/** Kept until his man finds you on the map. A stable you already shook with has nothing new to say. */
export function queuePitch(data: SaveData, stableId: string, wrestlerId: string): void {
  if (!alliedWith(data, stableId)) data.pitch = { stableId, wrestlerId };
}

/** The pitch waiting to be heard. A man who is away keeps it for later; one who left the stable drops it. */
export function pitchToMake(data: SaveData, isAway: (id: string) => boolean) {
  const { pitch } = data;
  if (!pitch || data.inJail) return null;
  const stable = data.rivalStables.find((s) => s.id === pitch.stableId);
  if (!stable?.memberIds.includes(pitch.wrestlerId) || !WRESTLER_TEMPLATES[pitch.wrestlerId]) {
    delete data.pitch;
    return null;
  }
  return isAway(pitch.wrestlerId) ? null : pitch;
}

const tell = (data: SaveData, news: string): void => {
  data.recentNews = [news, ...data.recentNews].slice(0, 6);
};

/** One alliance at a time: a new handshake replaces the last. */
export function shakeOnIt(data: SaveData): void {
  const stable = data.rivalStables.find((s) => s.id === data.pitch?.stableId);
  if (!stable) return;
  data.alliance = { stableId: stable.id, until: bouts(data) + PITCH.matches };
  delete data.pitch;
  tell(data, `${data.stableName} and ${stable.name} shook hands.`);
}

/** True when he takes it badly enough to remember. */
export function turnDown(data: SaveData, roll = Math.random()): boolean {
  const { pitch } = data;
  if (!pitch) return false;
  delete data.pitch;
  const captain = data.rosterIds[0];
  if (!captain || roll >= PITCH.grudgeChance) return false;
  const rel = getOrCreateRelationship(data, captain, pitch.wrestlerId);
  rel.grudgeLevel = Math.max(rel.grudgeLevel, PITCH.grudge);
  rel.lastNote = 'Turned down his stable';
  tell(data, `${WRESTLER_TEMPLATES[pitch.wrestlerId].name} won't forget that you turned him down.`);
  return true;
}
