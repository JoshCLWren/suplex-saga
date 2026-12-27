// What people owe and hold against each other: feeling, promises and pacts.
import type { TitleTier } from './match';

export interface RevengePact {
  targetStableId: string;
  targetStableName: string;
  targetWrestlerId: string;
  targetWrestlerName: string;
  matchesLeft: number; // Must fulfill within this many matches or they betray you!
}

export type WrestlerPromiseType = 'revenge' | 'recover_title' | 'protect_teammate' | 'jail_escape' | 'win_match_type';

export interface WrestlerPromise {
  id: string;
  type: WrestlerPromiseType;
  requesterId: string;
  targetWrestlerId?: string;
  targetWrestlerName?: string;
  targetStableId?: string;
  targetStableName?: string;
  titleTier?: TitleTier;
  requiredMatchType?: 'hardcore' | 'steel_cage' | 'street_fight' | 'tag' | 'trios';
  reason: string;
  criteriaText: string;
  matchesLeft: number;
  failureConsequence: string;
}

export interface PairRelationship {
  idA: string;
  idB: string;
  affinity: number; // -100..100 (trust / friendship vs hatred)
  chemistry: number; // 0..100 (shared ring & training synergy)
  matchesWonTogether: number;
  trainingSessionsTogether: number;
  savesAndDefenses: number;
  overworldAssists: number;
  promisesKept: number;
  betrayals: number;
  conflicts: number;
  grudgeLevel: number; // 0..100
  lastNote?: string;
}
