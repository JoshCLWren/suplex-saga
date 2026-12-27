import { GUARD } from './guard';
import { dressedAsCop } from './paperDoll';
import { isBannedName, randomRingName } from '../data/ringNames';
import { deleteState, loadState, registerAutoSave, saveState } from '@pillowfort/web-kit/platform';
import {
  ALL_WRESTLER_LIST,
  STAFF,
  buildAreaMatch,
  buildGauntletMatch,
  buildRoyalMatch,
  buildDoubleCrossMatch,
  buildEliminationMatch,
  buildHandicapMatch,
  buildHardcoreMatch,
  buildJailbreakRiotMatch,
  buildMatchAgainstWrestler,
  buildMatchForStable,
  buildSteelCageMatch,
  CLOSET_UPGRADES,
  createInitialRivalStables,
  generateRandomStableName,
  isOldStableName,
  GROUND_WEAPON_USES,
  GROUND_WEAPONS,
  ITEMS,
  MANAGERS,
  TEAM_COLOR_SCHEMES,
  TEAM_OUTFITS,
  WEAPON_CATALOG,
  restoreWrestlerTemplate,
  WRESTLER_TEMPLATES,
} from '../data/roster';
import type {
  AltercationKind,
  AreaMatchType,
  InventoryState,
  ManagerDef,
  MatchDef,
  MatchFormat,
  OverworldRoomId,
  RevengePact,
  RivalStable,
  RivalUnitDef,
  RovingAltercation,
  SaveData,
  TitleShotRoute,
  TitleTier,
  WrestlerAppearance,
  WrestlerPromise,
  WrestlerPromiseType,
  WrestlerState,
  WrestlerTemplate,
} from '../types';
import {
  awardChampionship,
  createInitialChampionships,
  getBeltHolderStable,
  isWrestlerBeltHolder,
  syncLegacyTitleFlags,
} from './championships';
import { injuryStrength } from './injuries';
import {
  getOrCreateRelationship,
  getRelationshipReadonly,
  recordConflict,
  recordOverworldAssist,
  recordPinSaveOrDefense,
  recordSharedTraining,
  recordSharedVictory,
} from './relationships';
import {
  computeSpotterBreakdown,
  evaluateSpotterEligibility,
  getSpotterCandidates,
} from './trainingSystem';
import {
  applyDefeatLoyaltyLoss,
  adjustWrestlerMorality,
  buildAuthoritativeWrestlerState,
  ensureAll64WrestlersInitialized,
  evaluatePromisesAfterMatch,
  getFaceSentenceReductionPct,
  getFibonacciMinutes,
  getWrestlerMoralityProfile,
  grantWrestlerXp,
  imprisonWrestler,
  releaseWrestlerFromJail,
  resolveBetrayalDefeat,
  resolveBetrayalVictory,
  resolveProtectTeammatePromises,
  simulateRivalStableMatch,
  tickAllJailSentences,
} from './worldSimulation';

const SAVE_KEY = 'suplex_saga_save_v2';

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

class GameStateManager {
  data: SaveData = createDefaultSave();
  hasExistingSave = false;
  activeMatchId: string | null = null;
  pendingMatch: MatchDef | null = null;
  lastBookingError: string | null = null;
  screen: 'title' | 'draft' | 'playing' | 'battle' | 'gameover' = 'title';
  private unsubAutoSave: (() => void) | null = null;

  async hydrate(): Promise<boolean> {
    const loaded = await loadState<Partial<SaveData> | null>(SAVE_KEY, null);
    if (!loaded || typeof loaded !== 'object' || !Array.isArray(loaded.rosterIds) || loaded.rosterIds.length === 0) {
      this.data = createDefaultSave();
      this.hasExistingSave = false;
      return false;
    }
    const raw = { ...renameOldStables(loaded), rosterIds: loaded.rosterIds };

    // a name since banned is still in old saves
    if (raw.hero && isBannedName(raw.hero.name)) raw.hero = { ...raw.hero, name: randomRingName() };

    const def = createDefaultSave();
    const validRoster = raw.rosterIds.filter((id) => Boolean(WRESTLER_TEMPLATES[id]));
    if (validRoster.length === 0) validRoster.push('rocco');

    // Preserve ALL saved wrestlers across the 64-wrestler world (not just player roster!)
    const wrestlers: Record<string, WrestlerState> = {};
    if (raw.wrestlers && typeof raw.wrestlers === 'object') {
      for (const [id, savedW] of Object.entries(raw.wrestlers)) {
        if (!WRESTLER_TEMPLATES[id] || !savedW || typeof savedW !== 'object') continue;
        const base = buildWrestlerState(id, validRoster[0] === id);
        // Older saves kept these only for the player as a whole. Left missing, so that
        // ensureAll64WrestlersInitialized can carry the player's totals onto the captain.
        const { wins, losses, popularity, faceMeter, heelMeter, ruleBreakerXp, ruleBreakerLevel, criminalRecord, currentLocation, ...stats } = base;
        wrestlers[id] = {
          ...stats,
          ...savedW,
          id,
          level: Number.isFinite(savedW.level) ? Math.max(1, savedW.level) : base.level,
          xp: Number.isFinite(savedW.xp) ? Math.max(0, savedW.xp) : 0,
          maxHp: Number.isFinite(savedW.maxHp) ? Math.max(50, savedW.maxHp) : base.maxHp,
          hp: Number.isFinite(savedW.hp) ? Math.max(1, savedW.hp) : base.maxHp,
          maxSta: Number.isFinite(savedW.maxSta) ? Math.max(40, savedW.maxSta) : base.maxSta,
          sta: Number.isFinite(savedW.sta) ? Math.max(0, savedW.sta) : base.maxSta,
          strike: Number.isFinite(savedW.strike) ? savedW.strike : base.strike,
          grapple: Number.isFinite(savedW.grapple) ? savedW.grapple : base.grapple,
          def: Number.isFinite(savedW.def) ? savedW.def : base.def,
          spd: Number.isFinite(savedW.spd) ? savedW.spd : base.spd,
          bonusStrike: Number.isFinite(savedW.bonusStrike) ? savedW.bonusStrike : 0,
          bonusGrapple: Number.isFinite(savedW.bonusGrapple) ? savedW.bonusGrapple : 0,
          bonusSta: Number.isFinite(savedW.bonusSta) ? savedW.bonusSta : 0,
          bonusHp: Number.isFinite(savedW.bonusHp) ? savedW.bonusHp : 0,
          neckInjury: Boolean(savedW.neckInjury),
          loyalty: Number.isFinite(savedW.loyalty) ? Math.max(0, Math.min(100, savedW.loyalty)) : base.loyalty,
          revengePact: savedW.revengePact ?? null,
        };
      }
    }

    const inv = raw.inventory && typeof raw.inventory === 'object' ? raw.inventory : def.inventory;
    const pos = raw.playerPos && typeof raw.playerPos === 'object' ? raw.playerPos : def.playerPos;
    const rivalStables =
      Array.isArray(raw.rivalStables) && raw.rivalStables.length >= 1 ? raw.rivalStables : def.rivalStables;
    const dojoScoutIds =
      Array.isArray(raw.dojoScoutIds) && raw.dojoScoutIds.length > 0
        ? raw.dojoScoutIds.filter((id) => Boolean(WRESTLER_TEMPLATES[id]))
        : def.dojoScoutIds.filter((id) => !validRoster.includes(id));

    const jailedWrestlerIds =
      Array.isArray(raw.jailedWrestlerIds)
        ? raw.jailedWrestlerIds.filter((id) => Boolean(WRESTLER_TEMPLATES[id]))
        : def.jailedWrestlerIds.filter((id) => !validRoster.includes(id));
    const validRooms: OverworldRoomId[] = ['dojo', 'arena', 'streets', 'jail', 'bank', 'grocery'];
    const currentRoom: OverworldRoomId =
      raw.currentRoom && validRooms.includes(raw.currentRoom) ? raw.currentRoom : 'dojo';
    const customAppearances: Record<string, WrestlerAppearance> =
      raw.customAppearances && typeof raw.customAppearances === 'object' ? raw.customAppearances : {};

    const hero = raw.hero && raw.hero.id && Array.isArray(raw.hero.moves) ? raw.hero : null;
    if (hero) restoreWrestlerTemplate(hero);

    // Restore any customized modular appearances onto WRESTLER_TEMPLATES
    for (const [wid, app] of Object.entries(customAppearances)) {
      if (WRESTLER_TEMPLATES[wid] && app) {
        WRESTLER_TEMPLATES[wid].appearance = { ...WRESTLER_TEMPLATES[wid].appearance, ...app };
        WRESTLER_TEMPLATES[wid].accentColor = WRESTLER_TEMPLATES[wid].appearance.primaryColor;
      }
    }

    const legacyTitles = {
      singles: Boolean(raw.titles?.singles),
      tag: Boolean(raw.titles?.tag),
      trios: Boolean(raw.titles?.trios),
    };
    const championships =
      raw.championships && raw.championships.singles && raw.championships.tag && raw.championships.trios
        ? raw.championships
        : createInitialChampionships(rivalStables, validRoster, legacyTitles);

    this.data = {
      ...def,
      ...raw,
      schemaVersion: 4,
      draftCompleted: Boolean(raw.draftCompleted ?? true),
      hero,
      cash: Number.isFinite(raw.cash) ? Math.max(0, raw.cash!) : def.cash,
      wins: Number.isFinite(raw.wins) ? Math.max(0, raw.wins!) : 0,
      losses: Number.isFinite(raw.losses) ? Math.max(0, raw.losses!) : 0,
      trainingCount: Number.isFinite(raw.trainingCount) ? Math.max(0, raw.trainingCount!) : 0,
      popularity: Number.isFinite(raw.popularity) ? Math.max(0, raw.popularity!) : def.popularity,
      morality: Number.isFinite(raw.morality) ? Math.max(-100, Math.min(100, Math.round(raw.morality!))) : 0,
      faceMeter: Number.isFinite(raw.faceMeter) ? Math.max(0, Math.min(100, Math.round(raw.faceMeter!))) : 0,
      heelMeter: Number.isFinite(raw.heelMeter) ? Math.max(0, Math.min(100, Math.round(raw.heelMeter!))) : 0,
      maxRosterSize: Number.isFinite(raw.maxRosterSize) ? Math.max(4, Math.min(6, Math.round(raw.maxRosterSize!))) : 4,
      salaryMultiplier: Number.isFinite(raw.salaryMultiplier) ? Math.max(1, Math.min(2.5, raw.salaryMultiplier!)) : 1.0,
      activeGoalOffer: raw.activeGoalOffer ?? null,
      goalsCompleted: Number.isFinite(raw.goalsCompleted) ? Math.max(0, Math.round(raw.goalsCompleted!)) : 0,
      playerRankPoints: Number.isFinite(raw.playerRankPoints) ? raw.playerRankPoints! : def.playerRankPoints,
      champion: Boolean(raw.champion),
      titles: legacyTitles,
      titleShots: {
        singles: Boolean(raw.titleShots?.singles),
        tag: Boolean(raw.titleShots?.tag),
        trios: Boolean(raw.titleShots?.trios),
      },
      titleShotRoutes: { ...raw.titleShotRoutes },
      battleRoyalAvailable: Boolean(raw.battleRoyalAvailable),
      pendingDoubleCrossId: typeof raw.pendingDoubleCrossId === 'string' ? raw.pendingDoubleCrossId : null,
      pendingBetrayalReason: typeof raw.pendingBetrayalReason === 'string' ? raw.pendingBetrayalReason : null,
      protectionMatches: Number.isFinite(raw.protectionMatches) ? Math.max(0, raw.protectionMatches!) : 0,
      rosterIds: validRoster,
      dojoScoutIds,
      jailedWrestlerIds,
      jailedRosterIds: Array.isArray(raw.jailedRosterIds)
        ? raw.jailedRosterIds.filter((id) => validRoster.includes(id) && id !== validRoster[0])
        : [],
      inJail: Boolean(raw.inJail),
      jailSentence:
        raw.inJail && raw.jailSentence && typeof raw.jailSentence === 'object'
          ? {
              ...raw.jailSentence,
              remainingSeconds: Number.isFinite(raw.jailSentence.remainingSeconds)
                ? Math.max(5, raw.jailSentence.remainingSeconds)
                : 180,
            }
          : null,
      guard: { signed: Boolean(raw.guard?.signed), insulted: Boolean(raw.guard?.insulted) },
      jailOffenses:
        raw.jailOffenses && typeof raw.jailOffenses === 'object' ? { ...raw.jailOffenses } : {},
      wantedLevel: Number.isFinite(raw.wantedLevel)
        ? Math.max(0, Math.min(5, Math.round(raw.wantedLevel!)))
        : 0,
      currentRoom,
      wrestlers,
      customAppearances,
      rivalStables,
      recentNews: Array.isArray(raw.recentNews) ? raw.recentNews.slice(0, 6) : def.recentNews,
      completedMatches: Array.isArray(raw.completedMatches) ? raw.completedMatches : [],
      inventory: {
        protein_shake: Number.isFinite(inv.protein_shake) ? Math.max(0, inv.protein_shake) : 2,
        electrolyte: Number.isFinite(inv.electrolyte) ? Math.max(0, inv.electrolyte) : 2,
        smelling_salts: Number.isFinite(inv.smelling_salts) ? Math.max(0, inv.smelling_salts) : 1,
        neck_brace: Number.isFinite(inv.neck_brace) ? Math.max(0, inv.neck_brace) : 1,
      },
      weapons: Array.isArray(raw.weapons)
        ? raw.weapons.filter(
            (w) =>
              w &&
              typeof w.uid === 'string' &&
              typeof w.weaponId === 'string' &&
              Boolean(WEAPON_CATALOG[w.weaponId]) &&
              Number.isFinite(w.durability) &&
              w.durability > 0
          )
          // ground pickups were one use before 0.71.0; bring saved ones up to the new count
          .map((w) => (w.maxDurability === 1 ? { ...w, durability: GROUND_WEAPON_USES, maxDurability: GROUND_WEAPON_USES } : w))
        : [],
      equippedWeaponUid:
        typeof raw.equippedWeaponUid === 'string' ? raw.equippedWeaponUid : null,
      playerPos: {
        x: Number.isFinite(pos.x) ? pos.x : def.playerPos.x,
        y: Number.isFinite(pos.y) ? pos.y : def.playerPos.y,
      },
      // 'individual' was the old default; stables match now unless you pick mixed gear
      teamColorId: typeof raw.teamColorId === 'string' && raw.teamColorId !== 'individual' ? raw.teamColorId : 'matching',
      teamOutfitId: typeof raw.teamOutfitId === 'string' ? raw.teamOutfitId : 'indie_street',
      unlockedColors: [
        ...new Set(['matching', 'mixed', ...(Array.isArray(raw.unlockedColors) ? raw.unlockedColors : ['crimson_gold'])]),
      ],
      unlockedOutfits: Array.isArray(raw.unlockedOutfits) ? raw.unlockedOutfits : ['indie_street'],
      purchasedClosetUpgrades: Array.isArray(raw.purchasedClosetUpgrades) ? raw.purchasedClosetUpgrades : [],
      activeManagerId: typeof raw.activeManagerId === 'string' ? raw.activeManagerId : null,
      hiredManagerIds: Array.isArray(raw.hiredManagerIds) ? raw.hiredManagerIds : [],
      ruleBreakerXp: Number.isFinite(raw.ruleBreakerXp) ? Math.max(0, raw.ruleBreakerXp!) : 0,
      ruleBreakerLevel: Number.isFinite(raw.ruleBreakerLevel) ? Math.max(0, raw.ruleBreakerLevel!) : 0,
      cheatCount: Number.isFinite(raw.cheatCount) ? Math.max(0, raw.cheatCount!) : 0,
      relationships:
        raw.relationships && typeof raw.relationships === 'object' ? { ...raw.relationships } : {},
      championships,
      selectedSpotterId: typeof raw.selectedSpotterId === 'string' ? raw.selectedSpotterId : null,
      disgruntledApproachId:
        typeof raw.disgruntledApproachId === 'string' ? raw.disgruntledApproachId : null,
      totalWorldMatches: Number.isFinite(raw.totalWorldMatches) ? Math.max(0, raw.totalWorldMatches!) : 0,
    };

    ensureAll64WrestlersInitialized(this.data);
    syncLegacyTitleFlags(this.data);
    this.hasExistingSave = true;
    return true;
  }

  startAutoSave(): void {
    if (this.unsubAutoSave) return;
    this.unsubAutoSave = registerAutoSave(() => this.data, {
      intervalMs: 12000,
      key: SAVE_KEY,
    });
  }

  async startDraftedGame(starterId: string, stableName: string): Promise<void> {
    this.data = createDefaultSave(starterId, stableName);
    this.data.draftCompleted = true;
    this.data.hero = structuredClone(WRESTLER_TEMPLATES[starterId]);
    this.hasExistingSave = true;
    await deleteState(SAVE_KEY);
    await this.saveNow();
  }

  async resetNewGame(): Promise<void> {
    this.data = createDefaultSave();
    this.hasExistingSave = false;
    await deleteState(SAVE_KEY);
  }

  async saveNow(): Promise<void> {
    await saveState(SAVE_KEY, this.data);
  }

  getLeadWrestler(): WrestlerState {
    return this.data.wrestlers[this.data.rosterIds[0]] ?? buildWrestlerState('rocco');
  }

  getWrestler(id: string): WrestlerState | undefined {
    return this.data.wrestlers[id];
  }

  getActiveRoster(): WrestlerState[] {
    const locked = new Set(this.data.jailedRosterIds ?? []);
    return this.data.rosterIds
      .filter((id, idx) => idx === 0 || !locked.has(id))
      .map((id) => this.data.wrestlers[id])
      .filter(Boolean);
  }

  getAllRoster(): WrestlerState[] {
    return this.data.rosterIds.map((id) => this.data.wrestlers[id]).filter(Boolean);
  }

  isWrestlerJailed(id: string): boolean {
    const w = this.data.wrestlers[id];
    if (w?.criminalRecord?.inJail) return true;
    return (this.data.jailedRosterIds ?? []).includes(id) || (this.data.jailedWrestlerIds ?? []).includes(id);
  }

  getAverageLevel(): number {
    const roster = this.getActiveRoster();
    if (roster.length === 0) return 1;
    return Math.max(1, Math.round(roster.reduce((s, w) => s + w.level, 0) / roster.length));
  }

  healAllFull(): void {
    for (const id of this.data.rosterIds) {
      const w = this.data.wrestlers[id];
      if (w) {
        w.hp = w.maxHp;
        w.sta = w.maxSta;
      }
    }
  }

  // --- Deliberate Training Partner / Spotter Selection ---

  setSelectedSpotter(spotterId: string | null): void {
    this.data.selectedSpotterId = spotterId;
    void this.saveNow();
  }

  getSpotterCandidates(traineeId: string) {
    return getSpotterCandidates(this.data, traineeId);
  }

  getSpotterBonus(traineeId: string, station: 'heavy_bag' | 'squat_rack'): {
    totalScore: number;
    spotterId: string | null;
    spotterName: string;
    spotters: Array<{ name: string; score: number; bonusLabel: string }>;
    extraTimeSec: number;
    o2DrainMult: number;
    rhythmWindowMult: number;
    injuryRiskReductionPct: number;
    statBonus: number;
    expectedChemGain: number;
    expectedAffinityGain: number;
  } {
    // If no spotter explicitly selected yet, pick first eligible teammate (or null if none)
    let chosenId = this.data.selectedSpotterId;
    if (chosenId === undefined) chosenId = null;
    if (chosenId && !evaluateSpotterEligibility(this.data, traineeId, chosenId).eligible) {
      chosenId = null;
    }
    const breakdown = computeSpotterBreakdown(this.data, traineeId, station, chosenId);
    return {
      totalScore: breakdown.effectiveScore,
      spotterId: breakdown.spotterId,
      spotterName: breakdown.spotterName,
      spotters: breakdown.spotterId
        ? [
            {
              name: breakdown.spotterName,
              score: breakdown.effectiveScore,
              bonusLabel: breakdown.specialtyMatch ? 'SPECIALTY MATCH!' : 'PARTNER',
            },
          ]
        : [],
      extraTimeSec: breakdown.extraTimeSec,
      o2DrainMult: breakdown.o2DrainMult,
      rhythmWindowMult: breakdown.rhythmWindowMult,
      injuryRiskReductionPct: breakdown.injuryRiskReductionPct,
      statBonus: breakdown.statBonus,
      expectedChemGain: breakdown.expectedChemGain,
      expectedAffinityGain: breakdown.expectedAffinityGain,
    };
  }

  // --- Distinct Training Outcomes ---

  applyHeavyBagResult(
    id: string,
    punches: number,
    target: number,
    gassedOut: boolean
  ): { statText: string; cashEarned: number; passed: boolean; chemistryGain?: number } {
    const w = this.data.wrestlers[id];
    if (!w || this.isWrestlerJailed(id)) {
      return { statText: 'UNAVAILABLE (IN JAIL)', cashEarned: 0, passed: false };
    }

    const spot = this.getSpotterBonus(id, 'heavy_bag');
    const passed = punches >= target && !gassedOut;
    this.data.trainingCount += 1;

    const mgrBonus = this.data.activeManagerId === 'coach_kowal' ? 2 : 0;
    let gain = passed ? 3 + spot.statBonus + mgrBonus : punches >= Math.floor(target * 0.5) ? 1 + (mgrBonus > 0 ? 1 : 0) : 0;
    if (punches >= target + 6 && !gassedOut) gain += 1;
    let cashEarned = passed ? 28 : punches >= Math.floor(target * 0.5) ? 12 : 5;
    if (this.data.activeManagerId === 'eddie_vane') {
      cashEarned = Math.max(2, Math.round(cashEarned * 0.65));
    }

    if (gain > 0) {
      w.strike += gain;
      w.bonusStrike += gain;
    }
    let chemistryGain = 0;
    if (spot.spotterId) {
      const chemRes = recordSharedTraining(this.data, id, spot.spotterId, passed);
      chemistryGain = chemRes.chemistryGain;
    }
    this.data.cash += cashEarned;
    this.recordGoalProgress('train_sets', 1);
    void this.saveNow();

    return {
      statText:
        gain > 0
          ? `+${gain} STRIKE${mgrBonus > 0 ? ' (Coach Bonus!)' : ''}${chemistryGain > 0 ? ` • +${chemistryGain} CHEM` : ''}`
          : '+0 STRIKE (Gassed Out)',
      cashEarned,
      passed,
      chemistryGain,
    };
  }

  applySquatRackResult(
    id: string,
    hits: number,
    totalNotes: number,
    perfects: number,
    droppedBar: boolean
  ): { statText: string; cashEarned: number; neckInjured: boolean; chemistryGain?: number } {
    const w = this.data.wrestlers[id];
    if (!w || this.isWrestlerJailed(id)) {
      return { statText: 'UNAVAILABLE (IN JAIL)', cashEarned: 0, neckInjured: false };
    }

    const spot = this.getSpotterBonus(id, 'squat_rack');
    this.data.trainingCount += 1;

    if (droppedBar) {
      // Eligible spotter can catch the bar based on injuryRiskReductionPct!
      const savedBySpotter =
        Boolean(spot.spotterId) && Math.random() * 100 < spot.injuryRiskReductionPct;
      if (savedBySpotter && spot.spotterId) {
        recordPinSaveOrDefense(this.data, spot.spotterId, id, 'Caught dropped squat barbell!');
        void this.saveNow();
        return {
          statText: `BARBELL CAUGHT BY ${spot.spotterName.toUpperCase()}! Injury prevented (+9 CHEM)!`,
          cashEarned: 8,
          neckInjured: false,
          chemistryGain: 9,
        };
      }
      w.neckInjury = true;
      void this.saveNow();
      return {
        statText: 'NECK INJURY! (-25% ATK, -15% STA until cured with Physio Kit)',
        cashEarned: 0,
        neckInjured: true,
      };
    }

    const ratio = totalNotes > 0 ? hits / totalNotes : 0;
    const mgrBonus = this.data.activeManagerId === 'coach_kowal' ? 2 : 0;
    const gain = (ratio >= 0.85 ? 4 : ratio >= 0.65 ? 3 : 2) + spot.statBonus + (perfects >= 6 ? 1 : 0) + mgrBonus;
    let cashEarned = ratio >= 0.85 ? 32 : 20;
    if (this.data.activeManagerId === 'eddie_vane') {
      cashEarned = Math.max(5, Math.round(cashEarned * 0.65));
    }
    w.grapple += gain;
    w.bonusGrapple += gain;
    let chemistryGain = 0;
    if (spot.spotterId) {
      const chemRes = recordSharedTraining(this.data, id, spot.spotterId, ratio >= 0.65);
      chemistryGain = chemRes.chemistryGain;
    }
    this.data.cash += cashEarned;
    this.recordGoalProgress('train_sets', 1);
    void this.saveNow();

    return {
      statText: `+${gain} GRAPPLE${mgrBonus > 0 ? ' (Coach Bonus!)' : ''}${chemistryGain > 0 ? ` • +${chemistryGain} CHEM` : ''}`,
      cashEarned,
      neckInjured: false,
      chemistryGain,
    };
  }

  applyRingDrillsResult(id: string): { statText: string; cashEarned: number; chemistryGain?: number } {
    const w = this.data.wrestlers[id];
    if (!w || this.isWrestlerJailed(id)) return { statText: 'UNAVAILABLE (IN JAIL)', cashEarned: 0 };
    const spot = this.getSpotterBonus(id, 'heavy_bag');
    this.data.trainingCount += 1;
    const staGain = 6;
    const hpGain = 10;
    w.maxSta += staGain;
    w.sta = w.maxSta;
    w.bonusSta += staGain;
    w.maxHp += hpGain;
    w.hp = w.maxHp;
    w.bonusHp += hpGain;
    let chemistryGain = 0;
    if (spot.spotterId) {
      const chemRes = recordSharedTraining(this.data, id, spot.spotterId, true);
      chemistryGain = chemRes.chemistryGain;
    }
    this.data.cash += 16;
    this.recordGoalProgress('train_sets', 1);
    void this.saveNow();
    return {
      statText: `+${staGain} MAX STA, +${hpGain} MAX HP${chemistryGain > 0 ? ` • +${chemistryGain} CHEM` : ''}`,
      cashEarned: 16,
      chemistryGain,
    };
  }

  clearNeckInjury(wrestlerId: string): boolean {
    const w = this.data.wrestlers[wrestlerId];
    if (!w || (!w.neckInjury && w.injuries.length === 0) || this.data.inventory.neck_brace <= 0) return false;
    this.data.inventory.neck_brace -= 1;
    w.neckInjury = false;
    w.injuries = [];
    void this.saveNow();
    return true;
  }

  // --- Scouting & Recruitment (Preserves Authoritative Persistent Record!) ---

  getActiveRevengePactBlockingTarget(targetId: string): {
    requesterId: string;
    requesterName: string;
    targetName: string;
    reason: string;
  } | null {
    for (let i = 1; i < this.data.rosterIds.length; i++) {
      const wid = this.data.rosterIds[i];
      const w = this.data.wrestlers[wid];
      if (!w) continue;
      const hasOpenRevenge =
        w.revengePact?.targetWrestlerId === targetId ||
        (w.promises ?? []).some((p) => p.type === 'revenge' && p.targetWrestlerId === targetId);
      if (hasOpenRevenge) {
        const requesterName = WRESTLER_TEMPLATES[wid]?.name ?? wid;
        const targetName = WRESTLER_TEMPLATES[targetId]?.name ?? targetId;
        return {
          requesterId: wid,
          requesterName,
          targetName,
          reason: `Cannot recruit ${targetName}: ${requesterName} has an open Revenge Pact against them!`,
        };
      }
    }
    return null;
  }

  getProtectTeammatePromisesForTarget(targetId: string): Array<{
    requesterId: string;
    requesterName: string;
    targetName: string;
  }> {
    const out: Array<{ requesterId: string; requesterName: string; targetName: string }> = [];
    const targetName = WRESTLER_TEMPLATES[targetId]?.name ?? targetId;
    for (let i = 1; i < this.data.rosterIds.length; i++) {
      const wid = this.data.rosterIds[i];
      if (wid === targetId) continue;
      const w = this.data.wrestlers[wid];
      if (!w) continue;
      if ((w.promises ?? []).some((p) => p.type === 'protect_teammate' && p.targetWrestlerId === targetId)) {
        out.push({
          requesterId: wid,
          requesterName: WRESTLER_TEMPLATES[wid]?.name ?? wid,
          targetName,
        });
      }
    }
    return out;
  }

  canTriggerPendingDoubleCross(): boolean {
    const tcId = this.data.pendingDoubleCrossId;
    if (!tcId) return false;
    if (!WRESTLER_TEMPLATES[tcId] || !this.data.rosterIds.includes(tcId)) {
      this.data.pendingDoubleCrossId = null;
      this.data.pendingBetrayalReason = null;
      return false;
    }
    const captainId = this.data.rosterIds[0];
    if (this.data.inJail || (captainId && this.isWrestlerJailed(captainId))) return false;
    if (this.isWrestlerJailed(tcId)) return false;
    return true;
  }

  canRecruit(id: string): { ok: boolean; reason?: string } {
    const tpl = WRESTLER_TEMPLATES[id];
    if (!tpl) return { ok: false, reason: 'Unknown wrestler' };
    if (this.data.rosterIds.includes(id)) return { ok: false, reason: 'Already in stable' };
    const revengeBlock = this.getActiveRevengePactBlockingTarget(id);
    if (revengeBlock) {
      return { ok: false, reason: revengeBlock.reason };
    }
    const limit = this.data.maxRosterSize || 4;
    if (this.data.rosterIds.length >= limit) return { ok: false, reason: `Stable full (${limit}/${limit})` };
    if (this.data.cash < tpl.recruitCost) {
      return { ok: false, reason: `Needs $${tpl.recruitCost}` };
    }
    return { ok: true };
  }

  recruitWrestler(id: string): boolean {
    const check = this.canRecruit(id);
    if (!check.ok) {
      if (check.reason) {
        this.lastBookingError = check.reason;
        this.pushNews(check.reason);
      }
      return false;
    }
    const tpl = WRESTLER_TEMPLATES[id];
    return this.recruitWrestlerWithCondition(id, { costCash: tpl.recruitCost });
  }

  recruitWrestlerWithCondition(
    id: string,
    opts: {
      costCash?: number;
      consumeItem?: keyof InventoryState;
      revengePact?: RevengePact | null;
      promise?: WrestlerPromise | null;
      initialLoyalty?: number;
    } = {}
  ): boolean {
    const tpl = WRESTLER_TEMPLATES[id];
    if (!tpl) return false;
    if (this.data.rosterIds.includes(id)) return false;
    const revengeBlock = this.getActiveRevengePactBlockingTarget(id);
    if (revengeBlock) {
      this.lastBookingError = revengeBlock.reason;
      this.pushNews(revengeBlock.reason);
      return false;
    }
    if (this.data.rosterIds.length >= (this.data.maxRosterSize || 4)) return false;

    const costCash = opts.costCash ?? 0;
    if (costCash > 0 && this.data.cash < costCash) return false;
    if (opts.consumeItem) {
      const ownedQty = Math.floor(Number(this.data.inventory[opts.consumeItem] ?? 0));
      if (!Number.isFinite(ownedQty) || ownedQty < 1) {
        return false;
      }
    }

    if (costCash > 0) this.data.cash -= costCash;
    if (opts.consumeItem) {
      this.data.inventory[opts.consumeItem] = Math.max(
        0,
        Math.floor(Number(this.data.inventory[opts.consumeItem] ?? 0)) - 1
      );
    }

    // Remove from any rival stable (updating that wrestler's stableId rather than deleting them)
    for (const rs of this.data.rivalStables) {
      const mIdx = rs.memberIds.indexOf(id);
      if (mIdx >= 0) {
        rs.memberIds.splice(mIdx, 1);
      }
    }

    // Preserve existing authoritative WrestlerState record! Never overwrite progression!
    let w = this.data.wrestlers[id];
    if (!w) {
      w = buildWrestlerState(id);
      this.data.wrestlers[id] = w;
    }

    w.stableId = 'player';
    w.currentLocation = this.data.currentRoom;
    if (typeof opts.initialLoyalty === 'number') {
      w.loyalty = opts.initialLoyalty;
    } else if (w.loyalty < 55) {
      w.loyalty = 55;
    }

    if (opts.revengePact) {
      w.revengePact = { ...opts.revengePact };
      w.promises = w.promises.filter((p) => p.type !== 'revenge');
      w.promises.push({
        id: `promise_rev_${id}_${Date.now()}`,
        type: 'revenge',
        requesterId: id,
        targetWrestlerId: opts.revengePact.targetWrestlerId,
        targetWrestlerName: opts.revengePact.targetWrestlerName,
        targetStableId: opts.revengePact.targetStableId,
        targetStableName: opts.revengePact.targetStableName,
        reason: `Personal vendetta against ${opts.revengePact.targetWrestlerName}`,
        criteriaText: `Defeat ${opts.revengePact.targetWrestlerName} directly in a match (target must participate!).`,
        matchesLeft: opts.revengePact.matchesLeft,
        failureConsequence: 'Severe trust loss (-35 Affinity) and potential Double-Cross betrayal.',
      });
    }
    if (opts.promise) {
      w.promises.push({ ...opts.promise });
    }

    // Only catch up level if this wrestler is below player average level (never downgrade!)
    const avgLvl = this.getAverageLevel();
    while (w.level < avgLvl) {
      w.level += 1;
      w.maxHp += tpl.growth.maxHp;
      w.hp = w.maxHp;
      w.maxSta += tpl.growth.maxSta;
      w.sta = w.maxSta;
      w.strike += tpl.growth.strike;
      w.grapple += tpl.growth.grapple;
      w.def += tpl.growth.def;
      w.spd += tpl.growth.spd;
    }

    this.data.rosterIds.push(id);
    if (this.data.disgruntledApproachId === id) {
      this.data.disgruntledApproachId = null;
    }
    syncLegacyTitleFlags(this.data);
    this.refreshDojoScouts();
    void this.saveNow();
    return true;
  }

  dismissWrestler(
    id: string,
    reason = 'Released from stable',
    opts: { byPlayer?: boolean } = {}
  ): boolean {
    const idx = this.data.rosterIds.indexOf(id);
    if (idx <= 0) return false; // Cannot dismiss player captain
    const byPlayer = opts.byPlayer !== false;
    this.data.rosterIds.splice(idx, 1);
    this.data.jailedRosterIds = (this.data.jailedRosterIds ?? []).filter((x) => x !== id);
    if (this.data.selectedSpotterId === id) this.data.selectedSpotterId = null;
    const w = this.data.wrestlers[id];
    if (w) {
      // NEVER delete persistent record — wrestler remains in the world with all progression & belts!
      w.stableId = null;
      w.loyalty = Math.max(10, w.loyalty - 25);
      recordConflict(this.data, this.data.rosterIds[0], id, 20, reason);
    }
    syncLegacyTitleFlags(this.data);
    this.pushNews(`${WRESTLER_TEMPLATES[id]?.name ?? 'Wrestler'} left ${this.data.stableName} (${reason}).`);

    // Resolve any protect_teammate promises targeting this departed wrestler
    const protectRes = resolveProtectTeammatePromises(
      this.data,
      id,
      byPlayer ? 'broken' : 'voided',
      reason
    );
    if (protectRes.triggeredBetrayerId && !this.data.pendingDoubleCrossId) {
      this.data.pendingDoubleCrossId = protectRes.triggeredBetrayerId;
      this.data.pendingBetrayalReason = protectRes.betrayalReason;
    }

    void this.saveNow();
    return true;
  }

  buildPromiseOffer(
    wrestlerId: string,
    stableId: string | null,
    preferredType?: WrestlerPromiseType
  ): Omit<WrestlerPromise, 'id' | 'requesterId'> {
    const nonLeadTeammates = this.data.rosterIds
      .slice(1)
      .filter((id) => id !== wrestlerId && !this.isWrestlerJailed(id));
    const jailedTargets = [
      ...this.data.jailedRosterIds,
      ...this.data.jailedWrestlerIds,
    ].filter((id) => id !== wrestlerId && Boolean(WRESTLER_TEMPLATES[id]));
    const unheldTiers = (['singles', 'tag', 'trios'] as TitleTier[]).filter(
      (t) => !this.data.titles[t]
    );

    const candidateTypes: WrestlerPromiseType[] = [];
    if (jailedTargets.length > 0) candidateTypes.push('jail_escape');
    if (nonLeadTeammates.length > 0) candidateTypes.push('protect_teammate');
    if (unheldTiers.length > 0) candidateTypes.push('recover_title');
    candidateTypes.push('win_match_type');

    const chosenType: WrestlerPromiseType =
      preferredType ?? candidateTypes[Math.floor(Math.random() * candidateTypes.length)];

    if (chosenType === 'jail_escape') {
      const targetId = jailedTargets[0] ?? this.data.jailedWrestlerIds[0] ?? ALL_WRESTLER_LIST[6].id;
      const targetName = WRESTLER_TEMPLATES[targetId]?.name ?? 'an inmate';
      return {
        type: 'jail_escape',
        targetWrestlerId: targetId,
        targetWrestlerName: targetName,
        reason: `Bust ${targetName} out of County Jail`,
        criteriaText: `Win a Jailbreak Riot specifically rescuing ${targetName}.`,
        matchesLeft: 3,
        failureConsequence: 'Severe trust loss (-35 Affinity) and potential Double-Cross betrayal.',
      };
    }

    if (chosenType === 'protect_teammate') {
      const targetId = nonLeadTeammates[0] ?? this.data.rosterIds[0];
      const targetName = WRESTLER_TEMPLATES[targetId]?.name ?? 'your teammate';
      return {
        type: 'protect_teammate',
        targetWrestlerId: targetId,
        targetWrestlerName: targetName,
        reason: `Keep ${targetName} standing in the ring`,
        criteriaText: `Win a match with ${targetName} participating without letting them get KO'd (or save them from a pin).`,
        matchesLeft: 3,
        failureConsequence: 'Severe trust loss (-35 Affinity) and potential Double-Cross betrayal.',
      };
    }

    if (chosenType === 'recover_title') {
      const tier: TitleTier = unheldTiers[0] ?? 'singles';
      return {
        type: 'recover_title',
        titleTier: tier,
        reason: `Capture the ${tier.toUpperCase()} Championship belt`,
        criteriaText: `Win a sanctioned ${tier.toUpperCase()} Championship match.`,
        matchesLeft: 4,
        failureConsequence: 'Severe trust loss (-35 Affinity) and potential Double-Cross betrayal.',
      };
    }

    if (chosenType === 'revenge') {
      const candidates = this.data.rivalStables.filter((s) => s.id !== stableId);
      const targetStable =
        candidates[Math.floor(Math.random() * candidates.length)] ?? this.data.rivalStables[0];
      const targetWrestlerId =
        targetStable?.memberIds.find((id) => !this.isWrestlerJailed(id)) ??
        targetStable?.memberIds[0] ??
        ALL_WRESTLER_LIST[4].id;
      const targetWrestlerName = WRESTLER_TEMPLATES[targetWrestlerId]?.name ?? 'a rival';
      return {
        type: 'revenge',
        targetStableId: targetStable?.id ?? 'rival_stable_1',
        targetStableName: targetStable?.name ?? 'Rival Stable',
        targetWrestlerId,
        targetWrestlerName,
        reason: `Personal vendetta against ${targetWrestlerName}`,
        criteriaText: `Defeat ${targetWrestlerName} directly in a match (target must participate!).`,
        matchesLeft: 3,
        failureConsequence: 'Severe trust loss (-35 Affinity) and potential Double-Cross betrayal.',
      };
    }

    // Default / win_match_type stipulation promise
    const matchTypes: Array<'hardcore' | 'steel_cage' | 'street_fight' | 'tag' | 'trios'> = [
      'hardcore',
      'steel_cage',
      'street_fight',
    ];
    if (this.getActiveRoster().length >= 2) matchTypes.push('tag');
    if (this.getActiveRoster().length >= 3) matchTypes.push('trios');
    const reqType = matchTypes[Math.floor(Math.random() * matchTypes.length)];
    const labelMap: Record<typeof reqType, string> = {
      hardcore: 'Hardcore No-DQ',
      steel_cage: 'Steel Cage',
      street_fight: 'Downtown Street Fight',
      tag: '2v2 Tag Team',
      trios: '3v3 Trios',
    };
    return {
      type: 'win_match_type',
      requiredMatchType: reqType,
      reason: `Prove your stable's grit in a ${labelMap[reqType]} match`,
      criteriaText: `Win a ${labelMap[reqType]} match within 3 bouts.`,
      matchesLeft: 3,
      failureConsequence: 'Severe trust loss (-35 Affinity) and potential Double-Cross betrayal.',
    };
  }

  addPromiseToWrestler(
    wrestlerId: string,
    promise: Omit<WrestlerPromise, 'id' | 'requesterId'>
  ): WrestlerPromise | null {
    const w = this.data.wrestlers[wrestlerId];
    if (!w) return null;
    const created: WrestlerPromise = {
      ...promise,
      id: `promise_${promise.type}_${wrestlerId}_${Date.now()}`,
      requesterId: wrestlerId,
    };
    w.promises.push(created);
    void this.saveNow();
    return created;
  }

  buildRovingAltercation(wrestlerId: string, stableId: string | null): RovingAltercation {
    const tpl = WRESTLER_TEMPLATES[wrestlerId] ?? ALL_WRESTLER_LIST[1];
    const maxRoster = this.data.maxRosterSize || 4;
    const hasRoom = this.data.rosterIds.length < maxRoster && !this.data.rosterIds.includes(wrestlerId);
    // A man a stablemate swore to beat cannot be recruited, so he makes no offer
    const canOffer = hasRoom && !this.getActiveRevengePactBlockingTarget(wrestlerId);

    // Pick a varied altercation type! Any wrestler can be an enemy OR offer to join under varied conditions.
    let kind: AltercationKind = 'brawl';
    if (canOffer) {
      const roll = Math.random();
      if (roll < 0.24) {
        kind = 'brawl';
      } else if (roll < 0.39) {
        kind = 'offer_money';
      } else if (roll < 0.54) {
        kind = 'offer_fight';
      } else if (roll < 0.68) {
        kind = 'offer_item';
      } else if (roll < 0.80) {
        kind = 'offer_revenge';
      } else {
        kind = 'offer_promise';
      }
    }

    if (kind === 'offer_money') {
      return {
        wrestlerId,
        stableId,
        kind,
        cashDemand: Math.max(45, Math.round(tpl.recruitCost * 0.85)),
      };
    }

    if (kind === 'offer_item') {
      const itemKeys: Array<keyof InventoryState> = [
        'protein_shake',
        'electrolyte',
        'neck_brace',
        'smelling_salts',
      ];
      // Prefer an item the player owns or a random dojo item
      const owned = itemKeys.filter((k) => this.data.inventory[k] > 0);
      const pickPool = owned.length > 0 && Math.random() < 0.65 ? owned : itemKeys;
      const itemDemand = pickPool[Math.floor(Math.random() * pickPool.length)];
      return {
        wrestlerId,
        stableId,
        kind,
        itemDemand,
      };
    }

    if (kind === 'offer_revenge') {
      const candidates = this.data.rivalStables.filter((s) => s.id !== stableId);
      const targetStable =
        candidates[Math.floor(Math.random() * candidates.length)] ?? this.data.rivalStables[0];
      const targetWrestlerId =
        targetStable?.memberIds.find((id) => !this.isWrestlerJailed(id)) ??
        targetStable?.memberIds[0] ??
        ALL_WRESTLER_LIST[4].id;
      const targetWrestlerName = WRESTLER_TEMPLATES[targetWrestlerId]?.name ?? 'a rival';
      return {
        wrestlerId,
        stableId,
        kind,
        revengeTargetStableId: targetStable?.id ?? 'rival_stable_1',
        revengeTargetStableName: targetStable?.name ?? 'Rival Stable',
        revengeTargetWrestlerId: targetWrestlerId,
        revengeTargetWrestlerName: targetWrestlerName,
      };
    }

    if (kind === 'offer_promise') {
      return {
        wrestlerId,
        stableId,
        kind,
        promiseOffer: this.buildPromiseOffer(wrestlerId, stableId),
      };
    }

    return { wrestlerId, stableId, kind };
  }

  createMatchAgainstWrestler(
    wrestlerId: string,
    stableId: string | null,
    opts: { recruitOnWin?: boolean; forcedFormat?: MatchFormat } = {}
  ): MatchDef | null {
    this.lastBookingError = null;
    if (this.isWrestlerJailed(wrestlerId)) {
      const name = WRESTLER_TEMPLATES[wrestlerId]?.name ?? wrestlerId;
      this.lastBookingError = `Booking declined: ${name} is currently in County Jail and cannot compete!`;
      return null;
    }

    const rawStable = stableId ? this.data.rivalStables.find((s) => s.id === stableId) ?? null : null;
    const effectiveStable: RivalStable | null = rawStable
      ? {
          ...rawStable,
          memberIds: Array.from(new Set(rawStable.memberIds)).filter((id) => !this.isWrestlerJailed(id)),
        }
      : null;

    const built = buildMatchAgainstWrestler(
      wrestlerId,
      effectiveStable,
      this.getAverageLevel(),
      this.getActiveRoster().length,
      opts
    );
    if (!built) {
      this.lastBookingError = `Booking declined: not enough distinct eligible wrestlers for ${opts.forcedFormat ?? 'this format'}!`;
      return null;
    }
    const hydrated = this.hydrateMatchWithPersistentRivals(built);
    if (hydrated.rivals.length === 0) {
      this.lastBookingError = `Booking declined: no eligible opponents qualified!`;
      return null;
    }
    return hydrated;
  }

  refreshDojoScouts(): void {
    const taken = new Set<string>(this.data.rosterIds);
    this.data.rivalStables.forEach((s) => s.memberIds.forEach((id) => taken.add(id)));
    this.data.dojoScoutIds = pickDojoScouts(taken, 3);
  }

  buyItem(itemId: keyof InventoryState): boolean {
    const item = ITEMS[itemId];
    if (!item || this.data.cash < item.cost) return false;
    this.data.cash -= item.cost;
    this.data.inventory[itemId] += 1;
    void this.saveNow();
    return true;
  }

  swapRosterOrder(idxA: number, idxB: number): void {
    if (
      idxA < 0 ||
      idxB < 0 ||
      idxA >= this.data.rosterIds.length ||
      idxB >= this.data.rosterIds.length
    ) {
      return;
    }
    const tmp = this.data.rosterIds[idxA];
    this.data.rosterIds[idxA] = this.data.rosterIds[idxB];
    this.data.rosterIds[idxB] = tmp;
    void this.saveNow();
  }

  // --- Dynamic Rankings, Overworld Flux & Title Shots ---

  getRankings(): RankingEntry[] {
    const playerTitles: TitleTier[] = (['singles', 'tag', 'trios'] as TitleTier[]).filter(
      (t) => this.data.titles[t]
    );
    const list: RankingEntry[] = [
      {
        id: 'player',
        name: this.data.stableName,
        isPlayer: true,
        rank: 1,
        rankPoints: this.data.playerRankPoints,
        wins: this.data.wins,
        losses: this.data.losses,
        titlesHeld: playerTitles,
        memberIds: [...this.data.rosterIds],
        managerId: this.data.activeManagerId,
        accentColor: '#ffd447',
      },
      ...this.data.rivalStables.map((s) => ({
        id: s.id,
        name: s.name,
        isPlayer: false,
        rank: 1,
        rankPoints: s.rankPoints,
        wins: s.wins,
        losses: s.losses,
        titlesHeld: s.titlesHeld,
        memberIds: [...s.memberIds],
        managerId: s.managerId ?? null,
        accentColor: s.accentColor,
      })),
    ];

    list.sort((a, b) => b.rankPoints - a.rankPoints);
    list.forEach((entry, idx) => {
      entry.rank = idx + 1;
    });
    return list;
  }

  getPlayerRank(): number {
    return this.getRankings().find((e) => e.isPlayer)?.rank ?? 7;
  }

  getTitleHolder(tier: TitleTier): { isPlayer: boolean; name: string; stable?: RivalStable; holderIds: string[] } {
    return getBeltHolderStable(this.data, tier);
  }

  simulateOverworldRivalClash(): string {
    const result = simulateRivalStableMatch(this.data);
    if (!result) return '';
    // Only report actual simulated consequences in news feed
    this.pushNews(result.headline);
    void this.saveNow();
    return result.headline;
  }

  pushNews(msg: string): void {
    this.data.recentNews = [msg, ...this.data.recentNews].slice(0, 6);
  }

  bribePromoterForTitleShot(tier: TitleTier): { ok: boolean; reason?: string } {
    if (this.data.titleShots[tier]) return { ok: false, reason: 'Title shot already booked!' };
    const cost = TITLE_BRIBE_COST[tier];
    if (this.data.cash < cost) return { ok: false, reason: `Needs $${cost}` };
    this.data.cash -= cost;
    this.bookTitleShot(tier, 'bribe');
    this.pushNews(`PROMOTER BRIBED ($${cost})! ${tier.toUpperCase()} Title Shot booked!`);
    void this.saveNow();
    return { ok: true };
  }

  /**
   * Hydrates match rival units from the authoritative 64-wrestler persistent registry
   * so leveled-up former stablemates, injured rivals, and persistent champions fight with their real stats!
   */
  private hydrateMatchWithPersistentRivals(match: MatchDef): MatchDef {
    const hydrated: RivalUnitDef[] = [];
    for (const r of match.rivals) {
      const w = this.data.wrestlers[r.id];
      const tpl = WRESTLER_TEMPLATES[r.id];
      if (!w || !tpl) {
        hydrated.push(r);
        continue;
      }
      // Strictly exclude jailed wrestlers from non-jail matches (never fall back to jailed lineup!)
      if (w.criminalRecord?.inJail && !match.isJailBreak && !match.isJailbreakRiot && match.areaMatchType !== 'cellblock_brawl') {
        continue;
      }
      const injuryMult = injuryStrength(w);
      hydrated.push({
        ...r,
        styles: tpl.styles,
        appearance: tpl.appearance,
        maxHp: Math.max(55, Math.round(w.maxHp)),
        maxSta: Math.max(45, Math.round(w.maxSta * (w.neckInjury ? 0.85 : 1))),
        strike: Math.max(10, Math.round(w.strike * injuryMult)),
        grapple: Math.max(10, Math.round(w.grapple * injuryMult)),
        def: Math.max(8, Math.round(w.def)),
        spd: Math.max(8, Math.round(w.spd)),
      });
    }
    match.rivals = hydrated;
    return match;
  }

  getAvailableMembersForStable(stable: RivalStable): string[] {
    return Array.from(new Set(stable.memberIds)).filter(
      (id) => Boolean(WRESTLER_TEMPLATES[id]) && !this.isWrestlerJailed(id)
    );
  }

  createRandomMatchForStable(stableId: string, forcedFormat?: MatchFormat): MatchDef | null {
    this.lastBookingError = null;
    const stable =
      this.data.rivalStables.find((s) => s.id === stableId) ??
      this.data.rivalStables.find((s) => this.getAvailableMembersForStable(s).length > 0) ??
      this.data.rivalStables[0];
    if (!stable) {
      this.lastBookingError = 'Booking declined: no rival stables available!';
      return null;
    }
    const availableMembers = this.getAvailableMembersForStable(stable);
    if (availableMembers.length === 0) {
      this.lastBookingError = `Booking declined: ${stable.name} has no eligible wrestlers available (all jailed/unavailable)!`;
      return null;
    }
    const effectiveStable: RivalStable = { ...stable, memberIds: availableMembers };
    const built = buildMatchForStable(
      effectiveStable,
      this.getAverageLevel(),
      this.getActiveRoster().length,
      forcedFormat
    );
    if (!built) {
      this.lastBookingError = `Booking declined: ${stable.name} only has ${availableMembers.length} distinct eligible wrestler(s) — insufficient for ${forcedFormat ?? 'this format'}!`;
      return null;
    }
    const hydrated = this.hydrateMatchWithPersistentRivals(built);
    if (hydrated.rivals.length === 0) {
      this.lastBookingError = `Booking declined: no eligible opponents qualified for ${stable.name}!`;
      return null;
    }
    return hydrated;
  }

  createTitleMatch(tier: TitleTier): MatchDef | null {
    this.lastBookingError = null;
    const holder = this.getTitleHolder(tier);
    const format: MatchFormat = tier === 'singles' ? '1v1' : tier === 'tag' ? 'tag' : 'trios';
    const requiredCount = tier === 'trios' ? 3 : tier === 'tag' ? 2 : 1;

    let stable = holder.stable;
    if (!stable) {
      const eligibleStables = this.data.rivalStables.filter(
        (s) => this.getAvailableMembersForStable(s).length >= requiredCount
      );
      stable =
        eligibleStables.length > 0
          ? eligibleStables[Math.floor(Math.random() * eligibleStables.length)]
          : undefined;
    }
    if (!stable) {
      this.lastBookingError = `Booking declined: no rival stable has ${requiredCount} distinct eligible wrestler(s) for ${tier.toUpperCase()} title bout!`;
      return null;
    }

    // Ensure the actual physical belt holders are placed first in the lineup (strictly non-jailed & distinct)!
    const rawOrdered =
      holder.holderIds.length > 0 && !holder.isPlayer
        ? [
            // A champion who has since left the stable does not wrestle for it
            ...holder.holderIds.filter((id) => stable.memberIds.includes(id) && !this.isWrestlerJailed(id)),
            ...stable.memberIds.filter((id) => !holder.holderIds.includes(id) && !this.isWrestlerJailed(id)),
          ]
        : stable.memberIds.filter((id) => !this.isWrestlerJailed(id));
    const orderedIds = Array.from(new Set(rawOrdered)).filter((id) => Boolean(WRESTLER_TEMPLATES[id]));

    if (orderedIds.length < requiredCount) {
      this.lastBookingError = `Booking declined: ${stable.name} has only ${orderedIds.length}/${requiredCount} eligible ${tier.toUpperCase()} title competitors (others jailed/unavailable)!`;
      return null;
    }

    const effectiveStable: RivalStable = { ...stable, memberIds: orderedIds };
    const built = buildMatchForStable(
      effectiveStable,
      this.getAverageLevel(),
      this.getActiveRoster().length,
      format,
      tier
    );
    if (!built) {
      this.lastBookingError = `Booking declined: insufficient distinct eligible entrants for ${tier.toUpperCase()} title match!`;
      return null;
    }
    const hydrated = this.hydrateMatchWithPersistentRivals(built);
    if (hydrated.rivals.length < requiredCount) {
      this.lastBookingError = `Booking declined: fewer than ${requiredCount} eligible title opponents qualified!`;
      return null;
    }
    return hydrated;
  }

  createGauntlet(): MatchDef {
    return buildGauntletMatch(this.getAverageLevel(), this.notFreeToEnter());
  }

  createRoyal(): MatchDef {
    return buildRoyalMatch(this.getAverageLevel(), this.notFreeToEnter());
  }

  /** Your own men, and anybody in jail. */
  private notFreeToEnter(): Set<string> {
    return new Set<string>([
      ...this.data.rosterIds,
      ...Object.values(this.data.wrestlers)
        .filter((w) => w.criminalRecord?.inJail)
        .map((w) => w.id),
    ]);
  }

  createDoubleCrossMatch(turncoatId: string): MatchDef | null {
    this.lastBookingError = null;
    if (!turncoatId || !WRESTLER_TEMPLATES[turncoatId]) {
      this.lastBookingError = 'Booking declined: turncoat wrestler not found!';
      return null;
    }
    if (this.isWrestlerJailed(turncoatId)) {
      const name = WRESTLER_TEMPLATES[turncoatId]?.name ?? turncoatId;
      this.lastBookingError = `Booking declined: ${name} is currently in County Jail!`;
      return null;
    }
    if (this.data.inJail || this.isWrestlerJailed(this.data.rosterIds[0])) {
      this.lastBookingError = 'Booking declined: your captain is currently in County Jail!';
      return null;
    }
    const hydrated = this.hydrateMatchWithPersistentRivals(
      buildDoubleCrossMatch(turncoatId, this.getAverageLevel())
    );
    if (hydrated.rivals.length === 0) {
      this.lastBookingError = 'Booking declined: no eligible rival available for Double-Cross match!';
      return null;
    }
    return hydrated;
  }

  createSteelCageMatch(): MatchDef | null {
    this.lastBookingError = null;
    const eligibleStables = this.data.rivalStables.filter(
      (s) => this.getAvailableMembersForStable(s).length >= 1
    );
    if (eligibleStables.length === 0) {
      this.lastBookingError = 'Booking declined: all rival wrestlers are currently jailed/unavailable!';
      return null;
    }
    const stable = eligibleStables[Math.floor(Math.random() * eligibleStables.length)];
    const effectiveStable: RivalStable = { ...stable, memberIds: this.getAvailableMembersForStable(stable) };
    const built = buildSteelCageMatch(effectiveStable, this.getAverageLevel());
    if (!built) {
      this.lastBookingError = 'Booking declined: no eligible Steel Cage opponent!';
      return null;
    }
    const hydrated = this.hydrateMatchWithPersistentRivals(built);
    return hydrated.rivals.length > 0 ? hydrated : null;
  }

  createHardcoreMatch(): MatchDef | null {
    this.lastBookingError = null;
    const eligibleStables = this.data.rivalStables.filter(
      (s) => this.getAvailableMembersForStable(s).length >= 1
    );
    if (eligibleStables.length === 0) {
      this.lastBookingError = 'Booking declined: all rival wrestlers are currently jailed/unavailable!';
      return null;
    }
    const stable = eligibleStables[Math.floor(Math.random() * eligibleStables.length)];
    const effectiveStable: RivalStable = { ...stable, memberIds: this.getAvailableMembersForStable(stable) };
    const built = buildHardcoreMatch(effectiveStable, this.getAverageLevel());
    if (!built) {
      this.lastBookingError = 'Booking declined: no eligible Hardcore opponent!';
      return null;
    }
    const hydrated = this.hydrateMatchWithPersistentRivals(built);
    return hydrated.rivals.length > 0 ? hydrated : null;
  }

  createEliminationMatch(): MatchDef | null {
    this.lastBookingError = null;
    const rosterSize = this.getActiveRoster().length;
    if (rosterSize < 2) {
      this.lastBookingError = 'Booking declined: an elimination match needs 2 of your wrestlers!';
      return null;
    }
    const eligibleStables = this.data.rivalStables.filter(
      (s) => this.getAvailableMembersForStable(s).length >= 2
    );
    if (eligibleStables.length === 0) {
      this.lastBookingError = 'Booking declined: no rival stable has 2 available wrestlers for an elimination match!';
      return null;
    }
    const stable = eligibleStables[Math.floor(Math.random() * eligibleStables.length)];
    const effectiveStable: RivalStable = { ...stable, memberIds: this.getAvailableMembersForStable(stable) };
    const built = buildEliminationMatch(effectiveStable, this.getAverageLevel(), rosterSize);
    if (!built) {
      this.lastBookingError = 'Booking declined: not enough eligible elimination opponents!';
      return null;
    }
    const hydrated = this.hydrateMatchWithPersistentRivals(built);
    return hydrated.rivals.length === built.rivals.length ? hydrated : null;
  }

  createHandicapMatch(mode: 'handicap_1v2' | 'handicap_2v3'): MatchDef | null {
    this.lastBookingError = null;
    const needed = mode === 'handicap_2v3' ? 3 : 2;
    const eligibleStables = this.data.rivalStables.filter(
      (s) => this.getAvailableMembersForStable(s).length >= needed
    );
    if (eligibleStables.length === 0) {
      this.lastBookingError = `Booking declined: no rival stable has ${needed} distinct available wrestlers for ${mode}!`;
      return null;
    }
    const stable = eligibleStables[Math.floor(Math.random() * eligibleStables.length)];
    const effectiveStable: RivalStable = { ...stable, memberIds: this.getAvailableMembersForStable(stable) };
    const built = buildHandicapMatch(effectiveStable, this.getAverageLevel(), mode);
    if (!built) {
      this.lastBookingError = `Booking declined: insufficient distinct eligible opponents for ${mode}!`;
      return null;
    }
    const hydrated = this.hydrateMatchWithPersistentRivals(built);
    return hydrated.rivals.length >= needed ? hydrated : null;
  }

  // --- Separate Face & Heel Meters (Independent per wrestler; everyone starts Neutral 0/0!) ---

  getMoralityInfo(wrestlerId?: string): {
    value: number;
    face: number;
    heel: number;
    label: string;
    color: string;
    isHeel: boolean;
    isFace: boolean;
  } {
    const targetId = wrestlerId ?? this.data.rosterIds[0];
    const w = this.data.wrestlers[targetId];
    const face = w ? w.faceMeter : this.data.faceMeter ?? 0;
    const heel = w ? w.heelMeter : this.data.heelMeter ?? 0;
    const net = face - heel;
    const prof = w
      ? getWrestlerMoralityProfile(w)
      : { face, heel, label: 'NEUTRAL', color: '#cbd5e1' };

    return {
      value: net,
      face,
      heel,
      label: prof.label,
      color: prof.color,
      isHeel: heel > face && heel >= 10,
      isFace: face >= heel && face >= 10,
    };
  }

  /**
   * Shifts the separate Face or Heel meter on the lead wrestler (and mirrors to global HUD fields):
   * - Positive delta boosts Face/Babyface honor meter (0..100)
   * - Negative delta boosts Heel/Rule-Breaker heat meter (0..100)
   * Both meters rise independently, allowing a "Beloved Rule-Breaker" or "Honorable Villain"!
   */
  adjustMorality(delta: number, reason?: string): number {
    const leadId = this.data.rosterIds[0];
    if (delta > 0) {
      adjustWrestlerMorality(this.data, leadId, delta, 0);
    } else if (delta < 0) {
      adjustWrestlerMorality(this.data, leadId, 0, Math.abs(delta));
    }
    if (reason) {
      const tag = delta >= 0 ? `FACE +${delta}` : `HEEL +${Math.abs(delta)}`;
      this.pushNews(`${tag}: ${reason}`);
    }
    void this.saveNow();
    return this.data.morality;
  }

  adjustIndividualMorality(wrestlerId: string, faceDelta: number, heelDelta: number): void {
    adjustWrestlerMorality(this.data, wrestlerId, faceDelta, heelDelta);
    void this.saveNow();
  }

  // --- Random Dual-Choice Goals (1 Good / Face + 1 Bad / Heel -> Permanent Upgrades!) ---

  ensureGoalOffer(forceNew = false): import('../types').DualGoalOffer {
    if (!forceNew && this.data.activeGoalOffer && !this.data.activeGoalOffer.completed) {
      return this.data.activeGoalOffer;
    }

    const canUpgradeSize = (this.data.maxRosterSize || 4) < 6;
    const rewardPool: Array<{ kind: import('../types').GoalRewardKind; label: string }> = [
      ...(canUpgradeSize ? [{ kind: 'stable_size' as const, label: '+1 MAX STABLE SIZE' }] : []),
      { kind: 'salary_mult' as const, label: '+15% MATCH SALARY' },
      { kind: 'stat_boost' as const, label: '+3 STR & +3 GRP (ALL)' },
    ];
    const pickReward = () => rewardPool[Math.floor(Math.random() * rewardPool.length)];

    const goodPool: Array<Omit<import('../types').DualGoalOption, 'id' | 'alignment' | 'progress' | 'rewardKind' | 'rewardLabel'>> = [
      {
        title: 'CLEAN VICTORY STREAK',
        description: 'Win 1 match cleanly without cheating.',
        kind: 'win_clean',
        target: 1,
        faceDelta: 14,
        heelDelta: 0,
      },
      {
        title: 'IRON DISCIPLINE',
        description: 'Complete 2 gym training sessions (Heavy Bag, Squat Rack, or Drills).',
        kind: 'train_sets',
        target: 2,
        faceDelta: 12,
        heelDelta: 0,
      },
      {
        title: 'MERCIFUL CHAMPION',
        description: 'Win an overworld brawl and SPARE the defeated wrestler.',
        kind: 'spare_rival',
        target: 1,
        faceDelta: 15,
        heelDelta: 0,
      },
      {
        title: 'LOCKER ROOM PEACEMAKER',
        description: 'Break up a fight & smooth things over between brawling wrestlers.',
        kind: 'break_up_fight',
        target: 1,
        faceDelta: 16,
        heelDelta: 0,
      },
    ];

    const badPool: Array<Omit<import('../types').DualGoalOption, 'id' | 'alignment' | 'progress' | 'rewardKind' | 'rewardLabel'>> = [
      {
        title: 'STREET SHAKEDOWN',
        description: 'KO someone in the overworld and ROB them afterward.',
        kind: 'rob_rival',
        target: 1,
        faceDelta: 0,
        heelDelta: 16,
      },
      {
        title: 'HARDCORE MENACE',
        description: 'Swing a weapon (ground pickup or shop weapon) in combat 2 times.',
        kind: 'use_weapon',
        target: 2,
        faceDelta: 0,
        heelDelta: 14,
      },
      {
        title: 'BACKSTAGE ENFORCER',
        description: 'Knock out 1 rival directly in the overworld with Punch/Kick/Weapon.',
        kind: 'overworld_ko',
        target: 1,
        faceDelta: 0,
        heelDelta: 15,
      },
      {
        title: 'NO-DQ DOMINANCE',
        description: 'Win 1 Hardcore, Steel Cage, or Area Street Fight match.',
        kind: 'win_hardcore',
        target: 1,
        faceDelta: 0,
        heelDelta: 14,
      },
    ];

    const gPick = goodPool[Math.floor(Math.random() * goodPool.length)];
    const bPick = badPool[Math.floor(Math.random() * badPool.length)];
    const gRew = pickReward();
    const bRew = pickReward();

    const offer: import('../types').DualGoalOffer = {
      good: {
        ...gPick,
        id: `goal_good_${Date.now()}`,
        alignment: 'good',
        progress: 0,
        rewardKind: gRew.kind,
        rewardLabel: gRew.label,
      },
      bad: {
        ...bPick,
        id: `goal_bad_${Date.now()}`,
        alignment: 'bad',
        progress: 0,
        rewardKind: bRew.kind,
        rewardLabel: bRew.label,
      },
      chosenAlignment: null,
      completed: false,
    };
    this.data.activeGoalOffer = offer;
    void this.saveNow();
    return offer;
  }

  chooseGoal(alignment: 'good' | 'bad'): void {
    const offer = this.ensureGoalOffer();
    offer.chosenAlignment = alignment;
    const chosen = alignment === 'good' ? offer.good : offer.bad;
    this.pushNews(`GOAL ACCEPTED (${alignment === 'good' ? 'FACE' : 'HEEL'}): ${chosen.title} -> ${chosen.rewardLabel}`);
    void this.saveNow();
  }

  recordGoalProgress(kind: import('../types').DualGoalOption['kind'], amount = 1): string | null {
    const offer = this.data.activeGoalOffer;
    if (!offer || offer.completed) return null;

    // Allow progressing whichever goal matches (if player hasn't locked a choice yet, auto-locks on completion!)
    const candidates: Array<{ align: 'good' | 'bad'; opt: import('../types').DualGoalOption }> = [];
    if (!offer.chosenAlignment || offer.chosenAlignment === 'good') {
      candidates.push({ align: 'good', opt: offer.good });
    }
    if (!offer.chosenAlignment || offer.chosenAlignment === 'bad') {
      candidates.push({ align: 'bad', opt: offer.bad });
    }

    for (const { align, opt } of candidates) {
      if (opt.kind !== kind) continue;
      opt.progress = Math.min(opt.target, opt.progress + amount);
      if (opt.progress >= opt.target) {
        offer.chosenAlignment = align;
        offer.completed = true;
        this.data.goalsCompleted += 1;
        if (opt.faceDelta > 0) this.adjustMorality(opt.faceDelta);
        if (opt.heelDelta > 0) this.adjustMorality(-opt.heelDelta);

        let upgradeMsg = opt.rewardLabel;
        if (opt.rewardKind === 'stable_size') {
          this.data.maxRosterSize = Math.min(6, (this.data.maxRosterSize || 4) + 1);
          upgradeMsg = `MAX STABLE SIZE INCREASED TO ${this.data.maxRosterSize}!`;
        } else if (opt.rewardKind === 'salary_mult') {
          this.data.salaryMultiplier = Math.round(((this.data.salaryMultiplier || 1.0) + 0.15) * 100) / 100;
          upgradeMsg = `MATCH SALARY MULTIPLIER NOW ${Math.round(this.data.salaryMultiplier * 100)}%!`;
        } else {
          for (const id of this.data.rosterIds) {
            const w = this.data.wrestlers[id];
            if (w) {
              w.strike += 3;
              w.grapple += 3;
              w.bonusStrike += 3;
              w.bonusGrapple += 3;
            }
          }
          upgradeMsg = `ALL STABLEMATES GAINED +3 STRIKE & +3 GRAPPLE!`;
        }

        const msg = `GOAL COMPLETE: ${opt.title}! ${upgradeMsg}`;
        this.pushNews(msg);
        // Roll a fresh dual-choice goal pair right away!
        this.ensureGoalOffer(true);
        void this.saveNow();
        return msg;
      }
    }
    void this.saveNow();
    return null;
  }

  // --- Hardcore Weapons System (Ground Pickups + Signature Shop Weapons) ---

  getEquippedWeapon(): { owned: import('../types').OwnedWeapon; def: import('../types').WeaponDef } | null {
    if (!this.data.equippedWeaponUid) return null;
    const owned = this.data.weapons.find((w) => w.uid === this.data.equippedWeaponUid && w.durability > 0);
    if (!owned) {
      this.data.equippedWeaponUid = null;
      return null;
    }
    const def = WEAPON_CATALOG[owned.weaponId];
    if (!def) return null;
    return { owned, def };
  }

  setWrestlerEquippedWeapon(wrestlerId: string, weaponId: string | null): void {
    const w = this.data.wrestlers[wrestlerId];
    if (!w) return;
    w.equippedWeaponId = weaponId;
    void this.saveNow();
  }

  private syncLeadEquippedWeapon(): void {
    const leadId = this.data.rosterIds[0];
    const leadW = leadId ? this.data.wrestlers[leadId] : undefined;
    if (!leadW) return;
    const owned = this.data.equippedWeaponUid
      ? this.data.weapons.find((w) => w.uid === this.data.equippedWeaponUid && w.durability > 0)
      : undefined;
    leadW.equippedWeaponId = owned ? owned.weaponId : null;
  }

  buyWeapon(weaponId: string): { ok: boolean; reason?: string } {
    const def = WEAPON_CATALOG[weaponId];
    if (!def || def.category !== 'shop') return { ok: false, reason: 'Invalid weapon' };
    if (this.data.cash < def.cost) return { ok: false, reason: `Needs $${def.cost}` };
    if (this.data.weapons.length >= 12) return { ok: false, reason: 'Arsenal full (12/12)' };
    this.data.cash -= def.cost;
    const uid = `wpn_${weaponId}_${Date.now()}_${Math.floor(Math.random() * 999)}`;
    this.data.weapons.push({
      uid,
      weaponId: def.id,
      durability: def.maxDurability,
      maxDurability: def.maxDurability,
    });
    this.data.equippedWeaponUid = uid;
    this.syncLeadEquippedWeapon();
    this.pushNews(`BOUGHT WEAPON! ${def.name} (BRU ${def.brutality} • SHK ${def.shockValue} • ${def.maxDurability} uses)`);
    void this.saveNow();
    return { ok: true };
  }

  pickupGroundWeapon(weaponId: string): { ok: boolean; uid?: string; def?: import('../types').WeaponDef } {
    const def = WEAPON_CATALOG[weaponId];
    if (!def) return { ok: false };
    // Replace the oldest ground pickup if the arsenal is full so picking up ground weapons always feels snappy
    if (this.data.weapons.length >= 12) {
      const pickupIdx = this.data.weapons.findIndex((w) => GROUND_WEAPONS.some((g) => g.id === w.weaponId));
      if (pickupIdx >= 0) this.data.weapons.splice(pickupIdx, 1);
      else this.data.weapons.shift();
    }
    const uid = `wpn_${weaponId}_${Date.now()}_${Math.floor(Math.random() * 999)}`;
    this.data.weapons.push({
      uid,
      weaponId: def.id,
      durability: def.maxDurability,
      maxDurability: def.maxDurability,
    });
    this.data.equippedWeaponUid = uid;
    this.syncLeadEquippedWeapon();
    void this.saveNow();
    return { ok: true, uid, def };
  }

  equipWeapon(uid: string | null): void {
    if (uid === null) {
      this.data.equippedWeaponUid = null;
    } else if (this.data.weapons.some((w) => w.uid === uid && w.durability > 0)) {
      this.data.equippedWeaponUid = uid;
    }
    this.syncLeadEquippedWeapon();
    void this.saveNow();
  }

  consumeWeaponUse(uid: string): { broken: boolean; remaining: number; def?: import('../types').WeaponDef } {
    const idx = this.data.weapons.findIndex((w) => w.uid === uid);
    if (idx < 0) return { broken: true, remaining: 0 };
    const owned = this.data.weapons[idx];
    const def = WEAPON_CATALOG[owned.weaponId];
    owned.durability = Math.max(0, owned.durability - 1);
    const broken = owned.durability <= 0;
    if (broken) {
      this.data.weapons.splice(idx, 1);
      if (this.data.equippedWeaponUid === uid) {
        this.data.equippedWeaponUid = this.data.weapons[0]?.uid ?? null;
      }
    }
    this.syncLeadEquippedWeapon();
    this.recordGoalProgress('use_weapon', 1);
    void this.saveNow();
    return { broken, remaining: owned.durability, def };
  }

  // --- Infighting Mediation & Loyalty Choices ---

  resolveInfighting(
    fighterAId: string,
    fighterBId: string,
    choice: 'break_up' | 'reconcile' | 'side_a' | 'side_b' | 'let_fight' | 'expel_a' | 'expel_b'
  ): string {
    const leadId = this.data.rosterIds[0];
    const wA = this.data.wrestlers[fighterAId];
    const wB = this.data.wrestlers[fighterBId];
    const nameA = WRESTLER_TEMPLATES[fighterAId]?.name ?? 'Wrestler A';
    const nameB = WRESTLER_TEMPLATES[fighterBId]?.name ?? 'Wrestler B';
    let summary = '';

    if (choice === 'break_up' || choice === 'reconcile') {
      const isReconcile = choice === 'reconcile';
      if (wA) wA.loyalty = Math.min(100, wA.loyalty + (isReconcile ? 12 : 8));
      if (wB) wB.loyalty = Math.min(100, wB.loyalty + (isReconcile ? 12 : 8));
      const pairAB = getOrCreateRelationship(this.data, fighterAId, fighterBId);
      pairAB.affinity = Math.min(100, pairAB.affinity + (isReconcile ? 18 : 10));
      pairAB.grudgeLevel = Math.max(0, pairAB.grudgeLevel - (isReconcile ? 20 : 12));
      pairAB.lastNote = isReconcile
        ? 'Reconciled after locker room dispute'
        : 'Fight physically broken up by captain';
      if (leadId !== fighterAId) {
        const pLA = getOrCreateRelationship(this.data, leadId, fighterAId);
        pLA.affinity = Math.min(100, pLA.affinity + 8);
      }
      if (leadId !== fighterBId) {
        const pLB = getOrCreateRelationship(this.data, leadId, fighterBId);
        pLB.affinity = Math.min(100, pLB.affinity + 8);
      }
      this.adjustMorality(isReconcile ? 10 : 7, `Mediated dispute between ${nameA} and ${nameB}!`);
      this.recordGoalProgress('break_up_fight', 1);
      summary = isReconcile
        ? `RECONCILED! Smoothed things over between ${nameA} & ${nameB} (+18 Pair Affinity, +12 Loyalty, +10 Face)!`
        : `BROKEN UP! Physically separated ${nameA} & ${nameB} (+10 Pair Affinity, +8 Loyalty, +7 Face)!`;
    } else if (choice === 'side_a') {
      if (wA) wA.loyalty = Math.min(100, wA.loyalty + 16);
      if (wB) wB.loyalty = Math.max(0, wB.loyalty - 18);
      const pLA = getOrCreateRelationship(this.data, leadId, fighterAId);
      pLA.affinity = Math.min(100, pLA.affinity + 18);
      pLA.chemistry = Math.min(100, pLA.chemistry + 6);
      pLA.lastNote = `Captain backed ${nameA} in dispute`;
      recordConflict(this.data, leadId, fighterBId, 24, `Captain sided with ${nameA} against ${nameB}`);
      recordConflict(this.data, fighterAId, fighterBId, 16, `Dispute escalated when captain backed ${nameA}`);
      this.adjustMorality(-5, `Took ${nameA}'s side against ${nameB}.`);
      summary = `BACKED ${nameA.toUpperCase()}! (+18 Affinity / +16 Loyalty for ${nameA}; -24 Affinity / -18 Loyalty for ${nameB}).`;
    } else if (choice === 'side_b') {
      if (wB) wB.loyalty = Math.min(100, wB.loyalty + 16);
      if (wA) wA.loyalty = Math.max(0, wA.loyalty - 18);
      const pLB = getOrCreateRelationship(this.data, leadId, fighterBId);
      pLB.affinity = Math.min(100, pLB.affinity + 18);
      pLB.chemistry = Math.min(100, pLB.chemistry + 6);
      pLB.lastNote = `Captain backed ${nameB} in dispute`;
      recordConflict(this.data, leadId, fighterAId, 24, `Captain sided with ${nameB} against ${nameA}`);
      recordConflict(this.data, fighterAId, fighterBId, 16, `Dispute escalated when captain backed ${nameB}`);
      this.adjustMorality(-5, `Took ${nameB}'s side against ${nameA}.`);
      summary = `BACKED ${nameB.toUpperCase()}! (+18 Affinity / +16 Loyalty for ${nameB}; -24 Affinity / -18 Loyalty for ${nameA}).`;
    } else if (choice === 'expel_a' || choice === 'expel_b') {
      const expelledId = choice === 'expel_a' ? fighterAId : fighterBId;
      const keptId = choice === 'expel_a' ? fighterBId : fighterAId;
      const expelledName = choice === 'expel_a' ? nameA : nameB;
      const keptName = choice === 'expel_a' ? nameB : nameA;
      this.dismissWrestler(expelledId, `Expelled after infighting with ${keptName}`);
      recordConflict(this.data, fighterAId, fighterBId, 30, `${expelledName} expelled over dispute`);
      const pKept = getOrCreateRelationship(this.data, leadId, keptId);
      pKept.affinity = Math.min(100, pKept.affinity + 10);
      this.adjustMorality(-6, `Expelled ${expelledName} after locker room brawl!`);
      summary = `EXPELLED ${expelledName.toUpperCase()}! They left with all stats/belts intact and a lasting grudge!`;
    } else {
      if (wA) wA.loyalty = Math.max(0, wA.loyalty - 10);
      if (wB) wB.loyalty = Math.max(0, wB.loyalty - 10);
      recordConflict(this.data, fighterAId, fighterBId, 22, 'Ignored brawl escalated into lasting grudge');
      this.adjustMorality(-8, `Ignored brawl between ${nameA} and ${nameB}!`);
      summary = `IGNORED! ${nameA} & ${nameB} brawled it out (-22 Pair Affinity, -10 Loyalty each, +8 Heel).`;
    }
    void this.saveNow();
    return summary;
  }

  // --- Post-Match Celebration / Humiliation (Morality-Tied) ---

  rollPostMatchMoment(): {
    kind: 'celebration' | 'humiliation';
    title: string;
    description: string;
    moralityDelta: number;
    popDelta: number;
  } {
    const isHeel = this.data.morality < 0;
    if (isHeel) {
      const humiliations = [
        {
          title: 'POST-BELL CHAIR BEATDOWN!',
          description: 'You fold a steel chair over your fallen rival after the 3-count while the crowd rains down boos!',
          moralityDelta: -4,
          popDelta: -2,
        },
        {
          title: 'MOCKING FOOT-ON-CHEST POSE!',
          description: 'You plant a boot on your defeated opponent’s chest and trash-talk the front row!',
          moralityDelta: -3,
          popDelta: -1,
        },
        {
          title: 'RUTHLESS SPOTLIGHT STEAL!',
          description: 'You snatch the house mic and bury your rival’s entire stable in front of the cameras!',
          moralityDelta: -4,
          popDelta: -2,
        },
        {
          title: 'STOMP-OUT HUMILIATION!',
          description: 'You toss your defeated rival under the bottom rope and laugh as security scrambles!',
          moralityDelta: -5,
          popDelta: -2,
        },
      ];
      const pick = humiliations[Math.floor(Math.random() * humiliations.length)];
      this.adjustMorality(pick.moralityDelta);
      this.data.popularity = Math.max(0, this.data.popularity + pick.popDelta);
      return { kind: 'humiliation', ...pick };
    }

    const celebrations = [
      {
        title: 'TURNBUCKLE CROWD SALUTE!',
        description: 'You climb the top turnbuckle and pump your fists as the entire arena chants your name!',
        moralityDelta: 3,
        popDelta: 3,
      },
      {
        title: 'RINGSIDE HIGH-FIVE LAP!',
        description: 'You slap hands with fans all around the guardrail in a pure babyface celebration!',
        moralityDelta: 4,
        popDelta: 4,
      },
      {
        title: 'RESPECTFUL HANDSHAKE!',
        description: 'You help your beaten opponent to their feet and shake hands — the crowd applauds!',
        moralityDelta: 5,
        popDelta: 3,
      },
      {
        title: 'PYRO VICTORY POSE-DOWN!',
        description: 'Gold sparks erupt behind you as you strike a championship pose center-ring!',
        moralityDelta: 2,
        popDelta: 4,
      },
    ];
    const pick = celebrations[Math.floor(Math.random() * celebrations.length)];
    this.adjustMorality(pick.moralityDelta);
    this.data.popularity += pick.popDelta;
    this.checkPopularityTitleShots();
    return { kind: 'celebration', ...pick };
  }

  /** Returns true if a given wrestler currently holds a physical championship belt. */
  isWrestlerChampion(wrestlerId: string): boolean {
    return isWrestlerBeltHolder(this.data, wrestlerId);
  }

  createAreaMatch(
    areaMatchType: AreaMatchType,
    opponentId: string,
    opts: { isFanChallenge?: boolean; isJailBreak?: boolean; stableId?: string | null } = {}
  ): MatchDef {
    const stable = opts.stableId
      ? this.data.rivalStables.find((s) => s.id === opts.stableId) ?? null
      : null;
    return buildAreaMatch(areaMatchType, opponentId, this.getAverageLevel(), {
      isFanChallenge: opts.isFanChallenge,
      isJailBreak: opts.isJailBreak,
      stable,
    });
  }

  createJailbreakRiot(targetId?: string, isStablemate = false): MatchDef {
    return buildJailbreakRiotMatch(
      targetId,
      this.getAverageLevel(),
      this.getActiveRoster().length,
      { isStablemate, wantedLevel: this.data.wantedLevel }
    );
  }

  saveCustomAppearance(wrestlerId: string, appearance: WrestlerAppearance): void {
    this.data.customAppearances[wrestlerId] = { ...appearance };
    void this.saveNow();
  }

  setCurrentRoom(room: OverworldRoomId): void {
    this.data.currentRoom = room;
    void this.saveNow();
  }

  buildRoomEncounter(
    wrestlerId: string,
    stableId: string | null,
    roomId: OverworldRoomId,
    opts: { isFan?: boolean; isJailed?: boolean } = {}
  ): RovingAltercation {
    const wantedRiskBonus = this.data.wantedLevel * 0.05;
    if (roomId === 'dojo' || roomId === 'arena') {
      const base = this.buildRovingAltercation(wrestlerId, stableId);
      return {
        ...base,
        roomId,
        canRob: true,
        robCash: roomId === 'arena' ? 65 : 45,
        arrestRisk: Math.min(0.85, Math.max(0.12, 0.32 + wantedRiskBonus - this.data.ruleBreakerLevel * 0.04)),
      };
    }

    const tpl = WRESTLER_TEMPLATES[wrestlerId] ?? ALL_WRESTLER_LIST[5];
    if (roomId === 'jail' && opts.isJailed) {
      const isLockedStablemate = this.data.rosterIds.includes(wrestlerId) && this.isWrestlerJailed(wrestlerId);
      const bailCost = isLockedStablemate
        ? 50 + this.data.wantedLevel * 15
        : Math.max(55, Math.round(tpl.recruitCost * 0.78) + this.data.wantedLevel * 10);
      return {
        wrestlerId,
        stableId: null,
        kind: 'jail_inmate',
        roomId: 'jail',
        areaMatchType: 'cellblock_brawl',
        bailCost,
        isLockedStablemate,
        canRob: false,
      };
    }

    if (roomId === 'streets' && opts.isFan) {
      return {
        wrestlerId,
        stableId: null,
        kind: 'fan_challenge',
        roomId: 'streets',
        areaMatchType: 'street_fight',
        canRob: true,
        robCash: 55,
        arrestRisk: Math.max(0.12, 0.30 - this.data.ruleBreakerLevel * 0.04),
      };
    }

    const areaMap: Record<'streets' | 'jail' | 'bank' | 'grocery', AreaMatchType> = {
      streets: 'street_fight',
      jail: 'cellblock_brawl',
      bank: 'vault_heist',
      grocery: 'supermarket_brawl',
    };
    const robCashMap: Record<'streets' | 'jail' | 'bank' | 'grocery', number> = {
      streets: 60,
      jail: 40,
      bank: 130,
      grocery: 50,
    };
    const riskMap: Record<'streets' | 'jail' | 'bank' | 'grocery', number> = {
      streets: 0.30,
      jail: 0.55,
      bank: 0.48,
      grocery: 0.32,
    };

    return {
      wrestlerId,
      stableId,
      kind: 'area_challenge',
      roomId,
      areaMatchType: areaMap[roomId],
      canRob: roomId !== 'jail',
      robCash: robCashMap[roomId],
      arrestRisk: Math.max(0.14, riskMap[roomId] - this.data.ruleBreakerLevel * 0.04),
    };
  }

  // --- Jail, Fibonacci Sentence Timer, Morality Reduction, Cellmate & Cop Wrestlers ---

  getFibonacciSentenceMinutes(offenseNumber: number): number {
    return getFibonacciMinutes(offenseNumber);
  }

  getMoralitySentenceReductionPct(wrestlerId?: string): number {
    const id = wrestlerId ?? this.data.rosterIds[0];
    const w = this.data.wrestlers[id];
    return getFaceSentenceReductionPct(w ? w.faceMeter : this.data.faceMeter ?? 0);
  }

  imprisonWrestlerById(wrestlerId: string, reason: string): import('../types').JailSentenceState | null {
    const sentence = imprisonWrestler(this.data, wrestlerId, reason);
    void this.saveNow();
    return sentence;
  }

  releaseWrestlerById(wrestlerId: string, dest: OverworldRoomId = 'streets'): void {
    releaseWrestlerFromJail(this.data, wrestlerId, dest);
    void this.saveNow();
  }

  imprisonPlayer(reason: string): import('../types').JailSentenceState {
    const leadId = this.data.rosterIds[0] ?? 'rocco';
    const sentence = imprisonWrestler(this.data, leadId, reason)!;
    this.data.guard = { signed: false, insulted: false };
    void this.saveNow();
    return sentence;
  }

  /** An autograph for the man on the desk. False if he already has one. */
  signForGuard(): boolean {
    if (this.data.guard.signed) return false;
    this.data.guard.signed = true;
    this.data.popularity += GUARD.autographPopularity;
    this.checkPopularityTitleShots();
    this.stretchSentence(1 - GUARD.autographTime);
    this.adjustMorality(GUARD.autographFace, 'Signed an autograph for a jail guard');
    void this.saveNow();
    return true;
  }

  mouthOffToGuard(): boolean {
    if (this.data.guard.insulted) return false;
    this.data.guard.insulted = true;
    this.stretchSentence(1 + GUARD.insultTime);
    this.adjustMorality(-GUARD.insultHeel, 'Mouthed off at a jail guard');
    void this.saveNow();
    return true;
  }

  private stretchSentence(by: number): void {
    const s = this.data.jailSentence;
    if (!this.data.inJail || !s) return;
    s.remainingSeconds = Math.max(5, Math.round(s.remainingSeconds * by));
    const record = this.data.wrestlers[this.data.rosterIds[0]]?.criminalRecord?.sentence;
    if (record) record.remainingSeconds = s.remainingSeconds;
  }

  tickJailSentence(dtSeconds: number): boolean {
    // Also tick all incarcerated NPC / rival wrestlers so they serve time and re-enter the world!
    const releasedNpcs = tickAllJailSentences(this.data, dtSeconds);
    for (const name of releasedNpcs) {
      this.pushNews(`RELEASED! ${name} finished their jail sentence and returned to the streets!`);
    }

    if (!this.data.inJail) return false;
    if (!this.data.jailSentence) {
      this.imprisonPlayer('County Jail Lockdown');
      return false;
    }
    this.data.jailSentence.remainingSeconds = Math.max(
      0,
      this.data.jailSentence.remainingSeconds - dtSeconds
    );
    const leadW = this.data.wrestlers[this.data.rosterIds[0]];
    if (leadW?.criminalRecord?.sentence) {
      leadW.criminalRecord.sentence.remainingSeconds = this.data.jailSentence.remainingSeconds;
    }
    if (this.data.jailSentence.remainingSeconds <= 0) {
      releaseWrestlerFromJail(this.data, this.data.rosterIds[0], 'dojo');
      this.pushNews('TIME SERVED! Your sentence is complete — released from County Jail!');
      void this.saveNow();
      return true;
    }
    return false;
  }

  interactWithCellmate(action: 'befriend' | 'antagonize'): {
    affinity: number;
    status: 'neutral' | 'friend' | 'enemy';
    message: string;
  } {
    const s = this.data.jailSentence;
    if (!s) return { affinity: 0, status: 'neutral', message: 'No cellmate.' };
    const leadId = this.data.rosterIds[0];
    const name = WRESTLER_TEMPLATES[s.cellmateId]?.name ?? 'Cellmate';
    const rel = getOrCreateRelationship(this.data, leadId, s.cellmateId);

    if (action === 'befriend') {
      s.cellmateAffinity = Math.min(100, s.cellmateAffinity + 28);
      rel.affinity = Math.min(100, rel.affinity + 24);
      rel.chemistry = Math.min(100, rel.chemistry + 6);
      rel.lastNote = 'Bonded as cellmates in County Jail';
      this.adjustMorality(3);
    } else {
      s.cellmateAffinity = Math.max(-100, s.cellmateAffinity - 32);
      recordConflict(this.data, leadId, s.cellmateId, 28, 'Antagonized cellmate in County Jail');
      this.adjustMorality(-4);
    }

    if (s.cellmateAffinity >= 40) {
      s.cellmateStatus = 'friend';
    } else if (s.cellmateAffinity <= -30) {
      s.cellmateStatus = 'enemy';
    } else {
      s.cellmateStatus = 'neutral';
    }

    const message =
      action === 'befriend'
        ? s.cellmateStatus === 'friend'
          ? `${name} is now your PRISON FRIEND! They'll watch your back!`
          : `You shared stories & snacks with ${name} (+28 Affinity, +3 Face).`
        : s.cellmateStatus === 'enemy'
        ? `${name} is now your CELLBLOCK ENEMY! Watch your back!`
        : `You shoved ${name} off the bunk (-32 Affinity, +4 Heel).`;

    this.pushNews(`CELL #2: ${message}`);
    void this.saveNow();
    return { affinity: s.cellmateAffinity, status: s.cellmateStatus, message };
  }

  bribeCopsForRelease(): { ok: boolean; cost: number; reason?: string } {
    const cost = 65 + this.data.wantedLevel * 20;
    if (this.data.cash < cost) return { ok: false, cost, reason: `Needs $${cost}` };
    this.data.cash -= cost;
    releaseWrestlerFromJail(this.data, this.data.rosterIds[0], 'dojo');
    this.adjustMorality(-10);
    this.pushNews(`BRIBED COP WRESTLERS ($${cost})! Walked out early (+10 Heel)!`);
    void this.saveNow();
    return { ok: true, cost };
  }

  createCopWrestlerMatch(): MatchDef {
    const avgLevel = this.getAverageLevel();
    const buildCop = (tpl: WrestlerTemplate, uid: string): import('../types').RivalUnitDef => ({
      id: uid,
      name: tpl.name,
      title: 'County Riot Police',
      styles: ['Powerhouse', 'Strong Style'],
      spriteKey: tpl.spriteKey,
      nativeFacing: tpl.nativeFacing,
      heightScale: tpl.heightScale,
      appearance: tpl.appearance,
      maxHp: Math.round(92 + avgLevel * 12),
      maxSta: 95,
      strike: Math.round(14 + avgLevel * 2.2),
      grapple: Math.round(14 + avgLevel * 2.2),
      def: Math.round(9 + avgLevel * 1.4),
      spd: 11,
      signatureName: 'Nightstick Slam',
    });

    const isTwoCops = avgLevel >= 2 || this.data.rosterIds.length >= 2;
    const rivals = isTwoCops
      ? [
          buildCop(STAFF.officer, 'cop_officer'),
          buildCop(STAFF.captain, 'cop_captain'),
        ]
      : [buildCop(STAFF.officer, 'cop_officer')];

    return {
      id: `cop_parole_${Date.now()}`,
      venueId: 'warehouse',
      name: 'COP WRESTLER PAROLE BOUT!',
      venueName: 'County Jail Yard',
      bgKey: 'arena_warehouse',
      bgmKey: 'bgm_battle',
      format: isTwoCops ? 'handicap_1v2' : '1v1',
      formatLabel: isTwoCops ? '1v2 COP WRESTLERS (PAROLE)' : '1v1 COP WRESTLER (PAROLE)',
      activeSlots: 1,
      playerSlots: 1,
      rivalSlots: isTwoCops ? 2 : 1,
      minPartySize: 1,
      recommendedLevel: avgLevel,
      description: 'Beat the Cop Wrestlers to earn immediate early release!',
      isChampionship: false,
      isJailBreak: true,
      isHardcore: true,
      areaMatchType: 'cellblock_brawl',
      rewardCash: 80,
      rewardXp: 70 + avgLevel * 10,
      rivals,
    };
  }

  createPrisonHitMatch(targetWrestlerId?: string): MatchDef {
    const targetId =
      targetWrestlerId ??
      this.data.jailSentence?.cellmateId ??
      this.data.jailedWrestlerIds[0] ??
      ALL_WRESTLER_LIST[12].id;
    this.adjustMorality(-12, 'Accepted Cop Wrestlers dirty prison hit stipulation!');
    const match = this.createAreaMatch('cellblock_brawl', targetId);
    match.name = 'PRISON YARD HIT (COP STIPULATION)';
    match.formatLabel = '1v1 PRISON HIT (EARLY RELEASE)';
    match.isJailBreak = true;
    match.isHardcore = true;
    return match;
  }

  attemptRobNpc(roomId: OverworldRoomId): {
    success: boolean;
    arrested: boolean;
    cashStolen: number;
    popLost: number;
    newRuleBreakerLevel: number;
    leveledUp: boolean;
    sentence?: import('../types').JailSentenceState;
  } {
    const baseRisk =
      roomId === 'bank' ? 0.48 : roomId === 'grocery' ? 0.32 : roomId === 'streets' ? 0.30 : 0.34;
    const effectiveRisk = Math.min(
      0.88,
      Math.max(0.14, baseRisk + this.data.wantedLevel * 0.05 - this.data.ruleBreakerLevel * 0.04)
    );

    const popLost = 8;
    this.data.popularity = Math.max(0, this.data.popularity - popLost);
    this.adjustMorality(-15);
    this.data.cheatCount += 1;
    this.data.ruleBreakerXp += 2;
    const prevLv = this.data.ruleBreakerLevel;
    const nextLv = Math.min(5, Math.floor(this.data.ruleBreakerXp / 2));
    this.data.ruleBreakerLevel = nextLv;
    const leadW = this.data.wrestlers[this.data.rosterIds[0]];
    if (leadW) {
      leadW.ruleBreakerXp = this.data.ruleBreakerXp;
      leadW.ruleBreakerLevel = nextLv;
    }
    const leveledUp = nextLv > prevLv;

    const arrested = Math.random() < effectiveRisk;
    if (arrested) {
      const fine = Math.min(this.data.cash, 20 + this.data.wantedLevel * 10);
      this.data.cash = Math.max(0, this.data.cash - fine);
      this.data.wantedLevel = Math.min(5, this.data.wantedLevel + 1);
      const sentence = this.imprisonPlayer(`Caught robbing in ${roomId.toUpperCase()}`);
      const freeAllies = this.data.rosterIds
        .slice(1)
        .filter((id) => !this.isWrestlerJailed(id) && id !== this.data.pendingDoubleCrossId);
      let pinchedName = '';
      if (freeAllies.length > 0 && Math.random() < 0.55) {
        const pinchedId = freeAllies[Math.floor(Math.random() * freeAllies.length)];
        imprisonWrestler(this.data, pinchedId, `Accomplice in ${roomId.toUpperCase()} robbery`);
        pinchedName = ` ${WRESTLER_TEMPLATES[pinchedId]?.name ?? 'A stablemate'} was locked in a cell too!`;
      }
      this.pushNews(
        `ARRESTED! Put in County Jail (Offense #${sentence.offenseNumber}: ${sentence.baseMinutes}m${
          sentence.reductionPct > 0 ? ` -${sentence.reductionPct}% Face Buff` : ''
        })!${pinchedName}`
      );
      void this.saveNow();
      return {
        success: false,
        arrested: true,
        cashStolen: 0,
        popLost,
        newRuleBreakerLevel: nextLv,
        leveledUp,
        sentence,
      };
    }

    const baseCash = roomId === 'bank' ? 115 : roomId === 'streets' ? 58 : roomId === 'grocery' ? 48 : 45;
    const cashStolen = baseCash + Math.floor(Math.random() * 28);
    this.data.cash += cashStolen;
    this.recordGoalProgress('rob_rival', 1);
    this.pushNews(
      `HEIST! Robbed $${cashStolen} in ${roomId.toUpperCase()}! (-${popLost} POP, +15 Heel, Rule Breaker LV ${nextLv})`
    );
    void this.saveNow();
    return {
      success: true,
      arrested: false,
      cashStolen,
      popLost,
      newRuleBreakerLevel: nextLv,
      leveledUp,
    };
  }

  payOwnBail(): { ok: boolean; paid: number; reason?: string } {
    if (!this.data.inJail) return { ok: true, paid: 0 };
    const bailDue = 40 + this.data.wantedLevel * 15;
    if (this.data.cash < bailDue) {
      return { ok: false, paid: 0, reason: `Needs $${bailDue}` };
    }
    this.data.cash = Math.max(0, this.data.cash - bailDue);
    releaseWrestlerFromJail(this.data, this.data.rosterIds[0], 'dojo', 'bail');
    this.pushNews(`POSTED BAIL ($${bailDue})! Back on the streets!`);
    void this.saveNow();
    return { ok: true, paid: bailDue };
  }

  bailOutStablemate(wrestlerId: string): { ok: boolean; reason?: string } {
    if (!this.isWrestlerJailed(wrestlerId) || !this.data.rosterIds.includes(wrestlerId)) {
      return { ok: false, reason: 'Not in jail' };
    }
    const cost = 50 + this.data.wantedLevel * 15;
    if (this.data.cash < cost) return { ok: false, reason: `Needs $${cost}` };
    this.data.cash -= cost;
    const tpl = WRESTLER_TEMPLATES[wrestlerId];
    this.pushNews(`BAILED OUT STABLEMATE! Paid $${cost} to free ${tpl?.name ?? 'stablemate'} cleanly.`);
    releaseWrestlerFromJail(this.data, wrestlerId, this.data.currentRoom, 'bail');
    const w = this.data.wrestlers[wrestlerId];
    if (w) w.loyalty = Math.min(100, w.loyalty + 10);
    recordOverworldAssist(this.data, this.data.rosterIds[0], wrestlerId, 'Paid bail to free stablemate');
    void this.saveNow();
    return { ok: true };
  }

  clearWantedWarrant(): { ok: boolean; reason?: string; cost?: number } {
    if (this.data.wantedLevel <= 0) return { ok: false, reason: 'No active warrant' };
    const cost = this.data.wantedLevel * 45;
    if (this.data.cash < cost) return { ok: false, reason: `Needs $${cost}` };
    this.data.cash -= cost;
    this.data.wantedLevel = 0;
    this.pushNews(`WARRANT CLEARED ($${cost})! Police Heat reset to 0.`);
    void this.saveNow();
    return { ok: true, cost };
  }

  // The desk reaches everyone, even when the three painted cells are full.
  visitableInmateIds(): string[] {
    return this.data.jailedWrestlerIds.filter((id) => !this.data.rosterIds.includes(id));
  }

  payBailOnly(id: string): { ok: boolean; reason?: string } {
    if (!this.visitableInmateIds().includes(id)) return { ok: false, reason: 'Not a jailed rival' };
    const cost = this.buildRoomEncounter(id, null, 'jail', { isJailed: true }).bailCost!;
    if (this.data.cash < cost) return { ok: false, reason: `Needs $${cost}` };
    this.data.cash -= cost;
    releaseWrestlerFromJail(this.data, id, 'arena', 'bail');
    this.pushNews(`Paid $${cost} to free ${WRESTLER_TEMPLATES[id].name}. No change of stable.`);
    void this.saveNow();
    return { ok: true };
  }

  bailOutWrestler(wrestlerId: string, bailCost: number): { ok: boolean; reason?: string } {
    const maxRoster = this.data.maxRosterSize || 4;
    if (this.data.rosterIds.length >= maxRoster) {
      return { ok: false, reason: `Stable full (${maxRoster}/${maxRoster})` };
    }
    if (this.data.rosterIds.includes(wrestlerId)) return { ok: false, reason: 'Already in stable' };
    const revengeBlock = this.getActiveRevengePactBlockingTarget(wrestlerId);
    if (revengeBlock) {
      this.lastBookingError = revengeBlock.reason;
      this.pushNews(revengeBlock.reason);
      return { ok: false, reason: revengeBlock.reason };
    }
    if (this.data.cash < bailCost) return { ok: false, reason: `Needs $${bailCost}` };

    const ok = this.recruitWrestlerWithCondition(wrestlerId, {
      costCash: bailCost,
      initialLoyalty: 80,
    });
    if (!ok) return { ok: false, reason: this.lastBookingError ?? 'Could not recruit' };
    releaseWrestlerFromJail(this.data, wrestlerId, 'dojo', 'bail');

    recordOverworldAssist(this.data, this.data.rosterIds[0], wrestlerId, 'Paid bail & recruited from County Jail');
    const tpl = WRESTLER_TEMPLATES[wrestlerId];
    const taken = new Set<string>([
      ...this.data.rosterIds,
      ...this.data.dojoScoutIds,
      ...this.data.jailedWrestlerIds,
    ]);
    this.data.rivalStables.forEach((s) => s.memberIds.forEach((id) => taken.add(id)));
    const nextInmate = pickDojoScouts(taken, 1)[0];
    if (nextInmate) {
      imprisonWrestler(this.data, nextInmate, 'Disorderly conduct');
    }

    this.pushNews(`BAILED OUT! ${tpl?.name ?? 'Inmate'} joined ${this.data.stableName} with 80 Loyalty!`);
    void this.saveNow();
    return { ok: true };
  }

  hireProtection(): { ok: boolean; reason?: string } {
    const cost = 75;
    if (this.data.cash < cost) return { ok: false, reason: `Needs $${cost}` };
    this.data.cash -= cost;
    this.data.protectionMatches += 3;
    this.pushNews(`SECURITY HIRED! Bodyguards will block ambushes for 3 matches ($${cost}).`);
    void this.saveNow();
    return { ok: true };
  }

  consumeProtectionCharge(): boolean {
    if (this.data.protectionMatches <= 0) return false;
    this.data.protectionMatches -= 1;
    void this.saveNow();
    return true;
  }

  // --- Closet, Team Theme, Managers & Rule Breaker ---

  /** A stable dresses alike: yours like its captain or in the bought scheme, a rival's in its own colour. */
  inStableGear(wrestlerId: string, appearance: WrestlerAppearance): WrestlerAppearance {
    if (this.data.rosterIds.includes(wrestlerId)) {
      if (this.data.teamColorId === 'mixed') return appearance;
      const captain = (WRESTLER_TEMPLATES[this.data.rosterIds[0]] ?? WRESTLER_TEMPLATES.rocco).appearance;
      const scheme = TEAM_COLOR_SCHEMES.find((c) => c.id === this.data.teamColorId);
      const bought = scheme && scheme.tint !== null ? scheme.accentColor : undefined;
      return {
        ...appearance,
        primaryColor: bought ?? captain.primaryColor,
        secondaryColor: captain.secondaryColor,
        bootColor: captain.bootColor,
      };
    }
    const stable = this.data.rivalStables.find((s) => s.memberIds.includes(wrestlerId));
    if (!stable) return appearance;
    return { ...appearance, primaryColor: stable.accentColor, secondaryColor: '#f1f2f6', bootColor: '#1e272e' };
  }

  getActiveManager(): ManagerDef | null {
    if (!this.data.activeManagerId) return null;
    return MANAGERS.find((m) => m.id === this.data.activeManagerId) ?? null;
  }

  selectOrBuyTeamColor(colorId: string): { ok: boolean; reason?: string } {
    const scheme = TEAM_COLOR_SCHEMES.find((c) => c.id === colorId);
    if (!scheme) return { ok: false, reason: 'Invalid color' };
    if (!this.data.unlockedColors.includes(colorId)) {
      if (this.data.cash < scheme.cost) return { ok: false, reason: `Needs $${scheme.cost}` };
      this.data.cash -= scheme.cost;
      this.data.unlockedColors.push(colorId);
    }
    this.data.teamColorId = colorId;
    this.pushNews(`TEAM GEAR UPDATED! ${this.data.stableName} now rocks ${scheme.name}!`);
    void this.saveNow();
    return { ok: true };
  }

  selectOrBuyTeamOutfit(outfitId: string): { ok: boolean; reason?: string } {
    const outfit = TEAM_OUTFITS.find((o) => o.id === outfitId);
    if (!outfit) return { ok: false, reason: 'Invalid outfit' };
    if (!this.data.unlockedOutfits.includes(outfitId)) {
      if (this.data.cash < outfit.cost) return { ok: false, reason: `Needs $${outfit.cost}` };
      this.data.cash -= outfit.cost;
      this.data.unlockedOutfits.push(outfitId);
      if (outfit.popularityBonus > 0) {
        this.data.popularity += outfit.popularityBonus;
        this.checkPopularityTitleShots();
      }
      this.pushNews(`NEW OUTFIT! Unlocked ${outfit.name} (+${outfit.popularityBonus} Popularity)!`);
    }
    this.data.teamOutfitId = outfitId;
    void this.saveNow();
    return { ok: true };
  }

  buyClosetUpgrade(upgradeId: string): { ok: boolean; reason?: string } {
    const up = CLOSET_UPGRADES.find((u) => u.id === upgradeId);
    if (!up) return { ok: false, reason: 'Unknown upgrade' };
    if (this.data.purchasedClosetUpgrades.includes(upgradeId)) {
      return { ok: false, reason: 'Already owned' };
    }
    if (this.data.cash < up.cost) return { ok: false, reason: `Needs $${up.cost}` };
    this.data.cash -= up.cost;
    this.data.purchasedClosetUpgrades.push(upgradeId);
    this.data.popularity += up.popularityBonus;
    this.checkPopularityTitleShots();
    this.pushNews(`CLOSET UPGRADE! Bought ${up.name} (+${up.popularityBonus} Popularity)!`);
    void this.saveNow();
    return { ok: true };
  }

  hireOrActivateManager(managerId: string | null): { ok: boolean; reason?: string } {
    if (managerId === null) {
      this.data.activeManagerId = null;
      this.pushNews(`MANAGER RELEASED! ${this.data.stableName} is riding solo.`);
      void this.saveNow();
      return { ok: true };
    }
    const mgr = MANAGERS.find((m) => m.id === managerId);
    if (!mgr) return { ok: false, reason: 'Unknown manager' };
    if (!this.data.hiredManagerIds.includes(managerId)) {
      if (this.data.cash < mgr.hireCost) return { ok: false, reason: `Needs $${mgr.hireCost}` };
      this.data.cash -= mgr.hireCost;
      this.data.hiredManagerIds.push(managerId);
    }
    this.data.activeManagerId = managerId;
    this.pushNews(`MANAGER SIGNED! ${mgr.name} (${mgr.title}) joins ringside!`);
    void this.saveNow();
    return { ok: true };
  }

  getRuleBreakerPayoutMultiplier(): number {
    // Each Rule Breaker level reduces match cash payout by 10% (up to -50% at Lv 5) — pays to be a good guy!
    return Math.max(0.5, 1 - this.data.ruleBreakerLevel * 0.1);
  }

  recordCheatSuccess(): { leveledUp: boolean; newLevel: number; popLost: number } {
    this.data.cheatCount += 1;
    this.data.ruleBreakerXp += 1;
    this.adjustMorality(-6);
    const prevLv = this.data.ruleBreakerLevel;
    const nextLv = Math.min(5, Math.floor(this.data.ruleBreakerXp / 2));
    this.data.ruleBreakerLevel = nextLv;
    const popLost = 6;
    this.data.popularity = Math.max(0, this.data.popularity - popLost);
    if (nextLv > prevLv) {
      this.pushNews(`RULE BREAKER LV ${nextLv}! Cheats are easier, but fans & payouts drop (-${nextLv * 10}% cash)!`);
    }
    void this.saveNow();
    return { leveledUp: nextLv > prevLv, newLevel: nextLv, popLost };
  }

  recordCheatCaughtDQ(): void {
    this.data.popularity = Math.max(0, this.data.popularity - 8);
    this.adjustMorality(-8);
    this.pushNews(`DISQUALIFIED! Caught cheating by the ref (-8 Popularity, +8 Heel)!`);
    void this.saveNow();
  }

  private bookTitleShot(tier: TitleTier, route: TitleShotRoute): void {
    this.data.titleShots[tier] = true;
    this.data.titleShotRoutes = { ...this.data.titleShotRoutes, [tier]: route };
  }

  private checkPopularityTitleShots(): TitleTier[] {
    const unlocked: TitleTier[] = [];
    (['singles', 'tag', 'trios'] as TitleTier[]).forEach((tier) => {
      if (
        !this.data.titles[tier] &&
        !this.data.titleShots[tier] &&
        this.data.popularity >= TITLE_POPULARITY_REQ[tier]
      ) {
        this.bookTitleShot(tier, 'popularity');
        unlocked.push(tier);
        this.pushNews(`POPULARITY MILESTONE! Earned a FREE ${tier.toUpperCase()} Title Shot!`);
      }
    });
    return unlocked;
  }

  // --- Match Victory & Defeat Stakes ---

  applyMatchVictory(
    match: MatchDef,
    metrics: {
      totalTurns: number;
      totalMoves: number;
      crowdHype: number;
      remainingHpRatio: number;
      eliminations?: number;
      participatedIds?: string[];
      koPlayerIds?: string[];
      pinSavedIds?: string[];
      cheatedInMatch?: boolean;
      byDisqualification?: boolean;
      byCountout?: boolean;
      stars?: number;
    }
  ): {
    levelUps: string[];
    cashEarned: number;
    xpEarned: number;
    popSummary: MatchPopularitySummary;
  } {
    this.data.wins += 1;
    this.data.totalWorldMatches = (this.data.totalWorldMatches ?? 0) + 1;

    const bonusElimCash = match.isGauntlet ? (metrics.eliminations ?? 0) * 15 : 0;
    const beltsHeld = (['singles', 'tag', 'trios'] as TitleTier[]).filter((t) => this.data.titles[t]).length;
    const championBonusCash =
      beltsHeld > 0 ? Math.round(match.rewardCash * (0.4 + (beltsHeld - 1) * 0.15)) : 0;
    let cashEarned = match.rewardCash + bonusElimCash + championBonusCash;

    cashEarned = Math.round(cashEarned * (this.data.salaryMultiplier || 1.0));

    const rbMult = this.getRuleBreakerPayoutMultiplier();
    const ruleBreakerPenaltyPct = Math.round((1 - rbMult) * 100);
    cashEarned = Math.max(20, Math.round(cashEarned * rbMult));

    if (!metrics.cheatedInMatch) {
      this.adjustMorality(4);
      this.recordGoalProgress('win_clean', 1);
    }
    if (match.isHardcore || match.isSteelCage || match.areaMatchType) {
      this.recordGoalProgress('win_hardcore', 1);
    }

    let managerNote: string | undefined;
    if (this.data.activeManagerId === 'eddie_vane') {
      cashEarned = Math.round(cashEarned * 1.35);
      managerNote = 'Eddie Vane: +35% Cash, -6 Popularity';
    } else if (this.data.activeManagerId === 'glamour_gus') {
      cashEarned = Math.max(15, Math.round(cashEarned * 0.6));
      managerNote = 'Glamour Gus: +50% Popularity, -40% Cash Cut';
    }

    this.data.cash += cashEarned;
    this.data.playerRankPoints += match.isChampionship ? 120 : match.isGauntlet ? 140 : 65;

    if (!this.data.completedMatches.includes(match.id)) {
      this.data.completedMatches.push(match.id);
    }

    // Bank Vault Heist carries elevated criminal consequences even on victory!
    if (match.areaMatchType === 'vault_heist') {
      this.data.wantedLevel = Math.min(5, this.data.wantedLevel + 1);
      this.adjustMorality(-10);
      this.pushNews(`VAULT HEIST COMPLETE! Escaped with $${cashEarned} (+1 Wanted Heat, +10 Heel)!`);
    }

    if (match.isDoubleCross && match.turncoatId) {
      this.data.pendingDoubleCrossId = null;
      this.data.pendingBetrayalReason = null;
      const outcomeMsg = resolveBetrayalVictory(this.data, match.turncoatId);
      this.pushNews(`CRUSHED THE DOUBLE-CROSS! ${outcomeMsg}`);
    }

    // Record individual losses on participating rival wrestlers
    for (const r of match.rivals) {
      const rw = this.data.wrestlers[r.id];
      if (rw) {
        rw.losses += 1;
        grantWrestlerXp(rw, Math.round(match.rewardXp * 0.35));
      }
    }

    if (match.rivalStableId) {
      const rs = this.data.rivalStables.find((s) => s.id === match.rivalStableId);
      if (rs) {
        rs.losses += 1;
        rs.rankPoints = Math.max(700, rs.rankPoints - 40);
      }
    }

    const participatedList =
      metrics.participatedIds && metrics.participatedIds.length > 0
        ? metrics.participatedIds
        : [this.data.rosterIds[0]];

    // A title cannot change hands on a disqualification or a count-out: the champion keeps it and the shot stays open
    if (match.titleTier && (metrics.byDisqualification || metrics.byCountout)) {
      this.pushNews(`${this.data.stableName} won by ${metrics.byCountout ? 'count-out' : 'disqualification'}. The title does not change hands.`);
    } else if (match.titleTier) {
      const slotCount = match.titleTier === 'singles' ? 1 : match.titleTier === 'tag' ? 2 : 3;
      const beltWinners = participatedList
        .filter((id) => this.data.rosterIds.includes(id))
        .slice(0, slotCount);
      if (beltWinners.length === 0) beltWinners.push(this.data.rosterIds[0]);
      awardChampionship(
        this.data,
        match.titleTier,
        beltWinners,
        this.data.stableName,
        match.venueName,
        metrics.cheatedInMatch ? 'Dirty Pinfall' : 'Clean Victory'
      );
      this.data.titleShots[match.titleTier] = false;
      delete this.data.titleShotRoutes[match.titleTier];
      this.pushNews(`${this.data.stableName} WON THE ${match.titleTier.toUpperCase()} CHAMPIONSHIP!`);
    }

    if (match.isRoyal) {
      this.pushNews(`${this.data.stableName} WON THE BATTLE ROYAL!`);
    } else if (match.isGauntlet) {
      this.data.battleRoyalAvailable = false;
      if (!this.data.titleShots.singles) this.bookTitleShot('singles', 'gauntlet');
      this.pushNews(`${this.data.stableName} WON THE 20-MAN GAUNTLET! Free Title Shot earned!`);
    } else if (!this.data.battleRoyalAvailable && Math.random() < 0.28) {
      this.data.battleRoyalAvailable = true;
      this.pushNews(`SPECIAL EVENT! A 20-Man Gauntlet just opened at the Ring!`);
    }

    const riotFreedIds: string[] = [];
    if (match.isJailBreak && this.data.inJail) {
      releaseWrestlerFromJail(this.data, this.data.rosterIds[0], 'dojo', 'riot');
      riotFreedIds.push(this.data.rosterIds[0]);
      this.pushNews(`EARLY RELEASE! Won ${match.name} and walked out of County Jail!`);
    }
    if (match.isJailbreakRiot) {
      releaseWrestlerFromJail(this.data, this.data.rosterIds[0], 'dojo', 'riot');
      riotFreedIds.push(this.data.rosterIds[0]);
      this.data.wantedLevel = Math.min(5, this.data.wantedLevel + 1);
      this.data.ruleBreakerXp += 1;
      this.data.ruleBreakerLevel = Math.min(5, Math.floor(this.data.ruleBreakerXp / 2));
      const targetId = match.jailbreakTargetId;
      if (targetId && match.jailbreakTargetIsStablemate) {
        releaseWrestlerFromJail(this.data, targetId, 'dojo', 'riot');
        riotFreedIds.push(targetId);
        const freedW = this.data.wrestlers[targetId];
        if (freedW) freedW.loyalty = Math.min(100, freedW.loyalty + 15);
        recordOverworldAssist(this.data, this.data.rosterIds[0], targetId, 'Rescued in Jailbreak Riot');
        const tpl = WRESTLER_TEMPLATES[targetId];
        this.pushNews(
          `JAILBREAK RIOT SUCCESS!! Busted ${tpl?.name ?? 'stablemate'} out for FREE (+15 Loyalty, +1 Wanted Heat)!`
        );
      } else if (targetId && this.isWrestlerJailed(targetId)) {
        const revenge = this.getActiveRevengePactBlockingTarget(targetId);
        releaseWrestlerFromJail(this.data, targetId, revenge ? 'arena' : 'dojo', 'riot');
        riotFreedIds.push(targetId);
        const tpl = WRESTLER_TEMPLATES[targetId];
        const taken = new Set<string>([
          targetId,
          ...this.data.rosterIds,
          ...this.data.dojoScoutIds,
          ...this.data.jailedWrestlerIds,
        ]);
        this.data.rivalStables.forEach((s) => s.memberIds.forEach((id) => taken.add(id)));
        const nextInmate = pickDojoScouts(taken, 1)[0];
        if (nextInmate) imprisonWrestler(this.data, nextInmate, 'Street brawl arrest');

        if (
          this.data.rosterIds.length < (this.data.maxRosterSize || 4) &&
          !this.data.rosterIds.includes(targetId) && !revenge
        ) {
          if (this.recruitWrestlerWithCondition(targetId, { initialLoyalty: 85 })) {
            this.pushNews(
              `JAILBREAK RIOT!! Busted ${tpl?.name ?? 'inmate'} out for $0 bail — joined your stable with 85 Loyalty! (+1 Wanted Heat)`
            );
          } else {
            this.pushNews(
              `JAILBREAK RIOT!! Busted ${tpl?.name ?? 'inmate'} out of County Jail! (+1 Wanted Heat)`
            );
          }
        } else {
          this.pushNews(
            `JAILBREAK RIOT!! Busted ${tpl?.name ?? 'inmate'} out of County Jail! (+1 Wanted Heat)`
          );
        }
      } else if (this.data.jailedRosterIds.length > 0) {
        const freedId = this.data.jailedRosterIds[0];
        releaseWrestlerFromJail(this.data, freedId, 'dojo', 'riot');
        riotFreedIds.push(freedId);
        const freedW = this.data.wrestlers[freedId];
        if (freedW) freedW.loyalty = Math.min(100, freedW.loyalty + 15);
        recordOverworldAssist(this.data, this.data.rosterIds[0], freedId, 'Rescued in Jailbreak Riot');
        const tpl = WRESTLER_TEMPLATES[freedId];
        this.pushNews(
          `JAILBREAK RIOT SUCCESS!! Busted ${tpl?.name ?? 'stablemate'} out for FREE (+15 Loyalty, +1 Wanted Heat)!`
        );
      }
    } else if (!metrics.cheatedInMatch && this.data.wantedLevel > 0 && match.areaMatchType !== 'vault_heist') {
      this.data.wantedLevel = Math.max(0, this.data.wantedLevel - 1);
    }
    if (match.areaMatchType === 'supermarket_brawl') {
      this.data.inventory.protein_shake += 1;
      this.data.inventory.electrolyte += 1;
      this.pushNews(`AISLE LOOT! Grabbed +1 Protein Shake & +1 Electro-Bolt from the Supermarket Brawl!`);
    }

    const turns = Math.max(1, metrics.totalTurns);
    const ratio = metrics.totalMoves / turns;
    const decisiveness = Math.round(metrics.remainingHpRatio * 100);
    // Popularity comes from how good the match was, not from how easily you won it
    const stars = Math.max(1, Math.min(5, metrics.stars ?? 3));
    let popularityGain = 3 + stars * 6;
    if (match.isFanChallenge) {
      popularityGain += 10;
      this.pushNews(`DEFENDED WRESTLING! Crushed the loudmouth street fan (+10 Bonus Popularity)!`);
    }
    if (!metrics.cheatedInMatch && this.data.ruleBreakerLevel === 0) {
      popularityGain += 3;
    }
    if (this.data.activeManagerId === 'glamour_gus') {
      popularityGain = Math.round(popularityGain * 1.5);
    } else if (this.data.activeManagerId === 'eddie_vane') {
      popularityGain = Math.max(1, popularityGain - 6);
    }
    this.data.popularity += popularityGain;

    const ratingLabel = ['DUD', 'SOLID BOUT', 'CROWD PLEASER', 'SHOWSTEALER!', '5-STAR CLASSIC!!'][stars - 1];

    const unlockedTitleShots = this.checkPopularityTitleShots();

    const participated = new Set(participatedList);
    const isMultiMan = match.format === 'tag' || match.format === 'trios' || match.format === 'survivor' || match.format === 'handicap_2v3';
    const levelUps: string[] = [];

    // Pairwise Team Chemistry grows between all participating teammates!
    if (participatedList.length >= 2) {
      recordSharedVictory(this.data, participatedList, isMultiMan);
    }

    // Strict promise & revenge pact evaluation (target wrestler MUST have participated!)
    const promiseRes = evaluatePromisesAfterMatch(this.data, match, true, {
      participatedIds: participatedList,
      koPlayerIds: metrics.koPlayerIds ?? [],
      pinSavedIds: metrics.pinSavedIds ?? [],
      freedJailIds: riotFreedIds,
    });
    for (const msg of promiseRes.fulfilledLogs) {
      levelUps.push(msg);
      this.pushNews(msg);
    }
    for (const msg of promiseRes.voidedLogs) {
      levelUps.push(msg);
      this.pushNews(msg);
    }
    for (const msg of promiseRes.brokenLogs) {
      levelUps.push(msg);
      this.pushNews(msg);
    }
    if (promiseRes.triggeredBetrayerId && !this.data.pendingDoubleCrossId) {
      this.data.pendingDoubleCrossId = promiseRes.triggeredBetrayerId;
      this.data.pendingBetrayalReason = promiseRes.betrayalReason;
    }

    if (match.recruitOnWinId && !this.data.rosterIds.includes(match.recruitOnWinId)) {
      const recTpl = WRESTLER_TEMPLATES[match.recruitOnWinId];
      if (this.recruitWrestlerWithCondition(match.recruitOnWinId, { initialLoyalty: 72 })) {
        levelUps.push(`IMPRESSED! ${recTpl?.name ?? 'Wrestler'} JOINED YOUR STABLE FOR FREE!`);
        this.pushNews(`NEW RECRUIT! ${recTpl?.name ?? 'Wrestler'} was impressed in the ring and joined ${this.data.stableName}!`);
      }
    }

    for (let idx = 0; idx < this.data.rosterIds.length; idx++) {
      const id = this.data.rosterIds[idx];
      const w = this.data.wrestlers[id];
      const tpl = WRESTLER_TEMPLATES[id];
      if (!w || !tpl) continue;

      // Imprisoned wrestlers cannot participate or earn match XP
      if (this.isWrestlerJailed(id)) continue;

      if (participated.has(id)) {
        w.wins += 1;
        w.popularity += Math.max(2, Math.round(popularityGain * 0.4));
      }

      const loyaltyGain = (participated.has(id) ? 12 : 5) + (isMultiMan && participated.has(id) ? 6 : 0);
      w.loyalty = Math.min(100, w.loyalty + loyaltyGain);

      if (grantWrestlerXp(w, match.rewardXp)) {
        levelUps.push(`${tpl.name} reached LV ${w.level}!`);
      }
      w.hp = w.maxHp;
      w.sta = w.maxSta;
    }

    syncLegacyTitleFlags(this.data);
    this.simulateOverworldRivalClash();
    void this.saveNow();

    return {
      levelUps,
      cashEarned,
      xpEarned: match.rewardXp,
      popSummary: {
        popularityGain,
        turnToMoveRatio: Math.round(ratio * 100) / 100,
        decisivenessScore: decisiveness,
        ratingLabel,
        stars,
        unlockedTitleShots,
        championBonusCash,
        managerNote,
        ruleBreakerPenaltyPct,
      },
    };
  }

  applyMatchDefeat(match: MatchDef, opts: { byDisqualification?: boolean; byCountout?: boolean } = {}): DefeatStakesSummary {
    this.data.losses += 1;
    this.data.totalWorldMatches = (this.data.totalWorldMatches ?? 0) + 1;
    this.data.playerRankPoints = Math.max(700, this.data.playerRankPoints - 45);
    const popPenalty = match.isFanChallenge ? 12 : 5;
    this.data.popularity = Math.max(0, this.data.popularity - popPenalty);
    if (match.isFanChallenge) {
      this.pushNews(`HUMILIATION!! Lost a Street Fight to a fan (-12 Popularity)!`);
    }

    const cashLost =
      this.data.cash > 0 ? Math.min(this.data.cash, Math.max(25, Math.round(this.data.cash * 0.25))) : 0;
    this.data.cash = Math.max(0, this.data.cash - cashLost);

    if (match.isGauntlet && !match.isRoyal) {
      this.data.battleRoyalAvailable = false;
    }

    // Record losses on player's active participants & wins on rivals
    const leadW = this.data.wrestlers[this.data.rosterIds[0]];
    if (leadW) leadW.losses += 1;
    for (const r of match.rivals) {
      const rw = this.data.wrestlers[r.id];
      if (rw) {
        rw.wins += 1;
        grantWrestlerXp(rw, Math.round(match.rewardXp * 0.65));
      }
    }

    // If this was a Championship Defense and the player lost, transfer physical belt to winning rivals!
    if (match.isChampionship && match.titleTier && this.data.titles[match.titleTier] && !opts.byDisqualification && !opts.byCountout) {
      const newHolders = match.rivals.map((r) => r.id);
      awardChampionship(
        this.data,
        match.titleTier,
        newHolders,
        match.rivalStableName ?? 'Rival Champions',
        match.venueName,
        'Title Defense Loss'
      );
      this.pushNews(`TITLE LOST! ${match.rivalStableName ?? 'Rivals'} captured the ${match.titleTier.toUpperCase()} BELT!`);
    }

    // Lower loyalty of non-captain stablemates on defeat
    applyDefeatLoyaltyLoss(this.data);

    // Tick promises strictly on defeat
    const promiseRes = evaluatePromisesAfterMatch(this.data, match, false);
    for (const msg of promiseRes.voidedLogs) {
      this.pushNews(msg);
    }
    for (const msg of promiseRes.brokenLogs) {
      this.pushNews(msg);
    }
    if (promiseRes.triggeredBetrayerId && !this.data.pendingDoubleCrossId) {
      this.data.pendingDoubleCrossId = promiseRes.triggeredBetrayerId;
      this.data.pendingBetrayalReason = promiseRes.betrayalReason;
    }

    let departedWrestlerName: string | null = null;
    let newRivalStableName: string | null = null;
    const poachedNames: string[] = [];
    let wantedAdded = 0;
    let jailedStablemateName: string | null = null;

    if (match.isJailbreakRiot || match.areaMatchType === 'vault_heist') {
      wantedAdded = match.isJailbreakRiot ? 2 : 1;
      this.data.wantedLevel = Math.min(5, this.data.wantedLevel + wantedAdded);
      this.imprisonPlayer(
        match.areaMatchType === 'vault_heist' ? 'Busted during Bank Vault Heist' : 'Crushed in Jailbreak Riot'
      );
      this.data.popularity = Math.max(0, this.data.popularity - 10);

      const freeAllies = this.data.rosterIds
        .slice(1)
        .filter((id) => !this.isWrestlerJailed(id) && id !== this.data.pendingDoubleCrossId);
      if (freeAllies.length > 0) {
        const pinchedId = freeAllies[Math.floor(Math.random() * freeAllies.length)];
        imprisonWrestler(this.data, pinchedId, 'Arrested alongside captain');
        jailedStablemateName = WRESTLER_TEMPLATES[pinchedId]?.name ?? 'A stablemate';
      }
      this.pushNews(
        `ARRESTED!! Thrown in Lockdown (+${wantedAdded} Wanted Heat, -10 POP)${
          jailedStablemateName ? ` & ${jailedStablemateName} was locked in a cell!` : '!'
        }`
      );
    }

    if (match.isDoubleCross && match.turncoatId) {
      this.data.pendingDoubleCrossId = null;
      this.data.pendingBetrayalReason = null;
      // Persistent betrayal: defectors keep ALL progression, equipment, injuries & belts,
      // and form a real competing rival stable based on relationships & loyalty!
      const betrayal = resolveBetrayalDefeat(this.data, match.turncoatId);
      departedWrestlerName = betrayal.turncoatName;
      poachedNames.push(...betrayal.defectorNames);
      newRivalStableName = betrayal.newStableName;
      this.pushNews(
        `BETRAYAL!! ${betrayal.turncoatName}${
          poachedNames.length > 0 ? ` & ${poachedNames.join(', ')}` : ''
        } formed competing stable ${betrayal.newStableName}!`
      );
    } else if (!match.isJailbreakRiot && match.areaMatchType !== 'vault_heist' && this.data.rosterIds.length > 1) {
      const lowLoyalty = this.data.rosterIds
        .slice(1)
        .map((id) => this.data.wrestlers[id])
        .filter((w): w is WrestlerState => Boolean(w) && !this.isWrestlerJailed(w.id) && w.loyalty < 45);

      if (!this.data.pendingDoubleCrossId && lowLoyalty.length > 0) {
        const suspect = lowLoyalty[Math.floor(Math.random() * lowLoyalty.length)];
        const dcChance = Math.min(0.85, (50 - suspect.loyalty) / 55);
        if (Math.random() < dcChance) {
          this.data.pendingDoubleCrossId = suspect.id;
          this.data.pendingBetrayalReason = `Low loyalty boiled over after the loss!`;
          const tpl = WRESTLER_TEMPLATES[suspect.id];
          this.pushNews(`DOUBLE-CROSS!! ${tpl?.name ?? 'A teammate'} turned on you and demands a match!`);
        }
      }

      // Normal desertion on defeat: NEVER delete wrestler — move to free agency with full progression intact!
      if (!this.data.pendingDoubleCrossId && lowLoyalty.length > 0 && Math.random() < 0.25) {
        const quitter = lowLoyalty[Math.floor(Math.random() * lowLoyalty.length)];
        const tpl = WRESTLER_TEMPLATES[quitter.id];
        this.dismissWrestler(quitter.id, `Walked out after losing to ${match.name}`, { byPlayer: false });
        departedWrestlerName = tpl?.name ?? 'A teammate';
      }
    }

    if (match.rivalStableId) {
      const rs = this.data.rivalStables.find((s) => s.id === match.rivalStableId);
      if (rs) {
        rs.wins += 1;
        rs.rankPoints += 45;
      }
    }

    this.healAllFull();
    syncLegacyTitleFlags(this.data);
    this.simulateOverworldRivalClash();
    void this.saveNow();
    return {
      cashLost,
      departedWrestlerName,
      poachedNames,
      newRivalStableName,
      wantedAdded,
      jailedStablemateName,
    };
  }

  getNextObjectiveText(): string {
    if (this.data.inJail) {
      return 'Pay bail or start a riot to get out';
    }
    if (this.data.jailedRosterIds.length > 0) {
      const locked = this.data.jailedRosterIds;
      const first = (WRESTLER_TEMPLATES[locked[0]]?.name ?? 'Stablemate');
      return `Get ${locked.length > 1 ? `${locked.length} stablemates` : first} out of JAIL`;
    }
    // Highlight urgent Revenge Pacts first so the player never forgets!
    for (let i = 1; i < this.data.rosterIds.length; i++) {
      const w = this.data.wrestlers[this.data.rosterIds[i]];
      if (w?.revengePact) {
        return `Beat ${w.revengePact.targetStableName} (${w.revengePact.matchesLeft} matches left)`;
      }
    }
    if (this.data.battleRoyalAvailable) {
      return '20-Man Gauntlet is open at the ring!';
    }
    const heldCount = (['singles', 'tag', 'trios'] as TitleTier[]).filter((t) => this.data.titles[t]).length;
    if (heldCount === 3) {
      return 'Defend your three belts';
    }
    const nextShot = (['singles', 'tag', 'trios'] as TitleTier[]).find((t) => this.data.titleShots[t]);
    if (nextShot) {
      return `${nextShot.toUpperCase()} title shot ready: tap MATCHES`;
    }
    if (this.data.rosterIds.length < 2) {
      return 'Walk up to a wrestler, talk, recruit him';
    }
    return 'Win matches to earn a title shot';
  }

  getScore(): number {
    const belts = (['singles', 'tag', 'trios'] as TitleTier[]).filter((t) => this.data.titles[t]).length;
    return (
      this.data.wins * 500 +
      this.data.trainingCount * 50 +
      this.data.popularity * 15 +
      this.data.rosterIds.length * 250 +
      belts * 1500
    );
  }
}

export const gameState = new GameStateManager();
