// Who is in the stable and how he is: lookups, recruiting, order, looks and healing.
import { TEAM_COLOR_SCHEMES, WRESTLER_TEMPLATES } from '../../data/roster';
import type {
  InventoryState,
  OverworldRoomId,
  RevengePact,
  WrestlerAppearance,
  WrestlerPromise,
  WrestlerState,
} from '../../types';
import { isWrestlerBeltHolder, syncLegacyTitleFlags } from '../championships';
import { recordConflict } from '../relationships';
import { resolveProtectTeammatePromises } from '../worldSimulation';
import { buildWrestlerState } from './defaults';
import type { GameStateManager } from '../gameState';
import { inHospital } from '../hospital';

/** All this module may touch of the game state. */
export type RosterState = Pick<
  GameStateManager,
  | 'canRecruit'
  | 'data'
  | 'getActiveRevengePactBlockingTarget'
  | 'getActiveRoster'
  | 'getAverageLevel'
  | 'lastBookingError'
  | 'pushNews'
  | 'recruitWrestlerWithCondition'
  | 'refreshDojoScouts'
  | 'saveNow'
>;

export function getLeadWrestler(gs: RosterState): WrestlerState {
  return gs.data.wrestlers[gs.data.rosterIds[0]] ?? buildWrestlerState('rocco');
}

export function getWrestler(gs: RosterState, id: string): WrestlerState | undefined {
  return gs.data.wrestlers[id];
}

export function getActiveRoster(gs: RosterState): WrestlerState[] {
  const locked = new Set(gs.data.jailedRosterIds ?? []);
  return gs.data.rosterIds
    .filter((id, idx) => idx === 0 || (!locked.has(id) && !inHospital(gs.data, id)))
    .map((id) => gs.data.wrestlers[id])
    .filter(Boolean);
}

export function getAllRoster(gs: RosterState): WrestlerState[] {
  return gs.data.rosterIds.map((id) => gs.data.wrestlers[id]).filter(Boolean);
}

export function isWrestlerJailed(gs: RosterState, id: string): boolean {
  const w = gs.data.wrestlers[id];
  if (w?.criminalRecord?.inJail) return true;
  return (gs.data.jailedRosterIds ?? []).includes(id) || (gs.data.jailedWrestlerIds ?? []).includes(id);
}

export function getAverageLevel(gs: RosterState): number {
  const roster = gs.getActiveRoster();
  if (roster.length === 0) return 1;
  return Math.max(1, Math.round(roster.reduce((s, w) => s + w.level, 0) / roster.length));
}

export function healAllFull(gs: RosterState): void {
  for (const id of gs.data.rosterIds) {
    const w = gs.data.wrestlers[id];
    if (w) {
      w.hp = w.maxHp;
      w.sta = w.maxSta;
    }
  }
}

export function canRecruit(gs: RosterState, id: string): { ok: boolean; reason?: string } {
  const tpl = WRESTLER_TEMPLATES[id];
  if (!tpl) return { ok: false, reason: 'Unknown wrestler' };
  if (gs.data.rosterIds.includes(id)) return { ok: false, reason: 'Already in stable' };
  const revengeBlock = gs.getActiveRevengePactBlockingTarget(id);
  if (revengeBlock) {
    return { ok: false, reason: revengeBlock.reason };
  }
  const limit = gs.data.maxRosterSize || 4;
  if (gs.data.rosterIds.length >= limit) return { ok: false, reason: `Stable full (${limit}/${limit})` };
  if (gs.data.cash < tpl.recruitCost) {
    return { ok: false, reason: `Needs $${tpl.recruitCost}` };
  }
  return { ok: true };
}

export function recruitWrestler(gs: RosterState, id: string): boolean {
  const check = gs.canRecruit(id);
  if (!check.ok) {
    if (check.reason) {
      gs.lastBookingError = check.reason;
      gs.pushNews(check.reason);
    }
    return false;
  }
  const tpl = WRESTLER_TEMPLATES[id];
  return gs.recruitWrestlerWithCondition(id, { costCash: tpl.recruitCost });
}

export function recruitWrestlerWithCondition(
  gs: RosterState,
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
  if (gs.data.rosterIds.includes(id)) return false;
  const revengeBlock = gs.getActiveRevengePactBlockingTarget(id);
  if (revengeBlock) {
    gs.lastBookingError = revengeBlock.reason;
    gs.pushNews(revengeBlock.reason);
    return false;
  }
  if (gs.data.rosterIds.length >= (gs.data.maxRosterSize || 4)) return false;

  const costCash = opts.costCash ?? 0;
  if (costCash > 0 && gs.data.cash < costCash) return false;
  if (opts.consumeItem) {
    const ownedQty = Math.floor(Number(gs.data.inventory[opts.consumeItem] ?? 0));
    if (!Number.isFinite(ownedQty) || ownedQty < 1) {
      return false;
    }
  }

  if (costCash > 0) gs.data.cash -= costCash;
  if (opts.consumeItem) {
    gs.data.inventory[opts.consumeItem] = Math.max(0, Math.floor(Number(gs.data.inventory[opts.consumeItem] ?? 0)) - 1);
  }

  // Remove from any rival stable (updating that wrestler's stableId rather than deleting them)
  for (const rs of gs.data.rivalStables) {
    const mIdx = rs.memberIds.indexOf(id);
    if (mIdx >= 0) {
      rs.memberIds.splice(mIdx, 1);
    }
  }

  // Preserve existing authoritative WrestlerState record! Never overwrite progression!
  let w = gs.data.wrestlers[id];
  if (!w) {
    w = buildWrestlerState(id);
    gs.data.wrestlers[id] = w;
  }

  w.stableId = 'player';
  w.currentLocation = gs.data.currentRoom;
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
  const avgLvl = gs.getAverageLevel();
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

  gs.data.rosterIds.push(id);
  if (gs.data.disgruntledApproachId === id) {
    gs.data.disgruntledApproachId = null;
  }
  syncLegacyTitleFlags(gs.data);
  gs.refreshDojoScouts();
  void gs.saveNow();
  return true;
}

export function dismissWrestler(
  gs: RosterState,
  id: string,
  reason = 'Released from stable',
  opts: { byPlayer?: boolean } = {}
): boolean {
  const idx = gs.data.rosterIds.indexOf(id);
  if (idx <= 0) return false; // Cannot dismiss player captain
  const byPlayer = opts.byPlayer !== false;
  gs.data.rosterIds.splice(idx, 1);
  gs.data.jailedRosterIds = (gs.data.jailedRosterIds ?? []).filter((x) => x !== id);
  if (gs.data.selectedSpotterId === id) gs.data.selectedSpotterId = null;
  const w = gs.data.wrestlers[id];
  if (w) {
    // NEVER delete persistent record — wrestler remains in the world with all progression & belts!
    w.stableId = null;
    w.loyalty = Math.max(10, w.loyalty - 25);
    recordConflict(gs.data, gs.data.rosterIds[0], id, 20, reason);
  }
  syncLegacyTitleFlags(gs.data);
  gs.pushNews(`${WRESTLER_TEMPLATES[id]?.name ?? 'Wrestler'} left ${gs.data.stableName} (${reason}).`);

  // Resolve any protect_teammate promises targeting this departed wrestler
  const protectRes = resolveProtectTeammatePromises(gs.data, id, byPlayer ? 'broken' : 'voided', reason);
  if (protectRes.triggeredBetrayerId && !gs.data.pendingDoubleCrossId) {
    gs.data.pendingDoubleCrossId = protectRes.triggeredBetrayerId;
    gs.data.pendingBetrayalReason = protectRes.betrayalReason;
  }

  void gs.saveNow();
  return true;
}

export function swapRosterOrder(gs: RosterState, idxA: number, idxB: number): void {
  if (idxA < 0 || idxB < 0 || idxA >= gs.data.rosterIds.length || idxB >= gs.data.rosterIds.length) {
    return;
  }
  const tmp = gs.data.rosterIds[idxA];
  gs.data.rosterIds[idxA] = gs.data.rosterIds[idxB];
  gs.data.rosterIds[idxB] = tmp;
  void gs.saveNow();
}

export function saveCustomAppearance(gs: RosterState, wrestlerId: string, appearance: WrestlerAppearance): void {
  gs.data.customAppearances[wrestlerId] = { ...appearance };
  void gs.saveNow();
}

/** A stable dresses alike: yours like its captain or in the bought scheme, a rival's in its own colour. */
export function inStableGear(gs: RosterState, wrestlerId: string, appearance: WrestlerAppearance): WrestlerAppearance {
  if (gs.data.rosterIds.includes(wrestlerId)) {
    if (gs.data.teamColorId === 'mixed') return appearance;
    const captain = (WRESTLER_TEMPLATES[gs.data.rosterIds[0]] ?? WRESTLER_TEMPLATES.rocco).appearance;
    const scheme = TEAM_COLOR_SCHEMES.find((c) => c.id === gs.data.teamColorId);
    const bought = scheme && scheme.tint !== null ? scheme.accentColor : undefined;
    return {
      ...appearance,
      primaryColor: bought ?? captain.primaryColor,
      secondaryColor: captain.secondaryColor,
      bootColor: captain.bootColor,
    };
  }
  const stable = gs.data.rivalStables.find((s) => s.memberIds.includes(wrestlerId));
  if (!stable) return appearance;
  return { ...appearance, primaryColor: stable.accentColor, secondaryColor: '#f1f2f6', bootColor: '#1e272e' };
}

/** Returns true if a given wrestler currently holds a physical championship belt. */
export function isWrestlerChampion(gs: RosterState, wrestlerId: string): boolean {
  return isWrestlerBeltHolder(gs.data, wrestlerId);
}

export function setCurrentRoom(gs: RosterState, room: OverworldRoomId): void {
  gs.data.currentRoom = room;
  void gs.saveNow();
}
