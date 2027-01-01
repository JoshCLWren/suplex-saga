// Matches, the belts fought for and the stables that fight.
import type { WrestlerAppearance } from './appearance';
import type { ArenaKey, VenueId } from './places';
import type { WrestlingStyle } from './wrestler';

export type AreaMatchType = 'street_fight' | 'cellblock_brawl' | 'vault_heist' | 'supermarket_brawl';

export type MatchFormat = '1v1' | 'tag' | 'trios' | 'survivor' | 'handicap_1v2' | 'handicap_2v3';

export type TitleTier = 'singles' | 'tag' | 'trios';

export type TitleShotRoute = 'popularity' | 'bribe' | 'gauntlet';

export interface ChampionshipReignRecord {
  holderIds: string[];
  holderNames: string[];
  stableName: string;
  wonAtMatch: number;
  lostAtMatch?: number;
  defenses: number;
  venueName: string;
  howChanged: string;
}

export interface ChampionshipBelt {
  id: string;
  tier: TitleTier;
  name: string;
  division: string;
  venueId: VenueId;
  venueName: string;
  holderIds: string[];
  reignStartMatch: number;
  defenses: number;
  history: ChampionshipReignRecord[];
}

export interface RivalUnitDef {
  id: string;
  name: string;
  title: string;
  styles?: WrestlingStyle[];
  spriteKey: string;
  nativeFacing: 'right' | 'left';
  heightScale: number;
  tint?: number;
  appearance: WrestlerAppearance;
  maxHp: number;
  maxSta: number;
  strike: number;
  grapple: number;
  def: number;
  spd: number;
  signatureName: string;
  signatureIsHold?: boolean;
}

export interface RivalStable {
  id: string;
  name: string;
  rankPoints: number;
  wins: number;
  losses: number;
  memberIds: string[]; // IDs from 64-wrestler pool
  managerId?: string | null;
  accentColor: string;
  titlesHeld: TitleTier[];
}

export interface MatchDef {
  id: string;
  venueId: VenueId;
  /** Explicit: legacy gym singles also use the indie house rules, but are not road shows. */
  roadDebut?: true;
  venueName: string;
  bgKey: ArenaKey;
  bgmKey: string;
  name: string;
  format: MatchFormat;
  formatLabel: string;
  activeSlots: number; // default active slots per side
  playerSlots?: number; // explicit player active slots (for handicap matches)
  rivalSlots?: number; // explicit rival active slots (for handicap matches)
  minPartySize: number;
  recommendedLevel: number;
  rewardCash: number;
  rewardXp: number;
  /** A deterministic coach challenge, not a career match. */
  practice?: { challengeId: string; interval: number };
  isChampionship?: boolean;
  isGauntlet?: boolean;
  /** Everybody starts in the ring. Set together with isGauntlet, which makes it over the top only. */
  isRoyal?: boolean;
  isElimination?: boolean; // every rival must be beaten; all other team matches end on one fall
  isDoubleCross?: boolean;
  isSteelCage?: boolean;
  isHardcore?: boolean;
  areaMatchType?: AreaMatchType;
  isJailBreak?: boolean;
  isJailbreakRiot?: boolean;
  jailbreakTargetId?: string;
  jailbreakTargetIsStablemate?: boolean;
  turncoatId?: string;
  recruitOnWinId?: string; // Wrestler who joins your stable if you beat them in this match
  titleTier?: TitleTier;
  rivalStableId?: string;
  rivalStableName?: string;
  description: string;
  rivals: RivalUnitDef[];
}
