import { deleteState, loadState, registerAutoSave, saveState } from '@pillowfort/web-kit/platform';
import {
  ALL_WRESTLER_LIST,
  buildAreaMatch,
  buildBattleRoyalMatch,
  buildDoubleCrossMatch,
  buildHandicapMatch,
  buildHardcoreMatch,
  buildJailbreakRiotMatch,
  buildMatchAgainstWrestler,
  buildMatchForStable,
  buildSteelCageMatch,
  CLOSET_UPGRADES,
  createInitialRivalStables,
  generateRandomStableName,
  ITEMS,
  MANAGERS,
  TEAM_COLOR_SCHEMES,
  TEAM_OUTFITS,
  WEAPON_CATALOG,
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
  RovingAltercation,
  SaveData,
  TitleTier,
  WrestlerAppearance,
  WrestlerState,
} from '../types';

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
  const tpl = WRESTLER_TEMPLATES[id] ?? ALL_WRESTLER_LIST[0];
  return {
    id: tpl.id,
    level: 1,
    xp: 0,
    hp: tpl.baseStats.maxHp,
    maxHp: tpl.baseStats.maxHp,
    sta: tpl.baseStats.maxSta,
    maxSta: tpl.baseStats.maxSta,
    strike: tpl.baseStats.strike,
    grapple: tpl.baseStats.grapple,
    def: tpl.baseStats.def,
    spd: tpl.baseStats.spd,
    bonusStrike: 0,
    bonusGrapple: 0,
    bonusSta: 0,
    bonusHp: 0,
    neckInjury: false,
    loyalty: isCaptain ? 100 : 55,
    revengePact: null,
  };
}

export function pickDojoScouts(excludeIds: Set<string>, count = 3): string[] {
  const candidates = ALL_WRESTLER_LIST.filter((w) => !excludeIds.has(w.id));
  const shuffled = [...candidates].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count).map((w) => w.id);
}

export function createDefaultSave(starterId = 'rocco', customStableName?: string): SaveData {
  const stableName = customStableName || generateRandomStableName();
  const rivalStables = createInitialRivalStables(stableName, new Set([starterId]));
  const taken = new Set<string>([starterId]);
  rivalStables.forEach((s) => s.memberIds.forEach((id) => taken.add(id)));
  const dojoScoutIds = pickDojoScouts(taken, 3);
  dojoScoutIds.forEach((id) => taken.add(id));
  const jailedWrestlerIds = pickDojoScouts(taken, 3);

  return {
    schemaVersion: 3,
    draftCompleted: false,
    stableName,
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
    teamColorId: 'individual',
    teamOutfitId: 'indie_street',
    unlockedColors: ['individual', 'crimson_gold'],
    unlockedOutfits: ['indie_street'],
    purchasedClosetUpgrades: [],
    activeManagerId: null,
    hiredManagerIds: [],
    ruleBreakerXp: 0,
    ruleBreakerLevel: 0,
    cheatCount: 0,
  };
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
  unlockedTitleShots: TitleTier[];
  championBonusCash: number;
  managerNote?: string;
  ruleBreakerPenaltyPct?: number;
}

export interface DefeatStakesSummary {
  cashLost: number;
  departedWrestlerName: string | null;
  poachedNames: string[];
  wantedAdded?: number;
  jailedStablemateName?: string | null;
}

class GameStateManager {
  data: SaveData = createDefaultSave();
  hasExistingSave = false;
  activeMatchId: string | null = null;
  pendingMatch: MatchDef | null = null;
  screen: 'title' | 'draft' | 'playing' | 'battle' | 'gameover' = 'title';
  private unsubAutoSave: (() => void) | null = null;

  async hydrate(): Promise<boolean> {
    const raw = await loadState<Partial<SaveData> | null>(SAVE_KEY, null);
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.rosterIds) || raw.rosterIds.length === 0) {
      this.data = createDefaultSave();
      this.hasExistingSave = false;
      return false;
    }

    const def = createDefaultSave();
    const validRoster = raw.rosterIds.filter((id) => Boolean(WRESTLER_TEMPLATES[id]));
    if (validRoster.length === 0) validRoster.push('rocco');

    const wrestlers: Record<string, WrestlerState> = {};
    for (let idx = 0; idx < validRoster.length; idx++) {
      const id = validRoster[idx];
      const base = buildWrestlerState(id, idx === 0);
      const savedW = raw.wrestlers?.[id];
      if (savedW && typeof savedW === 'object') {
        wrestlers[id] = {
          ...base,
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
      } else {
        wrestlers[id] = base;
      }
    }

    const inv = raw.inventory && typeof raw.inventory === 'object' ? raw.inventory : def.inventory;
    const pos = raw.playerPos && typeof raw.playerPos === 'object' ? raw.playerPos : def.playerPos;
    const rivalStables =
      Array.isArray(raw.rivalStables) && raw.rivalStables.length >= 4 ? raw.rivalStables : def.rivalStables;
    const dojoScoutIds =
      Array.isArray(raw.dojoScoutIds) && raw.dojoScoutIds.length > 0
        ? raw.dojoScoutIds.filter((id) => Boolean(WRESTLER_TEMPLATES[id]))
        : def.dojoScoutIds;

    const jailedWrestlerIds =
      Array.isArray(raw.jailedWrestlerIds) && raw.jailedWrestlerIds.length > 0
        ? raw.jailedWrestlerIds.filter((id) => Boolean(WRESTLER_TEMPLATES[id]))
        : def.jailedWrestlerIds;
    const validRooms: OverworldRoomId[] = ['dojo', 'arena', 'streets', 'jail', 'bank', 'grocery'];
    const currentRoom: OverworldRoomId =
      raw.currentRoom && validRooms.includes(raw.currentRoom) ? raw.currentRoom : 'dojo';
    const customAppearances: Record<string, WrestlerAppearance> =
      raw.customAppearances && typeof raw.customAppearances === 'object' ? raw.customAppearances : {};

    // Restore any customized modular appearances onto WRESTLER_TEMPLATES
    for (const [wid, app] of Object.entries(customAppearances)) {
      if (WRESTLER_TEMPLATES[wid] && app) {
        WRESTLER_TEMPLATES[wid].appearance = { ...WRESTLER_TEMPLATES[wid].appearance, ...app };
        WRESTLER_TEMPLATES[wid].accentColor = WRESTLER_TEMPLATES[wid].appearance.primaryColor;
      }
    }

    this.data = {
      ...def,
      ...raw,
      schemaVersion: 3,
      draftCompleted: Boolean(raw.draftCompleted ?? true),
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
      titles: {
        singles: Boolean(raw.titles?.singles),
        tag: Boolean(raw.titles?.tag),
        trios: Boolean(raw.titles?.trios),
      },
      titleShots: {
        singles: Boolean(raw.titleShots?.singles),
        tag: Boolean(raw.titleShots?.tag),
        trios: Boolean(raw.titleShots?.trios),
      },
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
        : [],
      equippedWeaponUid:
        typeof raw.equippedWeaponUid === 'string' ? raw.equippedWeaponUid : null,
      playerPos: {
        x: Number.isFinite(pos.x) ? pos.x : def.playerPos.x,
        y: Number.isFinite(pos.y) ? pos.y : def.playerPos.y,
      },
      teamColorId: typeof raw.teamColorId === 'string' ? raw.teamColorId : 'individual',
      teamOutfitId: typeof raw.teamOutfitId === 'string' ? raw.teamOutfitId : 'indie_street',
      unlockedColors: Array.isArray(raw.unlockedColors) ? raw.unlockedColors : ['individual', 'crimson_gold'],
      unlockedOutfits: Array.isArray(raw.unlockedOutfits) ? raw.unlockedOutfits : ['indie_street'],
      purchasedClosetUpgrades: Array.isArray(raw.purchasedClosetUpgrades) ? raw.purchasedClosetUpgrades : [],
      activeManagerId: typeof raw.activeManagerId === 'string' ? raw.activeManagerId : null,
      hiredManagerIds: Array.isArray(raw.hiredManagerIds) ? raw.hiredManagerIds : [],
      ruleBreakerXp: Number.isFinite(raw.ruleBreakerXp) ? Math.max(0, raw.ruleBreakerXp!) : 0,
      ruleBreakerLevel: Number.isFinite(raw.ruleBreakerLevel) ? Math.max(0, raw.ruleBreakerLevel!) : 0,
      cheatCount: Number.isFinite(raw.cheatCount) ? Math.max(0, raw.cheatCount!) : 0,
    };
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
    return (this.data.jailedRosterIds ?? []).includes(id);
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

  // --- Stable Spotting Bonus ---

  getSpotterBonus(traineeId: string, station: 'heavy_bag' | 'squat_rack'): {
    totalScore: number;
    spotters: Array<{ name: string; score: number; bonusLabel: string }>;
    extraTimeSec: number;
    o2DrainMult: number;
    rhythmWindowMult: number;
    statBonus: number;
  } {
    const spotters: Array<{ name: string; score: number; bonusLabel: string }> = [];
    let totalScore = 0;

    for (const id of this.data.rosterIds) {
      if (id === traineeId) continue;
      const tpl = WRESTLER_TEMPLATES[id];
      if (!tpl) continue;
      const specialtyMatch = tpl.spotterSpecialty === station || tpl.spotterSpecialty === 'both';
      const effectiveScore = specialtyMatch ? tpl.spotterScore + 2 : tpl.spotterScore;
      totalScore += effectiveScore;
      spotters.push({
        name: tpl.name,
        score: effectiveScore,
        bonusLabel: specialtyMatch ? 'SPECIALTY MATCH!' : 'ASSIST',
      });
    }

    const extraTimeSec = Math.min(6, Math.round((totalScore * 0.25) * 10) / 10);
    const o2DrainMult = Math.max(0.55, 1 - totalScore * 0.018);
    const rhythmWindowMult = Math.min(1.45, 1 + totalScore * 0.018);
    const statBonus = Math.floor(totalScore / 8);

    return {
      totalScore,
      spotters,
      extraTimeSec,
      o2DrainMult,
      rhythmWindowMult,
      statBonus,
    };
  }

  // --- Distinct Training Outcomes ---

  applyHeavyBagResult(
    id: string,
    punches: number,
    target: number,
    gassedOut: boolean
  ): { statText: string; cashEarned: number; passed: boolean } {
    const w = this.data.wrestlers[id];
    if (!w) return { statText: '', cashEarned: 0, passed: false };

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
    this.data.cash += cashEarned;
    this.recordGoalProgress('train_sets', 1);
    void this.saveNow();

    return {
      statText: gain > 0 ? `+${gain} STRIKE${mgrBonus > 0 ? ' (Coach Bonus!)' : ''}` : '+0 STRIKE (Gassed Out)',
      cashEarned,
      passed,
    };
  }

  applySquatRackResult(
    id: string,
    hits: number,
    totalNotes: number,
    perfects: number,
    droppedBar: boolean
  ): { statText: string; cashEarned: number; neckInjured: boolean } {
    const w = this.data.wrestlers[id];
    if (!w) return { statText: '', cashEarned: 0, neckInjured: false };

    const spot = this.getSpotterBonus(id, 'squat_rack');
    this.data.trainingCount += 1;

    if (droppedBar) {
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
    this.data.cash += cashEarned;
    this.recordGoalProgress('train_sets', 1);
    void this.saveNow();

    return {
      statText: `+${gain} GRAPPLE${mgrBonus > 0 ? ' (Coach Bonus!)' : ''}`,
      cashEarned,
      neckInjured: false,
    };
  }

  applyRingDrillsResult(id: string): { statText: string; cashEarned: number } {
    const w = this.data.wrestlers[id];
    if (!w) return { statText: '', cashEarned: 0 };
    this.data.trainingCount += 1;
    const staGain = 6;
    const hpGain = 10;
    w.maxSta += staGain;
    w.sta = w.maxSta;
    w.bonusSta += staGain;
    w.maxHp += hpGain;
    w.hp = w.maxHp;
    w.bonusHp += hpGain;
    this.data.cash += 16;
    this.recordGoalProgress('train_sets', 1);
    void this.saveNow();
    return { statText: `+${staGain} MAX STA, +${hpGain} MAX HP`, cashEarned: 16 };
  }

  clearNeckInjury(wrestlerId: string): boolean {
    const w = this.data.wrestlers[wrestlerId];
    if (!w || !w.neckInjury || this.data.inventory.neck_brace <= 0) return false;
    this.data.inventory.neck_brace -= 1;
    w.neckInjury = false;
    void this.saveNow();
    return true;
  }

  // --- Scouting & Recruitment ---

  canRecruit(id: string): { ok: boolean; reason?: string } {
    const tpl = WRESTLER_TEMPLATES[id];
    if (!tpl) return { ok: false, reason: 'Unknown wrestler' };
    if (this.data.rosterIds.includes(id)) return { ok: false, reason: 'Already in stable' };
    const limit = this.data.maxRosterSize || 4;
    if (this.data.rosterIds.length >= limit) return { ok: false, reason: `Stable full (${limit}/${limit})` };
    if (this.data.cash < tpl.recruitCost) {
      return { ok: false, reason: `Needs $${tpl.recruitCost}` };
    }
    return { ok: true };
  }

  recruitWrestler(id: string): boolean {
    const check = this.canRecruit(id);
    if (!check.ok) return false;
    const tpl = WRESTLER_TEMPLATES[id];
    return this.recruitWrestlerWithCondition(id, { costCash: tpl.recruitCost });
  }

  recruitWrestlerWithCondition(
    id: string,
    opts: {
      costCash?: number;
      consumeItem?: keyof InventoryState;
      revengePact?: RevengePact | null;
      initialLoyalty?: number;
    } = {}
  ): boolean {
    const tpl = WRESTLER_TEMPLATES[id];
    if (!tpl) return false;
    if (this.data.rosterIds.includes(id)) return false;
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

    // If recruiting a wrestler from a rival stable, backfill that rival stable with an unused free agent!
    for (const rs of this.data.rivalStables) {
      const mIdx = rs.memberIds.indexOf(id);
      if (mIdx >= 0) {
        const taken = new Set<string>([...this.data.rosterIds, id]);
        this.data.rivalStables.forEach((s) => s.memberIds.forEach((mid) => taken.add(mid)));
        const replacement = ALL_WRESTLER_LIST.find((w) => !taken.has(w.id));
        if (replacement) {
          rs.memberIds[mIdx] = replacement.id;
        }
      }
    }

    const w = buildWrestlerState(id);
    if (typeof opts.initialLoyalty === 'number') {
      w.loyalty = opts.initialLoyalty;
    }
    if (opts.revengePact) {
      w.revengePact = { ...opts.revengePact };
    }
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
    this.data.wrestlers[id] = w;
    this.data.rosterIds.push(id);
    this.refreshDojoScouts();
    void this.saveNow();
    return true;
  }

  buildRovingAltercation(wrestlerId: string, stableId: string | null): RovingAltercation {
    const tpl = WRESTLER_TEMPLATES[wrestlerId] ?? ALL_WRESTLER_LIST[1];
    const maxRoster = this.data.maxRosterSize || 4;
    const hasRoom = this.data.rosterIds.length < maxRoster && !this.data.rosterIds.includes(wrestlerId);

    // Pick a varied altercation type! Any wrestler can be an enemy OR offer to join under varied conditions.
    let kind: AltercationKind = 'brawl';
    if (hasRoom) {
      const roll = Math.random();
      if (roll < 0.28) {
        kind = 'brawl';
      } else if (roll < 0.46) {
        kind = 'offer_money';
      } else if (roll < 0.64) {
        kind = 'offer_fight';
      } else if (roll < 0.82) {
        kind = 'offer_item';
      } else {
        kind = 'offer_revenge';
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
      const targetWrestlerId = targetStable?.memberIds[0] ?? ALL_WRESTLER_LIST[4].id;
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

    return { wrestlerId, stableId, kind };
  }

  createMatchAgainstWrestler(
    wrestlerId: string,
    stableId: string | null,
    opts: { recruitOnWin?: boolean; forcedFormat?: MatchFormat } = {}
  ): MatchDef {
    const stable = stableId ? this.data.rivalStables.find((s) => s.id === stableId) ?? null : null;
    return buildMatchAgainstWrestler(
      wrestlerId,
      stable,
      this.getAverageLevel(),
      this.data.rosterIds.length,
      opts
    );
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

  getTitleHolder(tier: TitleTier): { isPlayer: boolean; name: string; stable?: RivalStable } {
    if (this.data.titles[tier]) {
      return { isPlayer: true, name: this.data.stableName };
    }
    const holder =
      this.data.rivalStables.find((s) => s.titlesHeld.includes(tier)) ?? this.data.rivalStables[0];
    return { isPlayer: false, name: holder.name, stable: holder };
  }

  simulateOverworldRivalClash(): string {
    const stables = this.data.rivalStables;
    if (stables.length < 2) return '';
    const idxA = Math.floor(Math.random() * stables.length);
    let idxB = Math.floor(Math.random() * stables.length);
    if (idxB === idxA) idxB = (idxA + 1) % stables.length;

    const a = stables[idxA];
    const b = stables[idxB];
    // Slight weighting toward higher rankPoints, with upset chance
    const aWins = Math.random() < 0.5 + (a.rankPoints - b.rankPoints) * 0.0005;
    const winner = aWins ? a : b;
    const loser = aWins ? b : a;

    const delta = 28 + Math.floor(Math.random() * 22);
    winner.rankPoints += delta;
    winner.wins += 1;
    loser.rankPoints = Math.max(700, loser.rankPoints - Math.round(delta * 0.75));
    loser.losses += 1;

    // Occasional title change between rival stables!
    let headline = `OVERWORLD: ${winner.name} defeated ${loser.name}!`;
    if (loser.titlesHeld.length > 0 && Math.random() < 0.35) {
      const belt = loser.titlesHeld.shift()!;
      winner.titlesHeld.push(belt);
      headline = `TITLE CHANGE! ${winner.name} captured the ${belt.toUpperCase()} BELT from ${loser.name}!`;
    }

    // Random chance to trigger a Battle Royal special event!
    if (!this.data.battleRoyalAvailable && Math.random() < 0.24) {
      this.data.battleRoyalAvailable = true;
      headline = `SPECIAL EVENT! 20-WRESTLER BATTLE ROYAL OPEN AT THE RING!`;
    }

    this.pushNews(headline);
    return headline;
  }

  pushNews(msg: string): void {
    this.data.recentNews = [msg, ...this.data.recentNews].slice(0, 6);
  }

  bribePromoterForTitleShot(tier: TitleTier): { ok: boolean; reason?: string } {
    if (this.data.titleShots[tier]) return { ok: false, reason: 'Title shot already booked!' };
    const cost = TITLE_BRIBE_COST[tier];
    if (this.data.cash < cost) return { ok: false, reason: `Needs $${cost}` };
    this.data.cash -= cost;
    this.data.titleShots[tier] = true;
    this.pushNews(`PROMOTER BRIBED ($${cost})! ${tier.toUpperCase()} Title Shot booked!`);
    void this.saveNow();
    return { ok: true };
  }

  createRandomMatchForStable(stableId: string, forcedFormat?: MatchFormat): MatchDef {
    const stable =
      this.data.rivalStables.find((s) => s.id === stableId) ??
      this.data.rivalStables[Math.floor(Math.random() * this.data.rivalStables.length)];
    return buildMatchForStable(stable, this.getAverageLevel(), this.data.rosterIds.length, forcedFormat);
  }

  createTitleMatch(tier: TitleTier): MatchDef {
    const holder = this.getTitleHolder(tier);
    const stable =
      holder.stable ??
      this.data.rivalStables[Math.floor(Math.random() * this.data.rivalStables.length)];
    const format: MatchFormat = tier === 'singles' ? '1v1' : tier === 'tag' ? 'tag' : 'trios';
    return buildMatchForStable(stable, this.getAverageLevel(), this.data.rosterIds.length, format, tier);
  }

  createBattleRoyal(): MatchDef {
    return buildBattleRoyalMatch(this.getAverageLevel(), new Set(this.data.rosterIds));
  }

  createDoubleCrossMatch(turncoatId: string): MatchDef {
    return buildDoubleCrossMatch(turncoatId, this.getAverageLevel());
  }

  createSteelCageMatch(): MatchDef {
    const stable =
      this.data.rivalStables[Math.floor(Math.random() * this.data.rivalStables.length)];
    return buildSteelCageMatch(stable, this.getAverageLevel());
  }

  createHardcoreMatch(): MatchDef {
    const stable =
      this.data.rivalStables[Math.floor(Math.random() * this.data.rivalStables.length)];
    return buildHardcoreMatch(stable, this.getAverageLevel());
  }

  createHandicapMatch(mode: 'handicap_1v2' | 'handicap_2v3'): MatchDef {
    const stable =
      this.data.rivalStables[Math.floor(Math.random() * this.data.rivalStables.length)];
    return buildHandicapMatch(stable, this.getAverageLevel(), mode);
  }

  // --- Separate Face & Heel Meters (Everyone starts Neutral 0/0!) ---

  getMoralityInfo(): {
    value: number;
    face: number;
    heel: number;
    label: string;
    color: string;
    isHeel: boolean;
    isFace: boolean;
  } {
    const face = this.data.faceMeter ?? 0;
    const heel = this.data.heelMeter ?? 0;
    const net = face - heel;

    let label = 'NEUTRAL';
    let color = '#cbd5e1';
    if (face >= 30 && heel >= 30) {
      label = face >= heel ? 'CHEATING BABYFACE' : 'HONORABLE HEEL';
      color = face >= heel ? '#38d9ff' : '#da77f2';
    } else if (face >= 20 && heel >= 20) {
      label = face >= heel ? 'ANTI-HERO' : 'HONORABLE HEEL';
      color = '#ffd447';
    } else if (face >= 35) {
      label = 'PURE BABYFACE';
      color = '#2ed573';
    } else if (face >= 12) {
      label = 'CROWD FAVORITE';
      color = '#38d9ff';
    } else if (heel >= 35) {
      label = 'RUTHLESS HEEL';
      color = '#ff4757';
    } else if (heel >= 12) {
      label = 'RULE BREAKER';
      color = '#ff8a47';
    }

    return {
      value: net,
      face,
      heel,
      label,
      color,
      isHeel: heel > face && heel >= 10,
      isFace: face >= heel && face >= 10,
    };
  }

  /**
   * Shifts the separate Face or Heel meter:
   * - Positive delta boosts Face/Babyface honor meter (0..100)
   * - Negative delta boosts Heel/Rule-Breaker heat meter (0..100)
   * Both meters can rise independently, allowing a "Cheating Babyface" or "Honorable Heel"!
   */
  adjustMorality(delta: number, reason?: string): number {
    if (delta > 0) {
      this.data.faceMeter = Math.min(100, Math.round((this.data.faceMeter ?? 0) + delta));
    } else if (delta < 0) {
      this.data.heelMeter = Math.min(100, Math.round((this.data.heelMeter ?? 0) + Math.abs(delta)));
    }
    this.data.morality = (this.data.faceMeter ?? 0) - (this.data.heelMeter ?? 0);
    if (reason) {
      const tag = delta >= 0 ? `FACE +${delta}` : `HEEL +${Math.abs(delta)}`;
      this.pushNews(`${tag}: ${reason}`);
    }
    void this.saveNow();
    return this.data.morality;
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
    this.pushNews(`BOUGHT WEAPON! ${def.name} (BRU ${def.brutality} • SHK ${def.shockValue} • ${def.maxDurability} uses)`);
    void this.saveNow();
    return { ok: true };
  }

  pickupGroundWeapon(weaponId: string): { ok: boolean; uid?: string; def?: import('../types').WeaponDef } {
    const def = WEAPON_CATALOG[weaponId];
    if (!def) return { ok: false };
    // Replace oldest 1-use pickup if arsenal is full so picking up ground weapons always feels snappy
    if (this.data.weapons.length >= 12) {
      const pickupIdx = this.data.weapons.findIndex((w) => w.maxDurability === 1);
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
    void this.saveNow();
    return { ok: true, uid, def };
  }

  equipWeapon(uid: string | null): void {
    if (uid === null) {
      this.data.equippedWeaponUid = null;
    } else if (this.data.weapons.some((w) => w.uid === uid && w.durability > 0)) {
      this.data.equippedWeaponUid = uid;
    }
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
    this.recordGoalProgress('use_weapon', 1);
    void this.saveNow();
    return { broken, remaining: owned.durability, def };
  }

  // --- Infighting Mediation & Loyalty Choices ---

  resolveInfighting(
    fighterAId: string,
    fighterBId: string,
    choice: 'break_up' | 'side_a' | 'side_b' | 'let_fight'
  ): string {
    const wA = this.data.wrestlers[fighterAId];
    const wB = this.data.wrestlers[fighterBId];
    const nameA = WRESTLER_TEMPLATES[fighterAId]?.name ?? 'Wrestler A';
    const nameB = WRESTLER_TEMPLATES[fighterBId]?.name ?? 'Wrestler B';
    let summary = '';

    if (choice === 'break_up') {
      if (wA) wA.loyalty = Math.min(100, wA.loyalty + 10);
      if (wB) wB.loyalty = Math.min(100, wB.loyalty + 10);
      this.adjustMorality(10, `Broke up fight & smoothed things over between ${nameA} and ${nameB}!`);
      this.recordGoalProgress('break_up_fight', 1);
      summary = `PEACEMAKER! Smoothed things over between ${nameA} & ${nameB} (+10 Loyalty each, +10 Face)!`;
    } else if (choice === 'side_a') {
      if (wA) wA.loyalty = Math.min(100, wA.loyalty + 15);
      if (wB) wB.loyalty = Math.max(0, wB.loyalty - 15);
      this.adjustMorality(-5, `Took ${nameA}'s side against ${nameB}.`);
      summary = `CHOSE LOYALTY: Backed ${nameA} (+15 Loyalty), ${nameB} resents you (-15 Loyalty, +5 Heel).`;
    } else if (choice === 'side_b') {
      if (wB) wB.loyalty = Math.min(100, wB.loyalty + 15);
      if (wA) wA.loyalty = Math.max(0, wA.loyalty - 15);
      this.adjustMorality(-5, `Took ${nameB}'s side against ${nameA}.`);
      summary = `CHOSE LOYALTY: Backed ${nameB} (+15 Loyalty), ${nameA} resents you (-15 Loyalty, +5 Heel).`;
    } else {
      if (wA) wA.loyalty = Math.max(0, wA.loyalty - 8);
      if (wB) wB.loyalty = Math.max(0, wB.loyalty - 8);
      this.adjustMorality(-8, `Let ${nameA} and ${nameB} brawl it out!`);
      summary = `CHAOS! You let them fight (-8 Loyalty each, +8 Heel).`;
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
    return { kind: 'celebration', ...pick };
  }

  /** Returns true if a given wrestler currently holds a championship belt (player or rival). */
  isWrestlerChampion(wrestlerId: string): boolean {
    if (this.data.rosterIds.includes(wrestlerId)) {
      if (this.data.titles.singles && this.data.rosterIds[0] === wrestlerId) return true;
      if (this.data.titles.tag && this.data.rosterIds.indexOf(wrestlerId) < 2) return true;
      if (this.data.titles.trios && this.data.rosterIds.indexOf(wrestlerId) < 3) return true;
      return this.data.champion && this.data.rosterIds[0] === wrestlerId;
    }
    const rs = this.data.rivalStables.find((s) => s.memberIds.includes(wrestlerId));
    if (!rs || rs.titlesHeld.length === 0) return false;
    const idx = rs.memberIds.indexOf(wrestlerId);
    if (rs.titlesHeld.includes('trios')) return true;
    if (rs.titlesHeld.includes('tag') && idx < 2) return true;
    if (rs.titlesHeld.includes('singles') && idx === 0) return true;
    return false;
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
      const isLockedStablemate = this.isWrestlerJailed(wrestlerId);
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
    const n = Math.max(1, Math.floor(offenseNumber));
    let a = 3;
    let b = 5;
    if (n === 1) return a;
    if (n === 2) return b;
    for (let i = 3; i <= n; i++) {
      const next = a + b;
      a = b;
      b = next;
    }
    return b;
  }

  getMoralitySentenceReductionPct(): number {
    const face = this.data.faceMeter ?? 0;
    if (face >= 80) return 50;
    if (face >= 50) return 35;
    if (face >= 25) return 20;
    if (face >= 10) return 10;
    return 0;
  }

  imprisonPlayer(reason: string): import('../types').JailSentenceState {
    const leadId = this.data.rosterIds[0] ?? 'rocco';
    if (!this.data.jailOffenses) this.data.jailOffenses = {};
    const offenseNumber = (this.data.jailOffenses[leadId] ?? 0) + 1;
    this.data.jailOffenses[leadId] = offenseNumber;

    const baseMinutes = this.getFibonacciSentenceMinutes(offenseNumber);
    const reductionPct = this.getMoralitySentenceReductionPct();
    const totalSeconds = Math.max(30, Math.round(baseMinutes * 60 * (1 - reductionPct / 100)));

    // Pick a cellmate from jailed wrestlers or free agents
    const taken = new Set<string>(this.data.rosterIds);
    const cellmateId =
      this.data.jailedWrestlerIds.find((id) => !taken.has(id)) ??
      ALL_WRESTLER_LIST.find((w) => !taken.has(w.id))?.id ??
      'w_12';

    const sentence: import('../types').JailSentenceState = {
      wrestlerId: leadId,
      offenseNumber,
      baseMinutes,
      reductionPct,
      remainingSeconds: totalSeconds,
      totalSeconds,
      reason,
      cellmateId,
      cellmateAffinity: 0,
      cellmateStatus: 'neutral',
      copStipulation: null,
    };

    this.data.inJail = true;
    this.data.jailSentence = sentence;
    this.data.currentRoom = 'jail';
    void this.saveNow();
    return sentence;
  }

  tickJailSentence(dtSeconds: number): boolean {
    if (!this.data.inJail) return false;
    if (!this.data.jailSentence) {
      this.imprisonPlayer('County Jail Lockdown');
      return false;
    }
    this.data.jailSentence.remainingSeconds = Math.max(
      0,
      this.data.jailSentence.remainingSeconds - dtSeconds
    );
    if (this.data.jailSentence.remainingSeconds <= 0) {
      this.data.inJail = false;
      this.data.jailSentence = null;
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
    const name = WRESTLER_TEMPLATES[s.cellmateId]?.name ?? 'Cellmate';
    if (action === 'befriend') {
      s.cellmateAffinity = Math.min(100, s.cellmateAffinity + 28);
      this.adjustMorality(3);
    } else {
      s.cellmateAffinity = Math.max(-100, s.cellmateAffinity - 32);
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
    this.data.inJail = false;
    this.data.jailSentence = null;
    this.adjustMorality(-10);
    this.pushNews(`BRIBED COP WRESTLERS ($${cost})! Walked out early (+10 Heel)!`);
    void this.saveNow();
    return { ok: true, cost };
  }

  createCopWrestlerMatch(): MatchDef {
    const avgLevel = this.getAverageLevel();
    const copA = ALL_WRESTLER_LIST[26] ?? ALL_WRESTLER_LIST[4];
    const copB = ALL_WRESTLER_LIST[27] ?? ALL_WRESTLER_LIST[5];
    const buildCop = (tpl: typeof copA, titleName: string, uid: string): import('../types').RivalUnitDef => ({
      id: uid,
      name: titleName,
      title: 'County Riot Police',
      styles: ['Powerhouse', 'Strong Style'],
      spriteKey: tpl.spriteKey,
      nativeFacing: tpl.nativeFacing,
      heightScale: tpl.heightScale,
      appearance: {
        ...tpl.appearance,
        primaryColor: '#1d4ed8',
        secondaryColor: '#0f172a',
      },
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
          buildCop(copA, 'Officer Ironclad', 'cop_ironclad'),
          buildCop(copB, 'Sgt. Nightstick', 'cop_nightstick'),
        ]
      : [buildCop(copA, 'Officer Ironclad', 'cop_ironclad')];

    return {
      id: `cop_parole_${Date.now()}`,
      venueId: 'warehouse',
      name: 'COP WRESTLER PAROLE BOUT!',
      venueName: 'County Jail Yard',
      bgKey: 'bg_warehouse',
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

    // Robbing always decreases Popularity, raises Heel meter, and boosts Rule Breaker!
    const popLost = 8;
    this.data.popularity = Math.max(0, this.data.popularity - popLost);
    this.adjustMorality(-15);
    this.data.cheatCount += 1;
    this.data.ruleBreakerXp += 2;
    const prevLv = this.data.ruleBreakerLevel;
    const nextLv = Math.min(5, Math.floor(this.data.ruleBreakerXp / 2));
    this.data.ruleBreakerLevel = nextLv;
    const leveledUp = nextLv > prevLv;

    const arrested = Math.random() < effectiveRisk;
    if (arrested) {
      const fine = Math.min(this.data.cash, 20 + this.data.wantedLevel * 10);
      this.data.cash = Math.max(0, this.data.cash - fine);
      this.data.wantedLevel = Math.min(5, this.data.wantedLevel + 1);
      const sentence = this.imprisonPlayer(`Caught robbing in ${roomId.toUpperCase()}`);
      // If you have free non-captain stablemates, one can also get pinched into a cell!
      const freeAllies = this.data.rosterIds
        .slice(1)
        .filter((id) => !this.data.jailedRosterIds.includes(id));
      let pinchedName = '';
      if (freeAllies.length > 0 && Math.random() < 0.55) {
        const pinchedId = freeAllies[Math.floor(Math.random() * freeAllies.length)];
        this.data.jailedRosterIds.push(pinchedId);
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

  payOwnBail(): { ok: boolean; paid: number } {
    if (!this.data.inJail) return { ok: true, paid: 0 };
    const bailDue = 40 + this.data.wantedLevel * 15;
    const paid = Math.min(this.data.cash, bailDue);
    this.data.cash = Math.max(0, this.data.cash - paid);
    this.data.inJail = false;
    this.data.jailSentence = null;
    this.pushNews(`POSTED BAIL ($${paid})! Back on the streets!`);
    void this.saveNow();
    return { ok: true, paid };
  }

  bailOutStablemate(wrestlerId: string): { ok: boolean; reason?: string } {
    if (!this.data.jailedRosterIds.includes(wrestlerId)) {
      return { ok: false, reason: 'Not in jail' };
    }
    const cost = 50 + this.data.wantedLevel * 15;
    if (this.data.cash < cost) return { ok: false, reason: `Needs $${cost}` };
    this.data.cash -= cost;
    this.data.jailedRosterIds = this.data.jailedRosterIds.filter((id) => id !== wrestlerId);
    const w = this.data.wrestlers[wrestlerId];
    if (w) w.loyalty = Math.min(100, w.loyalty + 8);
    const tpl = WRESTLER_TEMPLATES[wrestlerId];
    this.pushNews(`BAILED OUT STABLEMATE! Paid $${cost} to free ${tpl?.name ?? 'stablemate'} cleanly.`);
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

  bailOutWrestler(wrestlerId: string, bailCost: number): { ok: boolean; reason?: string } {
    const maxRoster = this.data.maxRosterSize || 4;
    if (this.data.rosterIds.length >= maxRoster) {
      return { ok: false, reason: `Stable full (${maxRoster}/${maxRoster})` };
    }
    if (this.data.rosterIds.includes(wrestlerId)) return { ok: false, reason: 'Already in stable' };
    if (this.data.cash < bailCost) return { ok: false, reason: `Needs $${bailCost}` };

    const ok = this.recruitWrestlerWithCondition(wrestlerId, {
      costCash: bailCost,
      initialLoyalty: 80,
    });
    if (!ok) return { ok: false, reason: 'Could not recruit' };

    const tpl = WRESTLER_TEMPLATES[wrestlerId];
    this.data.jailedWrestlerIds = this.data.jailedWrestlerIds.filter((id) => id !== wrestlerId);
    // Refill jail cell with another free agent
    const taken = new Set<string>([
      ...this.data.rosterIds,
      ...this.data.dojoScoutIds,
      ...this.data.jailedWrestlerIds,
    ]);
    this.data.rivalStables.forEach((s) => s.memberIds.forEach((id) => taken.add(id)));
    const nextInmate = pickDojoScouts(taken, 1)[0];
    if (nextInmate) this.data.jailedWrestlerIds.push(nextInmate);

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

  getTeamTint(): number | null {
    const scheme = TEAM_COLOR_SCHEMES.find((c) => c.id === this.data.teamColorId);
    return scheme?.tint ?? null;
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

  private checkPopularityTitleShots(): TitleTier[] {
    const unlocked: TitleTier[] = [];
    (['singles', 'tag', 'trios'] as TitleTier[]).forEach((tier) => {
      if (
        !this.data.titles[tier] &&
        !this.data.titleShots[tier] &&
        this.data.popularity >= TITLE_POPULARITY_REQ[tier]
      ) {
        this.data.titleShots[tier] = true;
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
      cheatedInMatch?: boolean;
    }
  ): {
    levelUps: string[];
    cashEarned: number;
    xpEarned: number;
    popSummary: MatchPopularitySummary;
  } {
    this.data.wins += 1;
    const bonusElimCash = match.isBattleRoyal ? (metrics.eliminations ?? 0) * 15 : 0;
    const beltsHeld = (['singles', 'tag', 'trios'] as TitleTier[]).filter((t) => this.data.titles[t]).length;
    const championBonusCash =
      beltsHeld > 0 ? Math.round(match.rewardCash * (0.4 + (beltsHeld - 1) * 0.15)) : 0;
    let cashEarned = match.rewardCash + bonusElimCash + championBonusCash;

    // Goal-unlocked Salary Multiplier!
    cashEarned = Math.round(cashEarned * (this.data.salaryMultiplier || 1.0));

    // Rule Breaker payout penalty (being a heel hurts merch & sponsor payouts!)
    const rbMult = this.getRuleBreakerPayoutMultiplier();
    const ruleBreakerPenaltyPct = Math.round((1 - rbMult) * 100);
    cashEarned = Math.max(20, Math.round(cashEarned * rbMult));

    // Goal progress tracking on match win
    if (!metrics.cheatedInMatch) {
      this.adjustMorality(4);
      this.recordGoalProgress('win_clean', 1);
    }
    if (match.isHardcore || match.isSteelCage || match.areaMatchType) {
      this.recordGoalProgress('win_hardcore', 1);
    }

    // Manager cash effects
    let managerNote: string | undefined;
    if (this.data.activeManagerId === 'eddie_vane') {
      cashEarned = Math.round(cashEarned * 1.35);
      managerNote = 'Eddie Vane: +35% Cash, -6 Popularity';
    } else if (this.data.activeManagerId === 'glamour_gus') {
      cashEarned = Math.max(15, Math.round(cashEarned * 0.6));
      managerNote = 'Glamour Gus: +50% Popularity, -40% Cash Cut';
    }

    this.data.cash += cashEarned;
    this.data.playerRankPoints += match.isChampionship ? 120 : match.isBattleRoyal ? 140 : 65;

    if (!this.data.completedMatches.includes(match.id)) {
      this.data.completedMatches.push(match.id);
    }

    if (match.isDoubleCross && match.turncoatId) {
      this.data.pendingDoubleCrossId = null;
      this.data.pendingBetrayalReason = null;
      // Turncoat leaves after losing the grudge match, but your other stablemates gain respect!
      const idx = this.data.rosterIds.indexOf(match.turncoatId);
      if (idx > 0) {
        this.data.rosterIds.splice(idx, 1);
        delete this.data.wrestlers[match.turncoatId];
      }
      this.pushNews(`CRUSHED THE DOUBLE-CROSS! Your stable stands united!`);
    }

    // Update rival stable record if applicable
    if (match.rivalStableId) {
      const rs = this.data.rivalStables.find((s) => s.id === match.rivalStableId);
      if (rs) {
        rs.losses += 1;
        rs.rankPoints = Math.max(700, rs.rankPoints - 40);
        if (match.titleTier) {
          rs.titlesHeld = rs.titlesHeld.filter((t) => t !== match.titleTier);
        }
      }
    }

    // Award Championship Belt if Title Match
    if (match.titleTier) {
      this.data.titles[match.titleTier] = true;
      this.data.titleShots[match.titleTier] = false;
      this.data.champion = true;
      this.pushNews(`${this.data.stableName} WON THE ${match.titleTier.toUpperCase()} CHAMPIONSHIP!`);
    }

    if (match.isBattleRoyal) {
      this.data.battleRoyalAvailable = false;
      this.data.titleShots.singles = true;
      this.pushNews(`${this.data.stableName} WON THE 20-WRESTLER BATTLE ROYAL! Free Title Shot earned!`);
    } else if (!this.data.battleRoyalAvailable && Math.random() < 0.28) {
      this.data.battleRoyalAvailable = true;
      this.pushNews(`SPECIAL EVENT! A 20-Wrestler Battle Royal just opened at the Ring!`);
    }

    if (match.isJailBreak && this.data.inJail) {
      this.data.inJail = false;
      this.data.jailSentence = null;
      this.pushNews(`EARLY RELEASE! Won ${match.name} and walked out of County Jail!`);
    }
    if (match.isJailbreakRiot) {
      this.data.inJail = false;
      this.data.jailSentence = null;
      this.data.wantedLevel = Math.min(5, this.data.wantedLevel + 1);
      this.data.ruleBreakerXp += 1;
      this.data.ruleBreakerLevel = Math.min(5, Math.floor(this.data.ruleBreakerXp / 2));
      const targetId = match.jailbreakTargetId;
      if (targetId && match.jailbreakTargetIsStablemate) {
        this.data.jailedRosterIds = this.data.jailedRosterIds.filter((id) => id !== targetId);
        const freedW = this.data.wrestlers[targetId];
        if (freedW) freedW.loyalty = Math.min(100, freedW.loyalty + 15);
        const tpl = WRESTLER_TEMPLATES[targetId];
        this.pushNews(
          `JAILBREAK RIOT SUCCESS!! Busted ${tpl?.name ?? 'stablemate'} out for FREE (+15 Loyalty, +1 Wanted Heat)!`
        );
      } else if (targetId && this.data.jailedWrestlerIds.includes(targetId)) {
        this.data.jailedWrestlerIds = this.data.jailedWrestlerIds.filter((id) => id !== targetId);
        const tpl = WRESTLER_TEMPLATES[targetId];
        // Refill cell with another free agent
        const taken = new Set<string>([
          ...this.data.rosterIds,
          ...this.data.dojoScoutIds,
          ...this.data.jailedWrestlerIds,
        ]);
        this.data.rivalStables.forEach((s) => s.memberIds.forEach((id) => taken.add(id)));
        const nextInmate = pickDojoScouts(taken, 1)[0];
        if (nextInmate) this.data.jailedWrestlerIds.push(nextInmate);

        if (
          this.data.rosterIds.length < (this.data.maxRosterSize || 4) &&
          !this.data.rosterIds.includes(targetId)
        ) {
          this.recruitWrestlerWithCondition(targetId, { initialLoyalty: 85 });
          this.pushNews(
            `JAILBREAK RIOT!! Busted ${tpl?.name ?? 'inmate'} out for $0 bail — joined your stable with 85 Loyalty! (+1 Wanted Heat)`
          );
        } else {
          this.pushNews(
            `JAILBREAK RIOT!! Busted ${tpl?.name ?? 'inmate'} out of County Jail! (+1 Wanted Heat)`
          );
        }
      } else if (this.data.jailedRosterIds.length > 0) {
        // Bust out the first locked stablemate if no specific target was passed
        const freedId = this.data.jailedRosterIds.shift()!;
        const freedW = this.data.wrestlers[freedId];
        if (freedW) freedW.loyalty = Math.min(100, freedW.loyalty + 15);
        const tpl = WRESTLER_TEMPLATES[freedId];
        this.pushNews(
          `JAILBREAK RIOT SUCCESS!! Busted ${tpl?.name ?? 'stablemate'} out for FREE (+15 Loyalty, +1 Wanted Heat)!`
        );
      }
    } else if (!metrics.cheatedInMatch && this.data.wantedLevel > 0) {
      // Winning a clean non-riot match cools down Police Heat by 1 star
      this.data.wantedLevel = Math.max(0, this.data.wantedLevel - 1);
    }
    if (match.areaMatchType === 'supermarket_brawl') {
      this.data.inventory.protein_shake += 1;
      this.data.inventory.electrolyte += 1;
      this.pushNews(`AISLE LOOT! Grabbed +1 Protein Shake & +1 Electro-Bolt from the Supermarket Brawl!`);
    }

    // Popularity calculation: turn-to-move ratio + decisiveness of the win + Manager & Face/Heel modifiers
    const turns = Math.max(1, metrics.totalTurns);
    const ratio = metrics.totalMoves / turns;
    const decisiveness = Math.round(metrics.remainingHpRatio * 100);
    const hypeBonus = Math.round(metrics.crowdHype * 0.12);
    let popularityGain = Math.max(
      8,
      Math.min(35, Math.round(ratio * 14 + metrics.remainingHpRatio * 12 + hypeBonus))
    );
    if (match.isFanChallenge) {
      popularityGain += 10;
      this.pushNews(`DEFENDED WRESTLING! Crushed the loudmouth street fan (+10 Bonus Popularity)!`);
    }
    if (!metrics.cheatedInMatch && this.data.ruleBreakerLevel === 0) {
      popularityGain += 3; // Clean Fan-Favorite bonus!
    }
    if (this.data.activeManagerId === 'glamour_gus') {
      popularityGain = Math.round(popularityGain * 1.5);
    } else if (this.data.activeManagerId === 'eddie_vane') {
      popularityGain = Math.max(1, popularityGain - 6);
    }
    this.data.popularity += popularityGain;

    let ratingLabel = 'SOLID BOUT';
    if (popularityGain >= 26) ratingLabel = '5-STAR CLASSIC!!';
    else if (popularityGain >= 19) ratingLabel = 'SHOWSTEALER!';
    else if (popularityGain >= 14) ratingLabel = 'CROWD PLEASER';

    const unlockedTitleShots = this.checkPopularityTitleShots();

    // XP, Level ups, Stablemate Loyalty & Revenge Pact checks!
    const participated = new Set(metrics.participatedIds ?? []);
    const isMultiMan = match.format === 'tag' || match.format === 'trios' || match.format === 'survivor';
    const levelUps: string[] = [];

    // Check if defeating this opponent recruits them ("Impressed by a fight")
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

      // Check active Revenge Pact!
      if (w.revengePact && idx > 0) {
        const pact = w.revengePact;
        const beatTarget =
          (match.rivalStableId && match.rivalStableId === pact.targetStableId) ||
          match.rivals.some((r) => r.id === pact.targetWrestlerId);
        if (beatTarget) {
          w.revengePact = null;
          w.loyalty = Math.min(100, w.loyalty + 25);
          levelUps.push(`REVENGE FULFILLED! ${tpl.name} gained +25 LOYALTY!`);
          this.pushNews(`REVENGE FULFILLED! ${tpl.name} got payback on ${pact.targetWrestlerName}!`);
        } else {
          pact.matchesLeft -= 1;
          if (pact.matchesLeft <= 0) {
            w.revengePact = null;
            w.loyalty = 10;
            this.data.pendingDoubleCrossId = w.id;
            this.data.pendingBetrayalReason = `You broke your promise of revenge against ${pact.targetWrestlerName} (${pact.targetStableName})!`;
            levelUps.push(`BETRAYAL!! ${tpl.name} is furious you broke your revenge promise!`);
            this.pushNews(`BETRAYAL!! ${tpl.name} turned on ${this.data.stableName} over an unfulfilled revenge pact!`);
          }
        }
      }

      // Loyalty boost: winning raises loyalty, and being chosen/tagged in multi-man raises it even faster!
      const prevLoyalty = w.loyalty;
      const loyaltyGain = (participated.has(id) ? 14 : 6) + (isMultiMan && participated.has(id) ? 8 : 0);
      w.loyalty = Math.min(100, w.loyalty + loyaltyGain);
      if (prevLoyalty < 75 && w.loyalty >= 75 && idx > 0) {
        levelUps.push(`${tpl.name} reached 75+ LOYALTY! TEAM MOVES UNLOCKED!`);
      }

      w.xp += match.rewardXp;
      while (w.xp >= xpForNextLevel(w.level)) {
        w.xp -= xpForNextLevel(w.level);
        w.level += 1;
        w.maxHp += tpl.growth.maxHp;
        w.hp = w.maxHp;
        w.maxSta += tpl.growth.maxSta;
        w.sta = w.maxSta;
        w.strike += tpl.growth.strike;
        w.grapple += tpl.growth.grapple;
        w.def += tpl.growth.def;
        w.spd += tpl.growth.spd;
        levelUps.push(`${tpl.name} reached LV ${w.level}!`);
      }
      w.hp = w.maxHp;
      w.sta = w.maxSta;
    }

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
        unlockedTitleShots,
        championBonusCash,
        managerNote,
        ruleBreakerPenaltyPct,
      },
    };
  }

  applyMatchDefeat(match: MatchDef): DefeatStakesSummary {
    this.data.losses += 1;
    this.data.playerRankPoints = Math.max(700, this.data.playerRankPoints - 45);
    const popPenalty = match.isFanChallenge ? 12 : 5;
    this.data.popularity = Math.max(0, this.data.popularity - popPenalty);
    if (match.isFanChallenge) {
      this.pushNews(`HUMILIATION!! Lost a Street Fight to a fan (-12 Popularity)!`);
    }

    const cashLost =
      this.data.cash > 0 ? Math.min(this.data.cash, Math.max(25, Math.round(this.data.cash * 0.25))) : 0;
    this.data.cash = Math.max(0, this.data.cash - cashLost);

    if (match.isBattleRoyal) {
      this.data.battleRoyalAvailable = false;
    }

    // Lower loyalty of non-captain stablemates on defeat & tick revenge pacts
    for (let i = 1; i < this.data.rosterIds.length; i++) {
      const w = this.data.wrestlers[this.data.rosterIds[i]];
      if (w) {
        w.loyalty = Math.max(0, w.loyalty - 16);
        if (w.revengePact) {
          w.revengePact.matchesLeft -= 1;
          if (w.revengePact.matchesLeft <= 0 && !this.data.pendingDoubleCrossId) {
            const pact = w.revengePact;
            w.revengePact = null;
            w.loyalty = 10;
            this.data.pendingDoubleCrossId = w.id;
            this.data.pendingBetrayalReason = `You failed to deliver revenge against ${pact.targetWrestlerName} (${pact.targetStableName})!`;
            const tpl = WRESTLER_TEMPLATES[w.id];
            this.pushNews(`BETRAYAL!! ${tpl?.name ?? 'A teammate'} turned on you after you broke their revenge pact!`);
          }
        }
      }
    }

    let departedWrestlerName: string | null = null;
    const poachedNames: string[] = [];
    let wantedAdded = 0;
    let jailedStablemateName: string | null = null;

    if (match.isJailbreakRiot) {
      // Failed Jailbreak Riot: severe Wanted Heat + Lockdown + Fibonacci sentence!
      wantedAdded = 2;
      this.data.wantedLevel = Math.min(5, this.data.wantedLevel + wantedAdded);
      this.imprisonPlayer('Crushed in Jailbreak Riot');
      this.data.popularity = Math.max(0, this.data.popularity - 10);

      const freeAllies = this.data.rosterIds
        .slice(1)
        .filter((id) => !this.data.jailedRosterIds.includes(id));
      if (freeAllies.length > 0) {
        const pinchedId = freeAllies[Math.floor(Math.random() * freeAllies.length)];
        this.data.jailedRosterIds.push(pinchedId);
        jailedStablemateName = WRESTLER_TEMPLATES[pinchedId]?.name ?? 'A stablemate';
      }
      this.pushNews(
        `RIOT CRUSHED!! Thrown in Lockdown (+2 Wanted Heat, -10 POP)${
          jailedStablemateName ? ` & ${jailedStablemateName} was locked in a cell!` : '!'
        }`
      );
    }

    if (match.isDoubleCross && match.turncoatId) {
      this.data.pendingDoubleCrossId = null;
      this.data.pendingBetrayalReason = null;
      // Losing a Double-Cross lets the turncoat leave AND poach up to 1-2 other stablemates!
      const tcIdx = this.data.rosterIds.indexOf(match.turncoatId);
      if (tcIdx > 0) {
        const tcTpl = WRESTLER_TEMPLATES[match.turncoatId];
        this.data.rosterIds.splice(tcIdx, 1);
        delete this.data.wrestlers[match.turncoatId];
        departedWrestlerName = tcTpl?.name ?? 'Turncoat';
      }
      const poachCount = Math.min(2, Math.max(0, this.data.rosterIds.length - 1));
      for (let p = 0; p < poachCount; p++) {
        const victimId = this.data.rosterIds.pop();
        if (victimId && victimId !== this.data.rosterIds[0]) {
          const vTpl = WRESTLER_TEMPLATES[victimId];
          delete this.data.wrestlers[victimId];
          if (vTpl) poachedNames.push(vTpl.name);
        }
      }
      if (poachedNames.length > 0) {
        this.pushNews(`DOUBLE-CROSS DISASTER! ${departedWrestlerName} poached ${poachedNames.join(' & ')}!`);
      }
    } else if (!match.isJailbreakRiot && this.data.rosterIds.length > 1) {
      // Check if a low-loyalty stablemate triggers a Double-Cross challenge!
      const lowLoyalty = this.data.rosterIds
        .slice(1)
        .map((id) => this.data.wrestlers[id])
        .filter((w): w is WrestlerState => Boolean(w) && w.loyalty < 45);

      if (!this.data.pendingDoubleCrossId && lowLoyalty.length > 0) {
        const suspect = lowLoyalty[Math.floor(Math.random() * lowLoyalty.length)];
        const dcChance = Math.min(0.85, (50 - suspect.loyalty) / 55);
        if (Math.random() < dcChance) {
          this.data.pendingDoubleCrossId = suspect.id;
          this.data.pendingBetrayalReason = `Low loyalty boiled over!`;
          const tpl = WRESTLER_TEMPLATES[suspect.id];
          this.pushNews(`DOUBLE-CROSS!! ${tpl?.name ?? 'A teammate'} turned on you and demands a match!`);
        }
      }

      // Otherwise normal desertion risk on defeat
      if (!this.data.pendingDoubleCrossId && Math.random() < 0.35) {
        const quitIdx = 1 + Math.floor(Math.random() * (this.data.rosterIds.length - 1));
        const quitId = this.data.rosterIds[quitIdx];
        const tpl = WRESTLER_TEMPLATES[quitId];
        this.data.rosterIds.splice(quitIdx, 1);
        this.data.jailedRosterIds = this.data.jailedRosterIds.filter((id) => id !== quitId);
        delete this.data.wrestlers[quitId];
        departedWrestlerName = tpl?.name ?? 'A teammate';
        this.pushNews(`FALLOUT! ${departedWrestlerName} walked out of ${this.data.stableName} after the loss!`);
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
    this.simulateOverworldRivalClash();
    void this.saveNow();
    return { cashLost, departedWrestlerName, poachedNames, wantedAdded, jailedStablemateName };
  }

  getNextObjectiveText(): string {
    if (this.data.inJail) {
      return `LOCKED UP IN COUNTY JAIL! Pay Bail at the Warden Desk OR trigger a JAILBREAK RIOT to bust out free!`;
    }
    if (this.data.jailedRosterIds.length > 0) {
      const lockedNames = this.data.jailedRosterIds
        .map((id) => WRESTLER_TEMPLATES[id]?.name ?? 'Stablemate')
        .join(', ');
      return `STABLEMATE LOCKED UP (${lockedNames})! Visit County Jail to Pay Bail or trigger a JAILBREAK RIOT!`;
    }
    // Highlight urgent Revenge Pacts first so the player never forgets!
    for (let i = 1; i < this.data.rosterIds.length; i++) {
      const w = this.data.wrestlers[this.data.rosterIds[i]];
      if (w?.revengePact) {
        const tpl = WRESTLER_TEMPLATES[w.id];
        return `REVENGE PACT (${w.revengePact.matchesLeft} LEFT): Beat ${w.revengePact.targetStableName} for ${tpl?.name ?? 'ally'} or face BETRAYAL!`;
      }
    }
    if (this.data.battleRoyalAvailable) {
      return '★ SPECIAL EVENT: 20-WRESTLER BATTLE ROYAL OPEN AT THE RING! ★';
    }
    const heldCount = (['singles', 'tag', 'trios'] as TitleTier[]).filter((t) => this.data.titles[t]).length;
    if (heldCount === 3) {
      return 'TRIPLE CROWN CHAMPIONS! Defend your Singles, Tag & Trios Belts!';
    }
    const nextShot = (['singles', 'tag', 'trios'] as TitleTier[]).find((t) => this.data.titleShots[t]);
    if (nextShot) {
      return `TITLE SHOT READY! Head to the Ring for your ${nextShot.toUpperCase()} CHAMPIONSHIP bout!`;
    }
    if (this.data.rosterIds.length < 2) {
      return 'Confront roving wrestlers to fight or recruit them, and train at the Heavy Bag / Squat Rack!';
    }
    return `RANK ${this.getPlayerRank()} • POP ${this.data.popularity} — Build Popularity or Bribe Promoter for Title Shots!`;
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
