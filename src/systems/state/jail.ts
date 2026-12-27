// Crime and its price: sentences, the cell, bail, warrants and robbery.
import { GUARD } from '../guard';
import { ALL_WRESTLER_LIST, STAFF, WRESTLER_TEMPLATES } from '../../data/roster';
import type { MatchDef, OverworldRoomId, WrestlerTemplate } from '../../types';
import { getOrCreateRelationship, recordConflict, recordOverworldAssist } from '../relationships';
import { getFaceSentenceReductionPct, getFibonacciMinutes, imprisonWrestler, releaseWrestlerFromJail, tickAllJailSentences } from '../worldSimulation';
import { pickDojoScouts } from './defaults';
import type { GameStateManager } from '../gameState';

/** All this module may touch of the game state. */
export type JailState = Pick<GameStateManager,
  | 'adjustMorality'
  | 'buildRoomEncounter'
  | 'checkPopularityTitleShots'
  | 'createAreaMatch'
  | 'data'
  | 'getActiveRevengePactBlockingTarget'
  | 'getAverageLevel'
  | 'imprisonPlayer'
  | 'isWrestlerJailed'
  | 'lastBookingError'
  | 'pushNews'
  | 'recordGoalProgress'
  | 'recruitWrestlerWithCondition'
  | 'saveNow'
  | 'visitableInmateIds'
>;

export function getFibonacciSentenceMinutes(gs: JailState, offenseNumber: number): number {
  return getFibonacciMinutes(offenseNumber);
}

export function getMoralitySentenceReductionPct(gs: JailState, wrestlerId?: string): number {
  const id = wrestlerId ?? gs.data.rosterIds[0];
  const w = gs.data.wrestlers[id];
  return getFaceSentenceReductionPct(w ? w.faceMeter : gs.data.faceMeter ?? 0);
}

export function imprisonWrestlerById(gs: JailState, wrestlerId: string, reason: string): import('../../types').JailSentenceState | null {
  const sentence = imprisonWrestler(gs.data, wrestlerId, reason);
  void gs.saveNow();
  return sentence;
}

export function releaseWrestlerById(gs: JailState, wrestlerId: string, dest: OverworldRoomId = 'streets'): void {
  releaseWrestlerFromJail(gs.data, wrestlerId, dest);
  void gs.saveNow();
}

export function imprisonPlayer(gs: JailState, reason: string): import('../../types').JailSentenceState {
  const leadId = gs.data.rosterIds[0] ?? 'rocco';
  const sentence = imprisonWrestler(gs.data, leadId, reason)!;
  gs.data.guard = { signed: false, insulted: false };
  void gs.saveNow();
  return sentence;
}

/** An autograph for the man on the desk. False if he already has one. */
export function signForGuard(gs: JailState): boolean {
  if (gs.data.guard.signed) return false;
  gs.data.guard.signed = true;
  gs.data.popularity += GUARD.autographPopularity;
  gs.checkPopularityTitleShots();
  stretchSentence(gs, 1 - GUARD.autographTime);
  gs.adjustMorality(GUARD.autographFace, 'Signed an autograph for a jail guard');
  void gs.saveNow();
  return true;
}

export function mouthOffToGuard(gs: JailState): boolean {
  if (gs.data.guard.insulted) return false;
  gs.data.guard.insulted = true;
  stretchSentence(gs, 1 + GUARD.insultTime);
  gs.adjustMorality(-GUARD.insultHeel, 'Mouthed off at a jail guard');
  void gs.saveNow();
  return true;
}

export function stretchSentence(gs: JailState, by: number): void {
  const s = gs.data.jailSentence;
  if (!gs.data.inJail || !s) return;
  s.remainingSeconds = Math.max(5, Math.round(s.remainingSeconds * by));
  const record = gs.data.wrestlers[gs.data.rosterIds[0]]?.criminalRecord?.sentence;
  if (record) record.remainingSeconds = s.remainingSeconds;
}

export function tickJailSentence(gs: JailState, dtSeconds: number): boolean {
  // Also tick all incarcerated NPC / rival wrestlers so they serve time and re-enter the world!
  const releasedNpcs = tickAllJailSentences(gs.data, dtSeconds);
  for (const name of releasedNpcs) {
    gs.pushNews(`RELEASED! ${name} finished their jail sentence and returned to the streets!`);
  }

  if (!gs.data.inJail) return false;
  if (!gs.data.jailSentence) {
    gs.imprisonPlayer('County Jail Lockdown');
    return false;
  }
  gs.data.jailSentence.remainingSeconds = Math.max(
    0,
    gs.data.jailSentence.remainingSeconds - dtSeconds
  );
  const leadW = gs.data.wrestlers[gs.data.rosterIds[0]];
  if (leadW?.criminalRecord?.sentence) {
    leadW.criminalRecord.sentence.remainingSeconds = gs.data.jailSentence.remainingSeconds;
  }
  if (gs.data.jailSentence.remainingSeconds <= 0) {
    releaseWrestlerFromJail(gs.data, gs.data.rosterIds[0], 'dojo');
    gs.pushNews('TIME SERVED! Your sentence is complete — released from County Jail!');
    void gs.saveNow();
    return true;
  }
  return false;
}

export function interactWithCellmate(gs: JailState, action: 'befriend' | 'antagonize'): {
  affinity: number;
  status: 'neutral' | 'friend' | 'enemy';
  message: string;
} {
  const s = gs.data.jailSentence;
  if (!s) return { affinity: 0, status: 'neutral', message: 'No cellmate.' };
  const leadId = gs.data.rosterIds[0];
  const name = WRESTLER_TEMPLATES[s.cellmateId]?.name ?? 'Cellmate';
  const rel = getOrCreateRelationship(gs.data, leadId, s.cellmateId);

  if (action === 'befriend') {
    s.cellmateAffinity = Math.min(100, s.cellmateAffinity + 28);
    rel.affinity = Math.min(100, rel.affinity + 24);
    rel.chemistry = Math.min(100, rel.chemistry + 6);
    rel.lastNote = 'Bonded as cellmates in County Jail';
    gs.adjustMorality(3);
  } else {
    s.cellmateAffinity = Math.max(-100, s.cellmateAffinity - 32);
    recordConflict(gs.data, leadId, s.cellmateId, 28, 'Antagonized cellmate in County Jail');
    gs.adjustMorality(-4);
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

  gs.pushNews(`CELL #2: ${message}`);
  void gs.saveNow();
  return { affinity: s.cellmateAffinity, status: s.cellmateStatus, message };
}

export function bribeCopsForRelease(gs: JailState): { ok: boolean; cost: number; reason?: string } {
  const cost = 65 + gs.data.wantedLevel * 20;
  if (gs.data.cash < cost) return { ok: false, cost, reason: `Needs $${cost}` };
  gs.data.cash -= cost;
  releaseWrestlerFromJail(gs.data, gs.data.rosterIds[0], 'dojo');
  gs.adjustMorality(-10);
  gs.pushNews(`BRIBED COP WRESTLERS ($${cost})! Walked out early (+10 Heel)!`);
  void gs.saveNow();
  return { ok: true, cost };
}

export function createCopWrestlerMatch(gs: JailState): MatchDef {
  const avgLevel = gs.getAverageLevel();
  const buildCop = (tpl: WrestlerTemplate, uid: string): import('../../types').RivalUnitDef => ({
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

  const isTwoCops = avgLevel >= 2 || gs.data.rosterIds.length >= 2;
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

export function createPrisonHitMatch(gs: JailState, targetWrestlerId?: string): MatchDef {
  const targetId =
    targetWrestlerId ??
    gs.data.jailSentence?.cellmateId ??
    gs.data.jailedWrestlerIds[0] ??
    ALL_WRESTLER_LIST[12].id;
  gs.adjustMorality(-12, 'Accepted Cop Wrestlers dirty prison hit stipulation!');
  const match = gs.createAreaMatch('cellblock_brawl', targetId);
  match.name = 'PRISON YARD HIT (COP STIPULATION)';
  match.formatLabel = '1v1 PRISON HIT (EARLY RELEASE)';
  match.isJailBreak = true;
  match.isHardcore = true;
  return match;
}

export function attemptRobNpc(gs: JailState, roomId: OverworldRoomId): {
  success: boolean;
  arrested: boolean;
  cashStolen: number;
  popLost: number;
  newRuleBreakerLevel: number;
  leveledUp: boolean;
  sentence?: import('../../types').JailSentenceState;
} {
  const baseRisk =
    roomId === 'bank' ? 0.48 : roomId === 'grocery' ? 0.32 : roomId === 'streets' ? 0.30 : 0.34;
  const effectiveRisk = Math.min(
    0.88,
    Math.max(0.14, baseRisk + gs.data.wantedLevel * 0.05 - gs.data.ruleBreakerLevel * 0.04)
  );

  const popLost = 8;
  gs.data.popularity = Math.max(0, gs.data.popularity - popLost);
  gs.adjustMorality(-15);
  gs.data.cheatCount += 1;
  gs.data.ruleBreakerXp += 2;
  const prevLv = gs.data.ruleBreakerLevel;
  const nextLv = Math.min(5, Math.floor(gs.data.ruleBreakerXp / 2));
  gs.data.ruleBreakerLevel = nextLv;
  const leadW = gs.data.wrestlers[gs.data.rosterIds[0]];
  if (leadW) {
    leadW.ruleBreakerXp = gs.data.ruleBreakerXp;
    leadW.ruleBreakerLevel = nextLv;
  }
  const leveledUp = nextLv > prevLv;

  const arrested = Math.random() < effectiveRisk;
  if (arrested) {
    const fine = Math.min(gs.data.cash, 20 + gs.data.wantedLevel * 10);
    gs.data.cash = Math.max(0, gs.data.cash - fine);
    gs.data.wantedLevel = Math.min(5, gs.data.wantedLevel + 1);
    const sentence = gs.imprisonPlayer(`Caught robbing in ${roomId.toUpperCase()}`);
    const freeAllies = gs.data.rosterIds
      .slice(1)
      .filter((id) => !gs.isWrestlerJailed(id) && id !== gs.data.pendingDoubleCrossId);
    let pinchedName = '';
    if (freeAllies.length > 0 && Math.random() < 0.55) {
      const pinchedId = freeAllies[Math.floor(Math.random() * freeAllies.length)];
      imprisonWrestler(gs.data, pinchedId, `Accomplice in ${roomId.toUpperCase()} robbery`);
      pinchedName = ` ${WRESTLER_TEMPLATES[pinchedId]?.name ?? 'A stablemate'} was locked in a cell too!`;
    }
    gs.pushNews(
      `ARRESTED! Put in County Jail (Offense #${sentence.offenseNumber}: ${sentence.baseMinutes}m${
        sentence.reductionPct > 0 ? ` -${sentence.reductionPct}% Face Buff` : ''
      })!${pinchedName}`
    );
    void gs.saveNow();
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
  gs.data.cash += cashStolen;
  gs.recordGoalProgress('rob_rival', 1);
  gs.pushNews(
    `HEIST! Robbed $${cashStolen} in ${roomId.toUpperCase()}! (-${popLost} POP, +15 Heel, Rule Breaker LV ${nextLv})`
  );
  void gs.saveNow();
  return {
    success: true,
    arrested: false,
    cashStolen,
    popLost,
    newRuleBreakerLevel: nextLv,
    leveledUp,
  };
}

export function payOwnBail(gs: JailState): { ok: boolean; paid: number; reason?: string } {
  if (!gs.data.inJail) return { ok: true, paid: 0 };
  const bailDue = 40 + gs.data.wantedLevel * 15;
  if (gs.data.cash < bailDue) {
    return { ok: false, paid: 0, reason: `Needs $${bailDue}` };
  }
  gs.data.cash = Math.max(0, gs.data.cash - bailDue);
  releaseWrestlerFromJail(gs.data, gs.data.rosterIds[0], 'dojo', 'bail');
  gs.pushNews(`POSTED BAIL ($${bailDue})! Back on the streets!`);
  void gs.saveNow();
  return { ok: true, paid: bailDue };
}

export function bailOutStablemate(gs: JailState, wrestlerId: string): { ok: boolean; reason?: string } {
  if (!gs.isWrestlerJailed(wrestlerId) || !gs.data.rosterIds.includes(wrestlerId)) {
    return { ok: false, reason: 'Not in jail' };
  }
  const cost = 50 + gs.data.wantedLevel * 15;
  if (gs.data.cash < cost) return { ok: false, reason: `Needs $${cost}` };
  gs.data.cash -= cost;
  const tpl = WRESTLER_TEMPLATES[wrestlerId];
  gs.pushNews(`BAILED OUT STABLEMATE! Paid $${cost} to free ${tpl?.name ?? 'stablemate'} cleanly.`);
  releaseWrestlerFromJail(gs.data, wrestlerId, gs.data.currentRoom, 'bail');
  const w = gs.data.wrestlers[wrestlerId];
  if (w) w.loyalty = Math.min(100, w.loyalty + 10);
  recordOverworldAssist(gs.data, gs.data.rosterIds[0], wrestlerId, 'Paid bail to free stablemate');
  void gs.saveNow();
  return { ok: true };
}

export function clearWantedWarrant(gs: JailState): { ok: boolean; reason?: string; cost?: number } {
  if (gs.data.wantedLevel <= 0) return { ok: false, reason: 'No active warrant' };
  const cost = gs.data.wantedLevel * 45;
  if (gs.data.cash < cost) return { ok: false, reason: `Needs $${cost}` };
  gs.data.cash -= cost;
  gs.data.wantedLevel = 0;
  gs.pushNews(`WARRANT CLEARED ($${cost})! Police Heat reset to 0.`);
  void gs.saveNow();
  return { ok: true, cost };
}

// The desk reaches everyone, even when the three painted cells are full.
export function visitableInmateIds(gs: JailState): string[] {
  return gs.data.jailedWrestlerIds.filter((id) => !gs.data.rosterIds.includes(id));
}

export function payBailOnly(gs: JailState, id: string): { ok: boolean; reason?: string } {
  if (!gs.visitableInmateIds().includes(id)) return { ok: false, reason: 'Not a jailed rival' };
  const cost = gs.buildRoomEncounter(id, null, 'jail', { isJailed: true }).bailCost!;
  if (gs.data.cash < cost) return { ok: false, reason: `Needs $${cost}` };
  gs.data.cash -= cost;
  releaseWrestlerFromJail(gs.data, id, 'arena', 'bail');
  gs.pushNews(`Paid $${cost} to free ${WRESTLER_TEMPLATES[id].name}. No change of stable.`);
  void gs.saveNow();
  return { ok: true };
}

export function bailOutWrestler(gs: JailState, wrestlerId: string, bailCost: number): { ok: boolean; reason?: string } {
  const maxRoster = gs.data.maxRosterSize || 4;
  if (gs.data.rosterIds.length >= maxRoster) {
    return { ok: false, reason: `Stable full (${maxRoster}/${maxRoster})` };
  }
  if (gs.data.rosterIds.includes(wrestlerId)) return { ok: false, reason: 'Already in stable' };
  const revengeBlock = gs.getActiveRevengePactBlockingTarget(wrestlerId);
  if (revengeBlock) {
    gs.lastBookingError = revengeBlock.reason;
    gs.pushNews(revengeBlock.reason);
    return { ok: false, reason: revengeBlock.reason };
  }
  if (gs.data.cash < bailCost) return { ok: false, reason: `Needs $${bailCost}` };

  const ok = gs.recruitWrestlerWithCondition(wrestlerId, {
    costCash: bailCost,
    initialLoyalty: 80,
  });
  if (!ok) return { ok: false, reason: gs.lastBookingError ?? 'Could not recruit' };
  releaseWrestlerFromJail(gs.data, wrestlerId, 'dojo', 'bail');

  recordOverworldAssist(gs.data, gs.data.rosterIds[0], wrestlerId, 'Paid bail & recruited from County Jail');
  const tpl = WRESTLER_TEMPLATES[wrestlerId];
  const taken = new Set<string>([
    ...gs.data.rosterIds,
    ...gs.data.dojoScoutIds,
    ...gs.data.jailedWrestlerIds,
  ]);
  gs.data.rivalStables.forEach((s) => s.memberIds.forEach((id) => taken.add(id)));
  const nextInmate = pickDojoScouts(taken, 1)[0];
  if (nextInmate) {
    imprisonWrestler(gs.data, nextInmate, 'Disorderly conduct');
  }

  gs.pushNews(`BAILED OUT! ${tpl?.name ?? 'Inmate'} joined ${gs.data.stableName} with 80 Loyalty!`);
  void gs.saveNow();
  return { ok: true };
}
