import { indiePlaytestActive } from '../devPlaytest';
// Loading, repairing and writing the save.
import { isBannedName, randomRingName } from '../../data/ringNames';
import { deleteState, loadState, registerAutoSave, saveState } from '@pillowfort/web-kit/platform';
import { GROUND_WEAPON_USES, WEAPON_CATALOG, restoreWrestlerTemplate, WRESTLER_TEMPLATES } from '../../data/roster';
import type { OverworldRoomId, SaveData, WrestlerAppearance, WrestlerState } from '../../types';
import { applyCast, castWith } from '../../data/openCast';
import { createInitialChampionships, syncLegacyTitleFlags } from '../championships';
import { ensureAll64WrestlersInitialized } from '../worldSimulation';
import { SAVE_KEY, buildWrestlerState, renameOldStables, createDefaultSave } from './defaults';
import type { GameStateManager } from '../gameState';
import { makeGymCareer, restoreGymCareer } from './firstGym';

/** All this module may touch of the game state. */
export type SavesState = Pick<GameStateManager, 'data' | 'hasExistingSave' | 'saveNow' | 'unsubAutoSave'>;

export async function hydrate(gs: SavesState): Promise<boolean> {
  if (indiePlaytestActive()) return false;
  const loaded = await loadState<Partial<SaveData> | null>(SAVE_KEY, null);
  if (!loaded || typeof loaded !== 'object' || !Array.isArray(loaded.rosterIds) || loaded.rosterIds.length === 0) {
    gs.data = createDefaultSave();
    gs.hasExistingSave = false;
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
      const {
        wins,
        losses,
        popularity,
        faceMeter,
        heelMeter,
        ruleBreakerXp,
        ruleBreakerLevel,
        criminalRecord,
        currentLocation,
        ...stats
      } = base;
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

  const jailedWrestlerIds = Array.isArray(raw.jailedWrestlerIds)
    ? raw.jailedWrestlerIds.filter((id) => Boolean(WRESTLER_TEMPLATES[id]))
    : def.jailedWrestlerIds.filter((id) => !validRoster.includes(id));
  const validRooms: OverworldRoomId[] = ['dojo', 'arena', 'streets', 'jail', 'bank', 'grocery'];
  const currentRoom: OverworldRoomId =
    raw.currentRoom && validRooms.includes(raw.currentRoom) ? raw.currentRoom : 'dojo';
  const customAppearances: Record<string, WrestlerAppearance> =
    raw.customAppearances && typeof raw.customAppearances === 'object' ? raw.customAppearances : {};

  // before the hero is put back: he keeps the man the player chose
  const cast = Array.isArray(raw.cast) ? raw.cast : def.cast;
  applyCast(cast);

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

  gs.data = {
    ...def,
    ...raw,
    schemaVersion: 4,
    draftCompleted: Boolean(raw.draftCompleted ?? true),
    cast,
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
    grudges: raw.grudges ?? [],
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
    jailOffenses: raw.jailOffenses && typeof raw.jailOffenses === 'object' ? { ...raw.jailOffenses } : {},
    wantedLevel: Number.isFinite(raw.wantedLevel) ? Math.max(0, Math.min(5, Math.round(raw.wantedLevel!))) : 0,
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
      ? raw.weapons
          .filter(
            (w) =>
              w &&
              typeof w.uid === 'string' &&
              typeof w.weaponId === 'string' &&
              Boolean(WEAPON_CATALOG[w.weaponId]) &&
              Number.isFinite(w.durability) &&
              w.durability > 0
          )
          // ground pickups were one use before 0.71.0; bring saved ones up to the new count
          .map((w) =>
            w.maxDurability === 1 ? { ...w, durability: GROUND_WEAPON_USES, maxDurability: GROUND_WEAPON_USES } : w
          )
      : [],
    equippedWeaponUid: typeof raw.equippedWeaponUid === 'string' ? raw.equippedWeaponUid : null,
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
    relationships: raw.relationships && typeof raw.relationships === 'object' ? { ...raw.relationships } : {},
    championships,
    selectedSpotterId: typeof raw.selectedSpotterId === 'string' ? raw.selectedSpotterId : null,
    disgruntledApproachId: typeof raw.disgruntledApproachId === 'string' ? raw.disgruntledApproachId : null,
    totalWorldMatches: Number.isFinite(raw.totalWorldMatches) ? Math.max(0, raw.totalWorldMatches!) : 0,
  };

  ensureAll64WrestlersInitialized(gs.data);
  syncLegacyTitleFlags(gs.data);
  gs.hasExistingSave = true;
  return true;
}

export const GYM_SAVE_KEY = 'suplex_saga_gym_v1';

export async function hydrateGym(gs: SavesState): Promise<boolean> {
  if (indiePlaytestActive()) return false;
  const data = await loadState<SaveData | null>(GYM_SAVE_KEY, null);
  if (!data || !restoreGymCareer(data)) return false;
  gs.data = data;
  gs.hasExistingSave = true;
  return true;
}

export async function startGymCareer(gs: SavesState, starterId: string, stableName: string): Promise<void> {
  gs.data = makeGymCareer(WRESTLER_TEMPLATES[starterId], stableName);
  gs.hasExistingSave = true;
  await gs.saveNow();
}

export function startAutoSave(gs: SavesState): void {
  if (indiePlaytestActive() || gs.unsubAutoSave) return;
  gs.unsubAutoSave = registerAutoSave(() => gs.data, {
    intervalMs: 12000,
    key: gs.data.gym ? GYM_SAVE_KEY : SAVE_KEY,
  });
}

export async function startDraftedGame(gs: SavesState, starterId: string, stableName: string): Promise<void> {
  // the man the player just chose, before a new career draws everyone again
  const chosen = structuredClone(WRESTLER_TEMPLATES[starterId]);
  gs.data = createDefaultSave(starterId, stableName);
  gs.data.cast = castWith(gs.data.cast, starterId, chosen.appearance.model);
  applyCast(gs.data.cast);
  restoreWrestlerTemplate(chosen);
  gs.data.draftCompleted = true;
  gs.data.hero = chosen;
  gs.hasExistingSave = true;
  if (!indiePlaytestActive()) await deleteState(SAVE_KEY);
  await gs.saveNow();
}

export async function resetNewGame(gs: SavesState): Promise<void> {
  gs.data = createDefaultSave();
  gs.hasExistingSave = false;
  if (!indiePlaytestActive()) await deleteState(SAVE_KEY);
}

export async function saveNow(gs: SavesState): Promise<void> {
  if (indiePlaytestActive()) return;
  await saveState(gs.data.gym ? GYM_SAVE_KEY : SAVE_KEY, gs.data);
}
