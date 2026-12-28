// Pacts, betrayals, and the men met on the map.
import { ALL_WRESTLER_LIST, WRESTLER_TEMPLATES } from '../../data/roster';
import type {
  AltercationKind,
  AreaMatchType,
  InventoryState,
  MatchDef,
  OverworldRoomId,
  RovingAltercation,
  TitleTier,
  WrestlerPromise,
  WrestlerPromiseType,
} from '../../types';
import { getOrCreateRelationship, recordConflict } from '../relationships';
import { applyDefeatLoyaltyLoss, evaluatePromisesAfterMatch, resolveBetrayalDefeat } from '../worldSimulation';
import { pickDojoScouts } from './defaults';
import type { GameStateManager } from '../gameState';

/** All this module may touch of the game state. */
export type PromisesState = Pick<
  GameStateManager,
  | 'adjustMorality'
  | 'buildPromiseOffer'
  | 'buildRovingAltercation'
  | 'data'
  | 'dismissWrestler'
  | 'getActiveRevengePactBlockingTarget'
  | 'getActiveRoster'
  | 'isWrestlerJailed'
  | 'pushNews'
  | 'recordGoalProgress'
  | 'saveNow'
>;

export function getActiveRevengePactBlockingTarget(
  gs: PromisesState,
  targetId: string
): {
  requesterId: string;
  requesterName: string;
  targetName: string;
  reason: string;
} | null {
  for (let i = 1; i < gs.data.rosterIds.length; i++) {
    const wid = gs.data.rosterIds[i];
    const w = gs.data.wrestlers[wid];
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

export function getProtectTeammatePromisesForTarget(
  gs: PromisesState,
  targetId: string
): Array<{
  requesterId: string;
  requesterName: string;
  targetName: string;
}> {
  const out: Array<{ requesterId: string; requesterName: string; targetName: string }> = [];
  const targetName = WRESTLER_TEMPLATES[targetId]?.name ?? targetId;
  for (let i = 1; i < gs.data.rosterIds.length; i++) {
    const wid = gs.data.rosterIds[i];
    if (wid === targetId) continue;
    const w = gs.data.wrestlers[wid];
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

export function canTriggerPendingDoubleCross(gs: PromisesState): boolean {
  const tcId = gs.data.pendingDoubleCrossId;
  if (!tcId) return false;
  if (!WRESTLER_TEMPLATES[tcId] || !gs.data.rosterIds.includes(tcId)) {
    gs.data.pendingDoubleCrossId = null;
    gs.data.pendingBetrayalReason = null;
    return false;
  }
  const captainId = gs.data.rosterIds[0];
  if (gs.data.inJail || (captainId && gs.isWrestlerJailed(captainId))) return false;
  if (gs.isWrestlerJailed(tcId)) return false;
  return true;
}

/** Walking away from the grudge match counts as a loss: he leaves and takes anyone who follows. */
export function declineDoubleCross(gs: PromisesState): string | null {
  const turncoatId = gs.data.pendingDoubleCrossId;
  if (!turncoatId) return null;
  gs.data.pendingDoubleCrossId = null;
  gs.data.pendingBetrayalReason = null;
  applyDefeatLoyaltyLoss(gs.data);
  const promiseRes = evaluatePromisesAfterMatch(gs.data, { rivals: [] } as unknown as MatchDef, false);
  for (const msg of promiseRes.voidedLogs) gs.pushNews(msg);
  for (const msg of promiseRes.brokenLogs) gs.pushNews(msg);
  if (promiseRes.triggeredBetrayerId) {
    gs.data.pendingDoubleCrossId = promiseRes.triggeredBetrayerId;
    gs.data.pendingBetrayalReason = promiseRes.betrayalReason;
  }
  const betrayal = resolveBetrayalDefeat(gs.data, turncoatId);
  const poached = betrayal.defectorNames.length > 0 ? ` & ${betrayal.defectorNames.join(', ')}` : '';
  const msg = `DOUBLE-CROSS WALKOUT!! ${betrayal.turncoatName}${poached} left and formed ${betrayal.newStableName}!`;
  gs.pushNews(msg);
  void gs.saveNow();
  return msg;
}

export function buildRovingAltercation(
  gs: PromisesState,
  wrestlerId: string,
  stableId: string | null
): RovingAltercation {
  const tpl = WRESTLER_TEMPLATES[wrestlerId] ?? ALL_WRESTLER_LIST[1];
  const maxRoster = gs.data.maxRosterSize || 4;
  const hasRoom = gs.data.rosterIds.length < maxRoster && !gs.data.rosterIds.includes(wrestlerId);
  // A man a stablemate swore to beat cannot be recruited, so he makes no offer
  const canOffer = hasRoom && !gs.getActiveRevengePactBlockingTarget(wrestlerId);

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
    } else if (roll < 0.8) {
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
    const itemKeys: Array<keyof InventoryState> = ['protein_shake', 'electrolyte', 'neck_brace', 'smelling_salts'];
    // Prefer an item the player owns or a random dojo item
    const owned = itemKeys.filter((k) => gs.data.inventory[k] > 0);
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
    const candidates = gs.data.rivalStables.filter((s) => s.id !== stableId);
    const targetStable = candidates[Math.floor(Math.random() * candidates.length)] ?? gs.data.rivalStables[0];
    const targetWrestlerId =
      targetStable?.memberIds.find((id) => !gs.isWrestlerJailed(id)) ??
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
      promiseOffer: gs.buildPromiseOffer(wrestlerId, stableId),
    };
  }

  return { wrestlerId, stableId, kind };
}

export function refreshDojoScouts(gs: PromisesState): void {
  const taken = new Set<string>(gs.data.rosterIds);
  gs.data.rivalStables.forEach((s) => s.memberIds.forEach((id) => taken.add(id)));
  gs.data.dojoScoutIds = pickDojoScouts(taken, 3);
}

export function resolveInfighting(
  gs: PromisesState,
  fighterAId: string,
  fighterBId: string,
  choice: 'break_up' | 'reconcile' | 'side_a' | 'side_b' | 'let_fight' | 'expel_a' | 'expel_b'
): string {
  const leadId = gs.data.rosterIds[0];
  const wA = gs.data.wrestlers[fighterAId];
  const wB = gs.data.wrestlers[fighterBId];
  const nameA = WRESTLER_TEMPLATES[fighterAId]?.name ?? 'Wrestler A';
  const nameB = WRESTLER_TEMPLATES[fighterBId]?.name ?? 'Wrestler B';
  let summary = '';

  if (choice === 'break_up' || choice === 'reconcile') {
    const isReconcile = choice === 'reconcile';
    if (wA) wA.loyalty = Math.min(100, wA.loyalty + (isReconcile ? 12 : 8));
    if (wB) wB.loyalty = Math.min(100, wB.loyalty + (isReconcile ? 12 : 8));
    const pairAB = getOrCreateRelationship(gs.data, fighterAId, fighterBId);
    pairAB.affinity = Math.min(100, pairAB.affinity + (isReconcile ? 18 : 10));
    pairAB.grudgeLevel = Math.max(0, pairAB.grudgeLevel - (isReconcile ? 20 : 12));
    pairAB.lastNote = isReconcile ? 'Reconciled after locker room dispute' : 'Fight physically broken up by captain';
    if (leadId !== fighterAId) {
      const pLA = getOrCreateRelationship(gs.data, leadId, fighterAId);
      pLA.affinity = Math.min(100, pLA.affinity + 8);
    }
    if (leadId !== fighterBId) {
      const pLB = getOrCreateRelationship(gs.data, leadId, fighterBId);
      pLB.affinity = Math.min(100, pLB.affinity + 8);
    }
    gs.adjustMorality(isReconcile ? 10 : 7, `Mediated dispute between ${nameA} and ${nameB}!`);
    gs.recordGoalProgress('break_up_fight', 1);
    summary = isReconcile
      ? `RECONCILED! Smoothed things over between ${nameA} & ${nameB} (+18 Pair Affinity, +12 Loyalty, +10 Face)!`
      : `BROKEN UP! Physically separated ${nameA} & ${nameB} (+10 Pair Affinity, +8 Loyalty, +7 Face)!`;
  } else if (choice === 'side_a') {
    if (wA) wA.loyalty = Math.min(100, wA.loyalty + 16);
    if (wB) wB.loyalty = Math.max(0, wB.loyalty - 18);
    const pLA = getOrCreateRelationship(gs.data, leadId, fighterAId);
    pLA.affinity = Math.min(100, pLA.affinity + 18);
    pLA.chemistry = Math.min(100, pLA.chemistry + 6);
    pLA.lastNote = `Captain backed ${nameA} in dispute`;
    recordConflict(gs.data, leadId, fighterBId, 24, `Captain sided with ${nameA} against ${nameB}`);
    recordConflict(gs.data, fighterAId, fighterBId, 16, `Dispute escalated when captain backed ${nameA}`);
    gs.adjustMorality(-5, `Took ${nameA}'s side against ${nameB}.`);
    summary = `BACKED ${nameA.toUpperCase()}! (+18 Affinity / +16 Loyalty for ${nameA}; -24 Affinity / -18 Loyalty for ${nameB}).`;
  } else if (choice === 'side_b') {
    if (wB) wB.loyalty = Math.min(100, wB.loyalty + 16);
    if (wA) wA.loyalty = Math.max(0, wA.loyalty - 18);
    const pLB = getOrCreateRelationship(gs.data, leadId, fighterBId);
    pLB.affinity = Math.min(100, pLB.affinity + 18);
    pLB.chemistry = Math.min(100, pLB.chemistry + 6);
    pLB.lastNote = `Captain backed ${nameB} in dispute`;
    recordConflict(gs.data, leadId, fighterAId, 24, `Captain sided with ${nameB} against ${nameA}`);
    recordConflict(gs.data, fighterAId, fighterBId, 16, `Dispute escalated when captain backed ${nameB}`);
    gs.adjustMorality(-5, `Took ${nameB}'s side against ${nameA}.`);
    summary = `BACKED ${nameB.toUpperCase()}! (+18 Affinity / +16 Loyalty for ${nameB}; -24 Affinity / -18 Loyalty for ${nameA}).`;
  } else if (choice === 'expel_a' || choice === 'expel_b') {
    const expelledId = choice === 'expel_a' ? fighterAId : fighterBId;
    const keptId = choice === 'expel_a' ? fighterBId : fighterAId;
    const expelledName = choice === 'expel_a' ? nameA : nameB;
    const keptName = choice === 'expel_a' ? nameB : nameA;
    gs.dismissWrestler(expelledId, `Expelled after infighting with ${keptName}`);
    recordConflict(gs.data, fighterAId, fighterBId, 30, `${expelledName} expelled over dispute`);
    const pKept = getOrCreateRelationship(gs.data, leadId, keptId);
    pKept.affinity = Math.min(100, pKept.affinity + 10);
    gs.adjustMorality(-6, `Expelled ${expelledName} after locker room brawl!`);
    summary = `EXPELLED ${expelledName.toUpperCase()}! They left with all stats/belts intact and a lasting grudge!`;
  } else {
    if (wA) wA.loyalty = Math.max(0, wA.loyalty - 10);
    if (wB) wB.loyalty = Math.max(0, wB.loyalty - 10);
    recordConflict(gs.data, fighterAId, fighterBId, 22, 'Ignored brawl escalated into lasting grudge');
    gs.adjustMorality(-8, `Ignored brawl between ${nameA} and ${nameB}!`);
    summary = `IGNORED! ${nameA} & ${nameB} brawled it out (-22 Pair Affinity, -10 Loyalty each, +8 Heel).`;
  }
  void gs.saveNow();
  return summary;
}

export function addPromiseToWrestler(
  gs: PromisesState,
  wrestlerId: string,
  promise: Omit<WrestlerPromise, 'id' | 'requesterId'>
): WrestlerPromise | null {
  const w = gs.data.wrestlers[wrestlerId];
  if (!w) return null;
  const created: WrestlerPromise = {
    ...promise,
    id: `promise_${promise.type}_${wrestlerId}_${Date.now()}`,
    requesterId: wrestlerId,
  };
  w.promises.push(created);
  void gs.saveNow();
  return created;
}

export function buildRoomEncounter(
  gs: PromisesState,
  wrestlerId: string,
  stableId: string | null,
  roomId: OverworldRoomId,
  opts: { isFan?: boolean; isJailed?: boolean } = {}
): RovingAltercation {
  if (roomId === 'dojo' || roomId === 'arena') {
    const base = gs.buildRovingAltercation(wrestlerId, stableId);
    return { ...base, roomId };
  }

  const tpl = WRESTLER_TEMPLATES[wrestlerId] ?? ALL_WRESTLER_LIST[5];
  if (roomId === 'jail' && opts.isJailed) {
    const isLockedStablemate = gs.data.rosterIds.includes(wrestlerId) && gs.isWrestlerJailed(wrestlerId);
    const bailCost = isLockedStablemate
      ? 50 + gs.data.wantedLevel * 15
      : Math.max(55, Math.round(tpl.recruitCost * 0.78) + gs.data.wantedLevel * 10);
    return {
      wrestlerId,
      stableId: null,
      kind: 'jail_inmate',
      roomId: 'jail',
      areaMatchType: 'cellblock_brawl',
      bailCost,
      isLockedStablemate,
    };
  }

  if (roomId === 'streets' && opts.isFan) {
    return {
      wrestlerId,
      stableId: null,
      kind: 'fan_challenge',
      roomId: 'streets',
      areaMatchType: 'street_fight',
    };
  }

  const areaMap: Record<'streets' | 'jail' | 'bank' | 'grocery', AreaMatchType> = {
    streets: 'street_fight',
    jail: 'cellblock_brawl',
    bank: 'vault_heist',
    grocery: 'supermarket_brawl',
  };
  return {
    wrestlerId,
    stableId,
    kind: 'area_challenge',
    roomId,
    areaMatchType: areaMap[roomId],
  };
}

export function buildPromiseOffer(
  gs: PromisesState,
  wrestlerId: string,
  stableId: string | null,
  preferredType?: WrestlerPromiseType
): Omit<WrestlerPromise, 'id' | 'requesterId'> {
  const nonLeadTeammates = gs.data.rosterIds.slice(1).filter((id) => id !== wrestlerId && !gs.isWrestlerJailed(id));
  const jailedTargets = [...gs.data.jailedRosterIds, ...gs.data.jailedWrestlerIds].filter(
    (id) => id !== wrestlerId && Boolean(WRESTLER_TEMPLATES[id])
  );
  const unheldTiers = (['singles', 'tag', 'trios'] as TitleTier[]).filter((t) => !gs.data.titles[t]);

  const candidateTypes: WrestlerPromiseType[] = [];
  if (jailedTargets.length > 0) candidateTypes.push('jail_escape');
  if (nonLeadTeammates.length > 0) candidateTypes.push('protect_teammate');
  if (unheldTiers.length > 0) candidateTypes.push('recover_title');
  candidateTypes.push('win_match_type');

  const chosenType: WrestlerPromiseType =
    preferredType ?? candidateTypes[Math.floor(Math.random() * candidateTypes.length)];

  if (chosenType === 'jail_escape') {
    const targetId = jailedTargets[0] ?? gs.data.jailedWrestlerIds[0] ?? ALL_WRESTLER_LIST[6].id;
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
    const targetId = nonLeadTeammates[0] ?? gs.data.rosterIds[0];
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
    const candidates = gs.data.rivalStables.filter((s) => s.id !== stableId);
    const targetStable = candidates[Math.floor(Math.random() * candidates.length)] ?? gs.data.rivalStables[0];
    const targetWrestlerId =
      targetStable?.memberIds.find((id) => !gs.isWrestlerJailed(id)) ??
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
  if (gs.getActiveRoster().length >= 2) matchTypes.push('tag');
  if (gs.getActiveRoster().length >= 3) matchTypes.push('trios');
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
