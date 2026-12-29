// Constants, result shapes and the pure factories for a new save.
import {
  ALL_WRESTLER_LIST,
  createInitialRivalStables,
  generateRandomStableName,
  isOldStableName,
} from '../../data/roster';
import type { SaveData, TitleTier, WrestlerState } from '../../types';
import { applyCast, drawCast } from '../../data/openCast';
import { createInitialChampionships, syncLegacyTitleFlags } from '../championships';
import { buildAuthoritativeWrestlerState, ensureAll64WrestlersInitialized } from '../worldSimulation';

export const SAVE_KEY = 'suplex_saga_save_v2';

export const TITLE_BRIBE_COST: Record<TitleTier, number> = {
  singles: 200,
  tag: 350,
  trios: 500,
};

export const TITLE_POPULARITY_REQ: Record<TitleTier, number> = {
  singles: 35,
  tag: 65,
  trios: 95,
};

export function buildWrestlerState(id: string, isCaptain = false): WrestlerState {
  return buildAuthoritativeWrestlerState(id, {
    stableId: isCaptain ? 'player' : null,
    isCaptain,
  });
}

export function pickDojoScouts(excludeIds: Set<string>, count = 3): string[] {
  const candidates = ALL_WRESTLER_LIST.filter((w) => !excludeIds.has(w.id));
  const shuffled = [...candidates].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count).map((w) => w.id);
}

/** Rival stables named by the old word mixer ("VOLT CREW") get a normal name, everywhere the save mentions them. */
export function renameOldStables<T extends Partial<SaveData>>(save: T): T {
  const stables = Array.isArray(save.rivalStables) ? save.rivalStables : [];
  const taken = new Set<string>(stables.map((st) => st.name));
  let text = JSON.stringify(save);
  for (const st of stables) {
    if (!isOldStableName(st.name)) continue;
    text = text.split(`${st.name}`).join(generateRandomStableName(taken));
  }
  return JSON.parse(text) as T;
}

export function createDefaultSave(starterId = 'rocco', customStableName?: string): SaveData {
  // cast first, so everything built below already has their names
  const cast = drawCast();
  applyCast(cast);
  const stableName = customStableName || generateRandomStableName();
  const rivalStables = createInitialRivalStables(stableName, new Set([starterId]));
  const taken = new Set<string>([starterId]);
  rivalStables.forEach((s) => s.memberIds.forEach((id) => taken.add(id)));
  const dojoScoutIds = pickDojoScouts(taken, 3);
  dojoScoutIds.forEach((id) => taken.add(id));
  const jailedWrestlerIds = pickDojoScouts(taken, 3);
  const championships = createInitialChampionships(rivalStables, [starterId]);

  const save: SaveData = {
    schemaVersion: 4,
    draftCompleted: false,
    stableName,
    cast,
    hero: null,
    cash: 110,
    wins: 0,
    losses: 0,
    trainingCount: 0,
    popularity: 10,
    morality: 0,
    faceMeter: 0,
    heelMeter: 0,
    maxRosterSize: 4,
    salaryMultiplier: 1.0,
    activeGoalOffer: null,
    grudges: [],
    goalsCompleted: 0,
    playerRankPoints: 950,
    champion: false,
    titles: {
      singles: false,
      tag: false,
      trios: false,
    },
    titleShots: {
      singles: false,
      tag: false,
      trios: false,
    },
    titleShotRoutes: {},
    battleRoyalAvailable: false,
    pendingDoubleCrossId: null,
    pendingBetrayalReason: null,
    protectionMatches: 0,
    rosterIds: [starterId],
    dojoScoutIds,
    jailedWrestlerIds,
    jailedRosterIds: [],
    inJail: false,
    jailSentence: null,
    jailOffenses: {},
    guard: { signed: false, insulted: false },
    wantedLevel: 0,
    currentRoom: 'dojo',
    wrestlers: {
      [starterId]: buildWrestlerState(starterId, true),
    },
    customAppearances: {},
    rivalStables,
    recentNews: [`${stableName} enters the indie circuit! Explore Dojo, Streets, Jail, Bank & Grocery!`],
    completedMatches: [],
    inventory: {
      protein_shake: 2,
      electrolyte: 2,
      smelling_salts: 1,
      neck_brace: 1,
    },
    weapons: [],
    equippedWeaponUid: null,
    playerPos: { x: 480, y: 438 },
    teamColorId: 'matching',
    teamOutfitId: 'indie_street',
    unlockedColors: ['matching', 'mixed', 'crimson_gold'],
    unlockedOutfits: ['indie_street'],
    purchasedClosetUpgrades: [],
    activeManagerId: null,
    hiredManagerIds: [],
    ruleBreakerXp: 0,
    ruleBreakerLevel: 0,
    cheatCount: 0,
    relationships: {},
    championships,
    selectedSpotterId: null,
    disgruntledApproachId: null,
    totalWorldMatches: 0,
  };

  ensureAll64WrestlersInitialized(save);
  syncLegacyTitleFlags(save);
  return save;
}

export function xpForNextLevel(level: number): number {
  return 65 + (level - 1) * 55;
}

export interface RankingEntry {
  id: string;
  name: string;
  isPlayer: boolean;
  rank: number;
  rankPoints: number;
  wins: number;
  losses: number;
  titlesHeld: TitleTier[];
  memberIds: string[];
  managerId: string | null;
  accentColor: string;
}

export interface MatchPopularitySummary {
  popularityGain: number;
  turnToMoveRatio: number;
  decisivenessScore: number;
  ratingLabel: string;
  stars: number;
  unlockedTitleShots: TitleTier[];
  championBonusCash: number;
  managerNote?: string;
  ruleBreakerPenaltyPct?: number;
}

export interface DefeatStakesSummary {
  cashLost: number;
  departedWrestlerName: string | null;
  poachedNames: string[];
  newRivalStableName?: string | null;
  wantedAdded?: number;
  jailedStablemateName?: string | null;
}
