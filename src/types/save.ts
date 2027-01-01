// Everything a career keeps between visits.
import type { WrestlerAppearance } from './appearance';
import type { PairRelationship } from './bonds';
import type { DualGoalOffer } from './goals';
import type { InventoryState, OwnedWeapon } from './items';
import type { JailSentenceState } from './jail';
import type { ChampionshipBelt, RivalStable, TitleShotRoute, TitleTier } from './match';
import type { OverworldRoomId } from './places';
import type { WrestlerState, WrestlerTemplate } from './wrestler';

export interface SaveData {
  schemaVersion: number;
  /** The first playable gym/arena career, stored apart from the unfinished wider world. */
  gym?: boolean;
  /** First road result plus the frozen Chapter 2 card; a loss/reload never rerolls it. */
  roadDebut?: { stable: string; won: boolean; card?: string[]; completed?: string[] };
  /** Player head-to-head wins, independent of simulated NPC records. */
  gymDefeatedStableIds?: string[];
  /** Player bout IDs that already advanced the off-screen gym round. */
  gymSimulatedAfterMatchIds?: string[];
  /** Latest off-screen round outcomes, shown in the standings disclosure. */
  gymRecentRivalResults?: string[];
  draftCompleted: boolean;
  stableName: string;
  /** The 3D character each wrestler is, in roster order. */
  cast: string[];
  hero: WrestlerTemplate | null; // the wrestler the player created; null on saves from before that
  cash: number;
  wins: number;
  losses: number;
  trainingCount: number;
  /** Count of completed player bouts when the first-gym conditioning drill was last used. */
  gymDrillAtMatch?: number;
  /** Temporary conditioning max-stamina bonus for the next settled gym match only. */
  gymConditioning?: { match: number; stamina: number };
  popularity: number; // 0..100+
  morality: number; // derived net (faceMeter - heelMeter) for backward compatibility
  faceMeter: number; // 0..100 separate Babyface / Honor meter (starts neutral 0)
  heelMeter: number; // 0..100 separate Heel / Rule-Breaker heat meter (starts neutral 0)
  maxRosterSize: number; // starts at 4, upgradeable via Goals up to 6
  salaryMultiplier: number; // starts at 1.0, upgradeable via Goals
  activeGoalOffer: DualGoalOffer | null;
  grudges: import('../systems/feud').Grudge[]; // booked after street scuffles
  savings?: number; // left with the bank teller, safe from muggings and bail
  loan?: { owed: number; dueAt: number }; // owed to the loan shark, due once your wins and losses reach dueAt
  goalsCompleted: number;
  playerRankPoints: number;
  champion: boolean; // true if holding any championship
  titles: Record<TitleTier, boolean>;
  titleShots: Record<TitleTier, boolean>; // unlocked via bribe or popularity
  /** How each booked shot was earned. Shots booked before this was recorded have no entry. */
  titleShotRoutes: Partial<Record<TitleTier, TitleShotRoute>>;
  battleRoyalAvailable: boolean; // randomly triggered 20-man Gauntlet event
  pendingDoubleCrossId: string | null; // low-loyalty or betrayed stablemate challenging you!
  pendingBetrayalReason: string | null; // reason for double-cross (e.g., broken revenge promise)
  protectionMatches: number; // hired security/bodyguards reducing/blocking champion ambushes
  rosterIds: string[]; // ordered: lead first, up to maxRosterSize
  dojoScoutIds: string[]; // 3 current free agents roving in the dojo
  jailedWrestlerIds: string[]; // 3-4 wrestlers locked in County Jail awaiting bail
  jailedRosterIds: string[]; // your own stablemates currently locked in County Jail
  inJail: boolean; // true when player was arrested or after a failed riot
  jailSentence: JailSentenceState | null; // active Fibonacci sentence & cellmate state
  jailOffenses: Record<string, number>; // per-wrestler offense count for Fibonacci scaling
  /** What you have already done to the guard, since the last arrest. */
  guard: { signed: boolean; insulted: boolean };
  /** True while the cops are chasing you after a jailbreak (#148). */
  manhunt?: boolean;
  wantedLevel: number; // 0..5 police heat / wanted stars from jailbreak riots and heists
  currentRoom: OverworldRoomId;
  wrestlers: Record<string, WrestlerState>;
  customAppearances: Record<string, WrestlerAppearance>;
  rivalStables: RivalStable[];
  recentNews: string[];
  completedMatches: string[];
  inventory: InventoryState;
  weapons: OwnedWeapon[];
  equippedWeaponUid: string | null;
  playerPos: { x: number; y: number };
  // Closet & Team Theme
  teamColorId: string;
  teamOutfitId: string;
  unlockedColors: string[];
  unlockedOutfits: string[];
  purchasedClosetUpgrades: string[];
  // Managers
  activeManagerId: string | null;
  hiredManagerIds: string[];
  // Rule Breaker / Cheating
  ruleBreakerXp: number;
  ruleBreakerLevel: number;
  cheatCount: number;
  // Persistent World Systems (v4)
  relationships: Record<string, PairRelationship>;
  championships: Record<TitleTier, ChampionshipBelt>;
  selectedSpotterId: string | null;
  disgruntledApproachId: string | null;
  totalWorldMatches: number;
  /** The match count when a loud fan last got his contest. */
  fanContestAtMatch?: number;
  /** A stable's pitch waiting to be heard, after its man ran in for you. */
  pitch?: { stableId: string; wrestlerId: string };
  /** The stable you shook hands with, good until your wins and losses reach `until`. */
  alliance?: { stableId: string; until: number };
}
