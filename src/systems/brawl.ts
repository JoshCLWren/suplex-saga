import type { SaveData } from '../types';
import { clamp, getOrCreateRelationship, recordConflict } from './relationships';

/** Fights outside the ring. Every number a street brawl uses lives here. */
export const BRAWL = {
  /** A hit staggers a man this long... */
  staggerSeconds: 0.28,
  /** ...and then he is braced for this long: he takes the hit, stands his ground and swings back. */
  bracedSeconds: 1.1,
  /** A braced man answers a punch this quickly. */
  counterSeconds: 0.18,
  /** How long a punch stays on screen. */
  swingSeconds: 0.24,
  npcBaseDamage: 9,
  npcStrikeShare: 0.35,
  weaponBrutalityDamage: 3,
  /** A stablemate you hit gives you this many back, then calls it even. */
  stablemateGetsBack: 2,
  /** You are flat on your back this long after losing a brawl. */
  floorSeconds: 3.2,
  robbed: 25,
  /** You get up with this share of your health. */
  wakeHealth: 0.5,
} as const;

const BLOW = {
  severity: 6,
  loyaltyLostByVictim: 15,
  loyaltyLostByWitness: 4,
  friendsTakeItPersonally: 3,
} as const;

/** Nobody throws hands in the jail: the police are right there. Booked matches there still happen. */
/** Nobody throws hands in the jail or the bank: bank customers wait in line (owner, December 26). */
export function fightsAllowed(room: string): boolean {
  return room !== 'jail' && room !== 'bank';
}

export function npcBlowDamage(strike: number, brutality = 0): number {
  return Math.round(BRAWL.npcBaseDamage + strike * BRAWL.npcStrikeShare + brutality * BRAWL.weaponBrutalityDamage);
}

export interface BlowResult {
  sameStable: boolean;
  /** Stablemates whose loyalty dropped, victim first. */
  loyaltyLost: string[];
}

/**
 * One man hits another, on purpose or by accident. It counts the same whoever threw it: the two of them
 * remember it, a stablemate loses loyalty and so does the crew that hears about it, and a rival's friends
 * take it personally.
 */
export function recordBlow(data: SaveData, attackerId: string, victimId: string, where: string): BlowResult {
  const attacker = data.wrestlers[attackerId];
  const victim = data.wrestlers[victimId];
  if (!attacker || !victim || attackerId === victimId) return { sameStable: false, loyaltyLost: [] };
  const sameStable = victim.stableId !== null && victim.stableId === attacker.stableId;
  recordConflict(data, attackerId, victimId, BLOW.severity, sameStable ? `Hit his own stablemate (${where})` : `Brawled (${where})`);
  const loyaltyLost: string[] = [];
  const crew = victim.stableId === null
    ? []
    : Object.values(data.wrestlers).filter((w) => w.stableId === victim.stableId && w.id !== victimId && w.id !== attackerId);
  if (sameStable) {
    victim.loyalty = clamp(victim.loyalty - BLOW.loyaltyLostByVictim, 0, 100);
    loyaltyLost.push(victimId);
  }
  for (const w of crew) {
    const rel = getOrCreateRelationship(data, attackerId, w.id);
    rel.affinity = clamp(rel.affinity - BLOW.friendsTakeItPersonally, -100, 100);
    if (sameStable) {
      w.loyalty = clamp(w.loyalty - BLOW.loyaltyLostByWitness, 0, 100);
      loyaltyLost.push(w.id);
    }
  }
  return { sameStable, loyaltyLost };
}
