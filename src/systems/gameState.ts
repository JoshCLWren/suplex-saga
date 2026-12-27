import type {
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
  TitleShotRoute,
  TitleTier,
  WrestlerAppearance,
  WrestlerPromise,
  WrestlerPromiseType,
  WrestlerState,
} from '../types';
import {
  createDefaultSave,
  type RankingEntry,
  type MatchPopularitySummary,
  type DefeatStakesSummary,
} from './state/defaults';
import { hydrate, startAutoSave, startDraftedGame, resetNewGame, saveNow } from './state/saves';
import {
  getLeadWrestler,
  getWrestler,
  getActiveRoster,
  getAllRoster,
  isWrestlerJailed,
  getAverageLevel,
  healAllFull,
  canRecruit,
  recruitWrestler,
  recruitWrestlerWithCondition,
  dismissWrestler,
  swapRosterOrder,
  saveCustomAppearance,
  inStableGear,
  isWrestlerChampion,
  setCurrentRoom,
} from './state/roster';
import {
  setSelectedSpotter,
  spotterCandidatesFor,
  getSpotterBonus,
  applyHeavyBagResult,
  applySquatRackResult,
  applyRingDrillsResult,
  clearNeckInjury,
} from './state/training';
import {
  getActiveRevengePactBlockingTarget,
  getProtectTeammatePromisesForTarget,
  canTriggerPendingDoubleCross,
  buildRovingAltercation,
  refreshDojoScouts,
  resolveInfighting,
  addPromiseToWrestler,
  buildRoomEncounter,
  buildPromiseOffer,
} from './state/promises';
import {
  buyItem,
  getEquippedWeapon,
  setWrestlerEquippedWeapon,
  buyWeapon,
  pickupGroundWeapon,
  equipWeapon,
  consumeWeaponUse,
  hireProtection,
  consumeProtectionCharge,
  getActiveManager,
  selectOrBuyTeamColor,
  selectOrBuyTeamOutfit,
  buyClosetUpgrade,
  hireOrActivateManager,
} from './state/shop';
import {
  getRankings,
  getPlayerRank,
  getTitleHolder,
  simulateOverworldRivalClash,
  pushNews,
  bribePromoterForTitleShot,
  bookTitleShot,
  checkPopularityTitleShots,
} from './state/league';
import {
  getAvailableMembersForStable,
  createRandomMatchForStable,
  createTitleMatch,
  createGauntlet,
  createRoyal,
  createDoubleCrossMatch,
  createSteelCageMatch,
  createHardcoreMatch,
  createEliminationMatch,
  createHandicapMatch,
  createJailbreakRiot,
  createAreaMatch,
  createMatchAgainstWrestler,
} from './state/booking';
import {
  getMoralityInfo,
  adjustMorality,
  adjustIndividualMorality,
  ensureGoalOffer,
  chooseGoal,
  recordGoalProgress,
  getRuleBreakerPayoutMultiplier,
  recordCheatSuccess,
  recordCheatCaughtDQ,
} from './state/conduct';
import {
  getFibonacciSentenceMinutes,
  getMoralitySentenceReductionPct,
  imprisonWrestlerById,
  releaseWrestlerById,
  imprisonPlayer,
  signForGuard,
  mouthOffToGuard,
  tickJailSentence,
  interactWithCellmate,
  bribeCopsForRelease,
  createCopWrestlerMatch,
  createPrisonHitMatch,
  attemptRobNpc,
  payOwnBail,
  bailOutStablemate,
  clearWantedWarrant,
  visitableInmateIds,
  payBailOnly,
  bailOutWrestler,
} from './state/jail';
import {
  rollPostMatchMoment,
  applyMatchVictory,
  applyMatchDefeat,
  getNextObjectiveText,
  getScore,
} from './state/results';

export {
  TITLE_BRIBE_COST,
  TITLE_POPULARITY_REQ,
  buildWrestlerState,
  pickDojoScouts,
  renameOldStables,
  createDefaultSave,
  xpForNextLevel,
} from './state/defaults';
export type { RankingEntry, MatchPopularitySummary, DefeatStakesSummary } from './state/defaults';

export class GameStateManager {
  data: SaveData = createDefaultSave();
  hasExistingSave = false;
  activeMatchId: string | null = null;
  pendingMatch: MatchDef | null = null;
  lastBookingError: string | null = null;
  screen: 'title' | 'draft' | 'playing' | 'battle' | 'gameover' = 'title';
  unsubAutoSave: (() => void) | null = null;

  // saves

  hydrate(): Promise<boolean> {
    return hydrate(this);
  }

  startAutoSave(): void {
    startAutoSave(this);
  }

  startDraftedGame(starterId: string, stableName: string): Promise<void> {
    return startDraftedGame(this, starterId, stableName);
  }

  resetNewGame(): Promise<void> {
    return resetNewGame(this);
  }

  saveNow(): Promise<void> {
    return saveNow(this);
  }

  // roster

  getLeadWrestler(): WrestlerState {
    return getLeadWrestler(this);
  }

  getWrestler(id: string): WrestlerState | undefined {
    return getWrestler(this, id);
  }

  getActiveRoster(): WrestlerState[] {
    return getActiveRoster(this);
  }

  getAllRoster(): WrestlerState[] {
    return getAllRoster(this);
  }

  isWrestlerJailed(id: string): boolean {
    return isWrestlerJailed(this, id);
  }

  getAverageLevel(): number {
    return getAverageLevel(this);
  }

  healAllFull(): void {
    healAllFull(this);
  }

  canRecruit(id: string): { ok: boolean; reason?: string } {
    return canRecruit(this, id);
  }

  recruitWrestler(id: string): boolean {
    return recruitWrestler(this, id);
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
    return recruitWrestlerWithCondition(this, id, opts);
  }

  dismissWrestler(id: string, reason = 'Released from stable', opts: { byPlayer?: boolean } = {}): boolean {
    return dismissWrestler(this, id, reason, opts);
  }

  swapRosterOrder(idxA: number, idxB: number): void {
    swapRosterOrder(this, idxA, idxB);
  }

  saveCustomAppearance(wrestlerId: string, appearance: WrestlerAppearance): void {
    saveCustomAppearance(this, wrestlerId, appearance);
  }

  /** A stable dresses alike: yours like its captain or in the bought scheme, a rival's in its own colour. */
  inStableGear(wrestlerId: string, appearance: WrestlerAppearance): WrestlerAppearance {
    return inStableGear(this, wrestlerId, appearance);
  }

  /** Returns true if a given wrestler currently holds a physical championship belt. */
  isWrestlerChampion(wrestlerId: string): boolean {
    return isWrestlerChampion(this, wrestlerId);
  }

  setCurrentRoom(room: OverworldRoomId): void {
    setCurrentRoom(this, room);
  }

  // training

  setSelectedSpotter(spotterId: string | null): void {
    setSelectedSpotter(this, spotterId);
  }

  getSpotterCandidates(traineeId: string) {
    return spotterCandidatesFor(this, traineeId);
  }

  getSpotterBonus(
    traineeId: string,
    station: 'heavy_bag' | 'squat_rack'
  ): {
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
    return getSpotterBonus(this, traineeId, station);
  }

  applyHeavyBagResult(
    id: string,
    punches: number,
    target: number,
    gassedOut: boolean
  ): { statText: string; cashEarned: number; passed: boolean; chemistryGain?: number } {
    return applyHeavyBagResult(this, id, punches, target, gassedOut);
  }

  applySquatRackResult(
    id: string,
    hits: number,
    totalNotes: number,
    perfects: number,
    droppedBar: boolean
  ): { statText: string; cashEarned: number; neckInjured: boolean; chemistryGain?: number } {
    return applySquatRackResult(this, id, hits, totalNotes, perfects, droppedBar);
  }

  applyRingDrillsResult(id: string): { statText: string; cashEarned: number; chemistryGain?: number } {
    return applyRingDrillsResult(this, id);
  }

  clearNeckInjury(wrestlerId: string): boolean {
    return clearNeckInjury(this, wrestlerId);
  }

  // promises

  getActiveRevengePactBlockingTarget(targetId: string): {
    requesterId: string;
    requesterName: string;
    targetName: string;
    reason: string;
  } | null {
    return getActiveRevengePactBlockingTarget(this, targetId);
  }

  getProtectTeammatePromisesForTarget(targetId: string): Array<{
    requesterId: string;
    requesterName: string;
    targetName: string;
  }> {
    return getProtectTeammatePromisesForTarget(this, targetId);
  }

  canTriggerPendingDoubleCross(): boolean {
    return canTriggerPendingDoubleCross(this);
  }

  buildRovingAltercation(wrestlerId: string, stableId: string | null): RovingAltercation {
    return buildRovingAltercation(this, wrestlerId, stableId);
  }

  refreshDojoScouts(): void {
    refreshDojoScouts(this);
  }

  resolveInfighting(
    fighterAId: string,
    fighterBId: string,
    choice: 'break_up' | 'reconcile' | 'side_a' | 'side_b' | 'let_fight' | 'expel_a' | 'expel_b'
  ): string {
    return resolveInfighting(this, fighterAId, fighterBId, choice);
  }

  addPromiseToWrestler(
    wrestlerId: string,
    promise: Omit<WrestlerPromise, 'id' | 'requesterId'>
  ): WrestlerPromise | null {
    return addPromiseToWrestler(this, wrestlerId, promise);
  }

  buildRoomEncounter(
    wrestlerId: string,
    stableId: string | null,
    roomId: OverworldRoomId,
    opts: { isFan?: boolean; isJailed?: boolean } = {}
  ): RovingAltercation {
    return buildRoomEncounter(this, wrestlerId, stableId, roomId, opts);
  }

  buildPromiseOffer(
    wrestlerId: string,
    stableId: string | null,
    preferredType?: WrestlerPromiseType
  ): Omit<WrestlerPromise, 'id' | 'requesterId'> {
    return buildPromiseOffer(this, wrestlerId, stableId, preferredType);
  }

  // shop

  buyItem(itemId: keyof InventoryState): boolean {
    return buyItem(this, itemId);
  }

  getEquippedWeapon(): { owned: import('../types').OwnedWeapon; def: import('../types').WeaponDef } | null {
    return getEquippedWeapon(this);
  }

  setWrestlerEquippedWeapon(wrestlerId: string, weaponId: string | null): void {
    setWrestlerEquippedWeapon(this, wrestlerId, weaponId);
  }

  buyWeapon(weaponId: string): { ok: boolean; reason?: string } {
    return buyWeapon(this, weaponId);
  }

  pickupGroundWeapon(weaponId: string): { ok: boolean; uid?: string; def?: import('../types').WeaponDef } {
    return pickupGroundWeapon(this, weaponId);
  }

  equipWeapon(uid: string | null): void {
    equipWeapon(this, uid);
  }

  consumeWeaponUse(uid: string): { broken: boolean; remaining: number; def?: import('../types').WeaponDef } {
    return consumeWeaponUse(this, uid);
  }

  hireProtection(): { ok: boolean; reason?: string } {
    return hireProtection(this);
  }

  consumeProtectionCharge(): boolean {
    return consumeProtectionCharge(this);
  }

  getActiveManager(): ManagerDef | null {
    return getActiveManager(this);
  }

  selectOrBuyTeamColor(colorId: string): { ok: boolean; reason?: string } {
    return selectOrBuyTeamColor(this, colorId);
  }

  selectOrBuyTeamOutfit(outfitId: string): { ok: boolean; reason?: string } {
    return selectOrBuyTeamOutfit(this, outfitId);
  }

  buyClosetUpgrade(upgradeId: string): { ok: boolean; reason?: string } {
    return buyClosetUpgrade(this, upgradeId);
  }

  hireOrActivateManager(managerId: string | null): { ok: boolean; reason?: string } {
    return hireOrActivateManager(this, managerId);
  }

  // league

  getRankings(): RankingEntry[] {
    return getRankings(this);
  }

  getPlayerRank(): number {
    return getPlayerRank(this);
  }

  getTitleHolder(tier: TitleTier): { isPlayer: boolean; name: string; stable?: RivalStable; holderIds: string[] } {
    return getTitleHolder(this, tier);
  }

  simulateOverworldRivalClash(): string {
    return simulateOverworldRivalClash(this);
  }

  pushNews(msg: string): void {
    pushNews(this, msg);
  }

  bribePromoterForTitleShot(tier: TitleTier): { ok: boolean; reason?: string } {
    return bribePromoterForTitleShot(this, tier);
  }

  bookTitleShot(tier: TitleTier, route: TitleShotRoute): void {
    bookTitleShot(this, tier, route);
  }

  checkPopularityTitleShots(): TitleTier[] {
    return checkPopularityTitleShots(this);
  }

  // booking

  getAvailableMembersForStable(stable: RivalStable): string[] {
    return getAvailableMembersForStable(this, stable);
  }

  createRandomMatchForStable(stableId: string, forcedFormat?: MatchFormat): MatchDef | null {
    return createRandomMatchForStable(this, stableId, forcedFormat);
  }

  createTitleMatch(tier: TitleTier): MatchDef | null {
    return createTitleMatch(this, tier);
  }

  createGauntlet(): MatchDef {
    return createGauntlet(this);
  }

  createRoyal(): MatchDef {
    return createRoyal(this);
  }

  createDoubleCrossMatch(turncoatId: string): MatchDef | null {
    return createDoubleCrossMatch(this, turncoatId);
  }

  createSteelCageMatch(): MatchDef | null {
    return createSteelCageMatch(this);
  }

  createHardcoreMatch(): MatchDef | null {
    return createHardcoreMatch(this);
  }

  createEliminationMatch(): MatchDef | null {
    return createEliminationMatch(this);
  }

  createHandicapMatch(mode: 'handicap_1v2' | 'handicap_2v3'): MatchDef | null {
    return createHandicapMatch(this, mode);
  }

  createJailbreakRiot(targetId?: string, isStablemate = false): MatchDef {
    return createJailbreakRiot(this, targetId, isStablemate);
  }

  createAreaMatch(
    areaMatchType: AreaMatchType,
    opponentId: string,
    opts: { isFanChallenge?: boolean; isJailBreak?: boolean; stableId?: string | null } = {}
  ): MatchDef {
    return createAreaMatch(this, areaMatchType, opponentId, opts);
  }

  createMatchAgainstWrestler(
    wrestlerId: string,
    stableId: string | null,
    opts: { recruitOnWin?: boolean; forcedFormat?: MatchFormat } = {}
  ): MatchDef | null {
    return createMatchAgainstWrestler(this, wrestlerId, stableId, opts);
  }

  // conduct

  getMoralityInfo(wrestlerId?: string): {
    value: number;
    face: number;
    heel: number;
    label: string;
    color: string;
    isHeel: boolean;
    isFace: boolean;
  } {
    return getMoralityInfo(this, wrestlerId);
  }

  /**
   * Shifts the separate Face or Heel meter on the lead wrestler (and mirrors to global HUD fields):
   * - Positive delta boosts Face/Babyface honor meter (0..100)
   * - Negative delta boosts Heel/Rule-Breaker heat meter (0..100)
   * Both meters rise independently, allowing a "Beloved Rule-Breaker" or "Honorable Villain"!
   */
  adjustMorality(delta: number, reason?: string): number {
    return adjustMorality(this, delta, reason);
  }

  adjustIndividualMorality(wrestlerId: string, faceDelta: number, heelDelta: number): void {
    adjustIndividualMorality(this, wrestlerId, faceDelta, heelDelta);
  }

  ensureGoalOffer(forceNew = false): import('../types').DualGoalOffer {
    return ensureGoalOffer(this, forceNew);
  }

  chooseGoal(alignment: 'good' | 'bad'): void {
    chooseGoal(this, alignment);
  }

  recordGoalProgress(kind: import('../types').DualGoalOption['kind'], amount = 1): string | null {
    return recordGoalProgress(this, kind, amount);
  }

  getRuleBreakerPayoutMultiplier(): number {
    return getRuleBreakerPayoutMultiplier(this);
  }

  recordCheatSuccess(): { leveledUp: boolean; newLevel: number; popLost: number } {
    return recordCheatSuccess(this);
  }

  recordCheatCaughtDQ(): void {
    recordCheatCaughtDQ(this);
  }

  // jail

  getFibonacciSentenceMinutes(offenseNumber: number): number {
    return getFibonacciSentenceMinutes(this, offenseNumber);
  }

  getMoralitySentenceReductionPct(wrestlerId?: string): number {
    return getMoralitySentenceReductionPct(this, wrestlerId);
  }

  imprisonWrestlerById(wrestlerId: string, reason: string): import('../types').JailSentenceState | null {
    return imprisonWrestlerById(this, wrestlerId, reason);
  }

  releaseWrestlerById(wrestlerId: string, dest: OverworldRoomId = 'streets'): void {
    releaseWrestlerById(this, wrestlerId, dest);
  }

  imprisonPlayer(reason: string): import('../types').JailSentenceState {
    return imprisonPlayer(this, reason);
  }

  /** An autograph for the man on the desk. False if he already has one. */
  signForGuard(): boolean {
    return signForGuard(this);
  }

  mouthOffToGuard(): boolean {
    return mouthOffToGuard(this);
  }

  tickJailSentence(dtSeconds: number): boolean {
    return tickJailSentence(this, dtSeconds);
  }

  interactWithCellmate(action: 'befriend' | 'antagonize'): {
    affinity: number;
    status: 'neutral' | 'friend' | 'enemy';
    message: string;
  } {
    return interactWithCellmate(this, action);
  }

  bribeCopsForRelease(): { ok: boolean; cost: number; reason?: string } {
    return bribeCopsForRelease(this);
  }

  createCopWrestlerMatch(): MatchDef {
    return createCopWrestlerMatch(this);
  }

  createPrisonHitMatch(targetWrestlerId?: string): MatchDef {
    return createPrisonHitMatch(this, targetWrestlerId);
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
    return attemptRobNpc(this, roomId);
  }

  payOwnBail(): { ok: boolean; paid: number; reason?: string } {
    return payOwnBail(this);
  }

  bailOutStablemate(wrestlerId: string): { ok: boolean; reason?: string } {
    return bailOutStablemate(this, wrestlerId);
  }

  clearWantedWarrant(): { ok: boolean; reason?: string; cost?: number } {
    return clearWantedWarrant(this);
  }

  // The desk reaches everyone, even when the three painted cells are full.
  visitableInmateIds(): string[] {
    return visitableInmateIds(this);
  }

  payBailOnly(id: string): { ok: boolean; reason?: string } {
    return payBailOnly(this, id);
  }

  bailOutWrestler(wrestlerId: string, bailCost: number): { ok: boolean; reason?: string } {
    return bailOutWrestler(this, wrestlerId, bailCost);
  }

  // results

  rollPostMatchMoment(): {
    kind: 'celebration' | 'humiliation';
    title: string;
    description: string;
    moralityDelta: number;
    popDelta: number;
  } {
    return rollPostMatchMoment(this);
  }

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
    return applyMatchVictory(this, match, metrics);
  }

  applyMatchDefeat(
    match: MatchDef,
    opts: { byDisqualification?: boolean; byCountout?: boolean } = {}
  ): DefeatStakesSummary {
    return applyMatchDefeat(this, match, opts);
  }

  getNextObjectiveText(): string {
    return getNextObjectiveText(this);
  }

  getScore(): number {
    return getScore(this);
  }
}

export const gameState = new GameStateManager();
