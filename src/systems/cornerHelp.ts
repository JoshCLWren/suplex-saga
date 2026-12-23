import type { InventoryState, MatchDef } from '../types';

/** What a manager can hand over during a match, and what it does. */
export const CORNER = {
  shakeHealth: 85,
  boltStamina: 55,
  saltsHealthRatio: 0.55,
  saltsStamina: 40,
  /** A rival's manager helps once a match, and not before the match has got going. */
  rivalFromTurn: 4,
  rivalHurtBelow: 0.4,
  rivalTiredBelow: 0.3,
  rivalChance: 0.4,
} as const;

export type CornerItem = keyof InventoryState;

/** Why nobody can hand your man anything right now, or null when a manager is there to do it. */
export function noCornerHelp(match: Pick<MatchDef, 'areaMatchType'>, managerId: string | null | undefined): string | null {
  if (match.areaMatchType) return 'Your manager is not here';
  if (!managerId) return 'Hire a manager to hand it to you';
  return null;
}

/** What a rival's manager passes him, if he needs anything. */
export function rivalWants(man: { hp: number; maxHp: number; sta: number; maxSta: number }): 'protein_shake' | 'electrolyte' | null {
  if (man.hp / man.maxHp < CORNER.rivalHurtBelow) return 'protein_shake';
  if (man.sta / man.maxSta < CORNER.rivalTiredBelow) return 'electrolyte';
  return null;
}
