import {
  ALL_WRESTLER_LIST,
  generateRandomStableName,
  MANAGERS,
  WEAPON_CATALOG,
  WRESTLER_TEMPLATES,
} from '../data/roster';
import { getStyleEffectiveness } from '../data/styles';
import type {
  InjuryKind,
  JailSentenceState,
  MatchDef,
  OverworldRoomId,
  RivalStable,
  SaveData,
  TitleTier,
  WrestlerPromise,
  WrestlerState,
} from '../types';
import { awardChampionship, getWrestlerBelts, syncLegacyTitleFlags } from './championships';
import {
  getOrCreateRelationship,
  getRelationshipReadonly,
  getTeamChemistryTier,
  recordBetrayal,
  recordConflict,
  recordPromiseBroken,
  recordPromiseKept,
  recordSharedVictory,
} from './relationships';

const ROOMS: OverworldRoomId[] = ['dojo', 'arena', 'streets', 'grocery', 'bank', 'jail'];
const STABLE_COLORS = ['#ff6b6b', '#ffa94d', '#69db7c', '#74c0fc', '#da77f2', '#ffd43b', '#38d9ff', '#ff8787'];
const INJURIES: InjuryKind[] = ['sprained_wrist', 'tweaked_back', 'sore_shoulder', 'bruised_ribs'];

export function xpForLevel(level: number): number {
  return 65 + (level - 1) * 55;
}

export function getFibonacciMinutes(offenseNumber: number): number {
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

export function getFaceSentenceReductionPct(faceMeter: number): number {
  if (faceMeter >= 80) return 50;
  if (faceMeter >= 50) return 35;
  if (faceMeter >= 25) return 20;
  if (faceMeter >= 10) return 10;
  return 0;
}

export function buildAuthoritativeWrestlerState(
  id: string,
  opts: {
    stableId?: string | null;
    isCaptain?: boolean;
    location?: OverworldRoomId;
    inJail?: boolean;
  } = {}
): WrestlerState {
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
    wins: 0,
    losses: 0,
    stableId: opts.stableId ?? null,
    popularity: 10,
    faceMeter: 0, // Everyone starts neutral 0/0 unless history establishes otherwise
    heelMeter: 0,
    ruleBreakerXp: 0,
    ruleBreakerLevel: 0,
    injuries: [],
    neckInjury: false,
    loyalty: opts.isCaptain ? 100 : 55,
    equippedWeaponId: null,
    championshipHistory: [],
    criminalRecord: {
      offenses: 0,
      inJail: Boolean(opts.inJail),
      sentence: null,
      totalArrests: opts.inJail ? 1 : 0,
    },
    currentLocation: opts.inJail ? 'jail' : opts.location ?? 'dojo',
    rivalIds: [],
    promises: [],
    revengePact: null,
  };
}

/**
 * Ensures all 64 wrestlers exist in `data.wrestlers` as single authoritative records,
 * migrating any older save data seamlessly without losing progression.
 */
export function ensureAll64WrestlersInitialized(data: SaveData): void {
  if (!data.wrestlers) data.wrestlers = {};
  const playerSet = new Set(data.rosterIds);
  const jailedRosterSet = new Set(data.jailedRosterIds ?? []);
  const jailedFreeSet = new Set(data.jailedWrestlerIds ?? []);

  const stableByMember = new Map<string, string>();
  for (const rs of data.rivalStables) {
    for (const mid of rs.memberIds) {
      stableByMember.set(mid, rs.id);
    }
  }

  for (let i = 0; i < ALL_WRESTLER_LIST.length; i++) {
    const tpl = ALL_WRESTLER_LIST[i];
    const id = tpl.id;
    const isPlayer = playerSet.has(id);
    const isCaptain = data.rosterIds[0] === id;
    const stableId = isPlayer ? 'player' : stableByMember.get(id) ?? null;
    const isJailed =
      (isCaptain && data.inJail) || jailedRosterSet.has(id) || jailedFreeSet.has(id);
    const defaultLoc: OverworldRoomId = isJailed
      ? 'jail'
      : isPlayer
      ? data.currentRoom ?? 'dojo'
      : ROOMS[i % (ROOMS.length - 1)];

    const existing = data.wrestlers[id] as Partial<WrestlerState> | undefined;
    const base = buildAuthoritativeWrestlerState(id, {
      stableId,
      isCaptain,
      location: defaultLoc,
      inJail: isJailed,
    });

    if (!existing) {
      data.wrestlers[id] = base;
    } else {
      const migratedPromises: WrestlerPromise[] = Array.isArray(existing.promises)
        ? existing.promises
        : [];
      // Migrate legacy revengePact into promises array if not already present
      if (existing.revengePact && !migratedPromises.some((p) => p.type === 'revenge')) {
        migratedPromises.push({
          id: `promise_rev_${id}`,
          type: 'revenge',
          requesterId: id,
          targetWrestlerId: existing.revengePact.targetWrestlerId,
          targetWrestlerName: existing.revengePact.targetWrestlerName,
          targetStableId: existing.revengePact.targetStableId,
          targetStableName: existing.revengePact.targetStableName,
          reason: `Personal vendetta against ${existing.revengePact.targetWrestlerName}`,
          criteriaText: `Defeat ${existing.revengePact.targetWrestlerName} directly in a match (they must participate!).`,
          matchesLeft: existing.revengePact.matchesLeft,
          failureConsequence: 'Severe trust loss (-35 Affinity) and potential Double-Cross betrayal.',
        });
      }

      const prevCrim = existing.criminalRecord;
      const legacyOffenses = data.jailOffenses?.[id] ?? 0;

      data.wrestlers[id] = {
        ...base,
        ...existing,
        id,
        stableId,
        wins: Number.isFinite(existing.wins) ? Math.max(0, existing.wins!) : isCaptain ? data.wins : 0,
        losses: Number.isFinite(existing.losses) ? Math.max(0, existing.losses!) : isCaptain ? data.losses : 0,
        popularity: Number.isFinite(existing.popularity)
          ? Math.max(0, existing.popularity!)
          : isCaptain
          ? data.popularity
          : base.popularity,
        faceMeter: Number.isFinite(existing.faceMeter)
          ? Math.max(0, Math.min(100, existing.faceMeter!))
          : isCaptain
          ? data.faceMeter ?? 0
          : 0,
        heelMeter: Number.isFinite(existing.heelMeter)
          ? Math.max(0, Math.min(100, existing.heelMeter!))
          : isCaptain
          ? data.heelMeter ?? 0
          : 0,
        ruleBreakerXp: Number.isFinite(existing.ruleBreakerXp)
          ? Math.max(0, existing.ruleBreakerXp!)
          : isCaptain
          ? data.ruleBreakerXp ?? 0
          : 0,
        ruleBreakerLevel: Number.isFinite(existing.ruleBreakerLevel)
          ? Math.max(0, existing.ruleBreakerLevel!)
          : isCaptain
          ? data.ruleBreakerLevel ?? 0
          : 0,
        injuries: Array.isArray(existing.injuries) ? [...existing.injuries] : [],
        equippedWeaponId: typeof existing.equippedWeaponId === 'string' ? existing.equippedWeaponId : null,
        championshipHistory: Array.isArray(existing.championshipHistory)
          ? [...existing.championshipHistory]
          : [],
        criminalRecord: {
          offenses: Math.max(prevCrim?.offenses ?? 0, legacyOffenses),
          inJail: Boolean(prevCrim?.inJail ?? isJailed),
          sentence: prevCrim?.sentence ?? (isCaptain && data.inJail ? data.jailSentence : null),
          totalArrests: Math.max(prevCrim?.totalArrests ?? 0, isJailed ? 1 : 0),
          lastCrime: prevCrim?.lastCrime,
        },
        currentLocation:
          existing.currentLocation && ROOMS.includes(existing.currentLocation)
            ? existing.currentLocation
            : defaultLoc,
        rivalIds: Array.isArray(existing.rivalIds) ? [...existing.rivalIds] : [],
        promises: migratedPromises,
        revengePact: existing.revengePact ?? null,
      };
    }
  }
}

export function getWrestlerMoralityProfile(w: WrestlerState): {
  face: number;
  heel: number;
  label: string;
  color: string;
} {
  const face = w.faceMeter ?? 0;
  const heel = w.heelMeter ?? 0;
  if (face >= 35 && heel >= 35) {
    return {
      face,
      heel,
      label: face >= heel ? 'BELOVED RULE-BREAKER' : 'HONORABLE VILLAIN',
      color: '#da77f2',
    };
  }
  if (face >= 20 && heel >= 20) {
    return { face, heel, label: 'UNPREDICTABLE WILDCARD', color: '#ffd447' };
  }
  if (face >= 35) return { face, heel, label: 'PURE BABYFACE', color: '#2ed573' };
  if (face >= 12) return { face, heel, label: 'CROWD FAVORITE', color: '#38d9ff' };
  if (heel >= 35) return { face, heel, label: 'RUTHLESS HEEL', color: '#ff4757' };
  if (heel >= 12) return { face, heel, label: 'RULE BREAKER', color: '#ff8a47' };
  return { face, heel, label: 'NEUTRAL', color: '#cbd5e1' };
}

export function adjustWrestlerMorality(
  data: SaveData,
  wrestlerId: string,
  faceDelta: number,
  heelDelta: number
): void {
  const w = data.wrestlers[wrestlerId];
  if (!w) return;
  if (faceDelta !== 0) {
    w.faceMeter = Math.max(0, Math.min(100, Math.round(w.faceMeter + faceDelta)));
  }
  if (heelDelta !== 0) {
    w.heelMeter = Math.max(0, Math.min(100, Math.round(w.heelMeter + heelDelta)));
  }
  // Keep global player mirror synced with lead wrestler
  if (data.rosterIds[0] === wrestlerId) {
    data.faceMeter = w.faceMeter;
    data.heelMeter = w.heelMeter;
    data.morality = w.faceMeter - w.heelMeter;
  }
}

/**
 * Evaluates an NPC wrestler's decision using their independent morality, loyalty, and criminal profile.
 */
export function evaluateNpcDecision(
  w: WrestlerState,
  action: 'join_unprovoked_attack' | 'attack_injured' | 'steal_title_shot' | 'betray_teammate'
): { willing: boolean; reason: string } {
  if (action === 'join_unprovoked_attack') {
    if (w.faceMeter >= 30 && w.heelMeter < 25) {
      return {
        willing: false,
        reason: `Refused unprovoked attack (Honorable Face ${w.faceMeter})`,
      };
    }
    return { willing: true, reason: 'Backed up their stable' };
  }
  if (action === 'attack_injured') {
    const willing = w.heelMeter >= 25 || w.ruleBreakerLevel >= 2;
    return {
      willing,
      reason: willing
        ? `Exploited injured opponent (Heel ${w.heelMeter})`
        : 'Showed sportsmanship toward injured foe',
    };
  }
  if (action === 'steal_title_shot') {
    const willing = w.heelMeter >= 30 && w.loyalty < 65;
    return {
      willing,
      reason: willing ? 'Opportunistic heel ambition' : 'Respected title order',
    };
  }
  // betray_teammate
  const willing = w.loyalty < 42 || (w.heelMeter >= 40 && w.loyalty < 55);
  return {
    willing,
    reason: willing ? 'Low loyalty and ruthless ambition' : 'Remained loyal',
  };
}

export function grantWrestlerXp(w: WrestlerState, xpGain: number): boolean {
  const tpl = WRESTLER_TEMPLATES[w.id];
  if (!tpl) return false;
  w.xp += Math.max(0, Math.round(xpGain));
  let leveled = false;
  while (w.xp >= xpForLevel(w.level)) {
    w.xp -= xpForLevel(w.level);
    w.level += 1;
    w.maxHp += tpl.growth.maxHp;
    w.hp = w.maxHp;
    w.maxSta += tpl.growth.maxSta;
    w.sta = w.maxSta;
    w.strike += tpl.growth.strike;
    w.grapple += tpl.growth.grapple;
    w.def += tpl.growth.def;
    w.spd += tpl.growth.spd;
    leveled = true;
  }
  return leveled;
}

export function imprisonWrestler(
  data: SaveData,
  wrestlerId: string,
  reason: string
): JailSentenceState | null {
  const w = data.wrestlers[wrestlerId];
  if (!w) return null;
  if (!data.jailOffenses) data.jailOffenses = {};
  const offenseNumber = Math.max(w.criminalRecord.offenses, data.jailOffenses[wrestlerId] ?? 0) + 1;
  data.jailOffenses[wrestlerId] = offenseNumber;

  const baseMinutes = getFibonacciMinutes(offenseNumber);
  const reductionPct = getFaceSentenceReductionPct(w.faceMeter);
  const totalSeconds = Math.max(30, Math.round(baseMinutes * 60 * (1 - reductionPct / 100)));

  // Pick a persistent cellmate currently in jail or another non-player wrestler
  const otherJailed = Object.values(data.wrestlers).find(
    (other) => other.id !== wrestlerId && other.criminalRecord.inJail
  );
  const cellmateId =
    otherJailed?.id ??
    data.jailedWrestlerIds.find((id) => id !== wrestlerId) ??
    ALL_WRESTLER_LIST.find((t) => t.id !== wrestlerId && !data.rosterIds.includes(t.id))?.id ??
    'w_12';

  const sentence: JailSentenceState = {
    wrestlerId,
    offenseNumber,
    baseMinutes,
    reductionPct,
    remainingSeconds: totalSeconds,
    totalSeconds,
    reason,
    cellmateId,
    cellmateAffinity: getRelationshipReadonly(data, wrestlerId, cellmateId)?.affinity ?? 0,
    cellmateStatus: 'neutral',
    copStipulation: null,
  };

  w.criminalRecord = {
    offenses: offenseNumber,
    inJail: true,
    sentence,
    totalArrests: w.criminalRecord.totalArrests + 1,
    lastCrime: reason,
  };
  w.currentLocation = 'jail';

  if (data.rosterIds[0] === wrestlerId) {
    data.inJail = true;
    data.jailSentence = sentence;
    data.currentRoom = 'jail';
  } else if (data.rosterIds.includes(wrestlerId)) {
    if (!data.jailedRosterIds.includes(wrestlerId)) {
      data.jailedRosterIds.push(wrestlerId);
    }
  } else {
    if (!data.jailedWrestlerIds.includes(wrestlerId)) {
      data.jailedWrestlerIds.push(wrestlerId);
    }
  }
  return sentence;
}

function pushWorldNews(data: SaveData, msg: string): void {
  data.recentNews = [msg, ...(data.recentNews ?? [])].slice(0, 6);
}

export function resolveJailEscapePromises(
  data: SaveData,
  targetId: string,
  outcome: 'fulfilled' | 'voided',
  reasonNote?: string
): string[] {
  const leadId = data.rosterIds[0];
  const targetName = WRESTLER_TEMPLATES[targetId]?.name ?? targetId;
  const logs: string[] = [];

  for (let i = 1; i < data.rosterIds.length; i++) {
    const wid = data.rosterIds[i];
    const w = data.wrestlers[wid];
    const tpl = WRESTLER_TEMPLATES[wid];
    if (!w || !tpl || !Array.isArray(w.promises) || w.promises.length === 0) continue;

    const remaining: WrestlerPromise[] = [];
    for (const p of w.promises) {
      if (p.type === 'jail_escape' && p.targetWrestlerId === targetId) {
        if (outcome === 'fulfilled') {
          w.loyalty = Math.min(100, w.loyalty + 24);
          recordPromiseKept(data, leadId, wid, `Freed ${targetName} from jail (${reasonNote ?? 'bail'})`);
          const msg = `PROMISE FULFILLED! ${tpl.name}: "${p.criteriaText}" (${reasonNote ?? 'Bail paid'}! +24 Loyalty, +22 Affinity)`;
          logs.push(msg);
          pushWorldNews(data, msg);
        } else {
          const msg = `PROMISE VOIDED: ${tpl.name}'s jailbreak promise for ${targetName} was voided (${reasonNote ?? 'released from jail'}) — no penalty.`;
          logs.push(msg);
          pushWorldNews(data, msg);
        }
      } else {
        remaining.push(p);
      }
    }
    w.promises = remaining;
  }

  return logs;
}

export function resolveProtectTeammatePromises(
  data: SaveData,
  departedId: string,
  outcome: 'broken' | 'voided',
  reasonNote?: string
): { logs: string[]; triggeredBetrayerId: string | null; betrayalReason: string | null } {
  const leadId = data.rosterIds[0];
  const targetName = WRESTLER_TEMPLATES[departedId]?.name ?? departedId;
  const logs: string[] = [];
  let triggeredBetrayerId: string | null = null;
  let betrayalReason: string | null = null;

  for (let i = 1; i < data.rosterIds.length; i++) {
    const wid = data.rosterIds[i];
    if (wid === departedId) continue;
    const w = data.wrestlers[wid];
    const tpl = WRESTLER_TEMPLATES[wid];
    if (!w || !tpl || !Array.isArray(w.promises) || w.promises.length === 0) continue;

    const remaining: WrestlerPromise[] = [];
    for (const p of w.promises) {
      if (p.type === 'protect_teammate' && p.targetWrestlerId === departedId) {
        if (outcome === 'broken') {
          w.loyalty = Math.max(0, w.loyalty - 40);
          recordPromiseBroken(data, leadId, wid, `Dismissed protected teammate ${targetName}`);
          const msg = `PROMISE BROKEN! ${tpl.name} is furious: you dismissed ${targetName} (${reasonNote ?? 'released from stable'})!`;
          logs.push(msg);
          pushWorldNews(data, msg);
          if (!triggeredBetrayerId) {
            triggeredBetrayerId = wid;
            betrayalReason = `You broke your promise to ${tpl.name}. You swore to protect ${targetName}, then dismissed him.`;
          }
        } else {
          const msg = `PROMISE VOIDED: ${tpl.name}'s protection promise for ${targetName} was voided (${reasonNote ?? 'left stable'}) — no penalty.`;
          logs.push(msg);
          pushWorldNews(data, msg);
        }
      } else {
        remaining.push(p);
      }
    }
    w.promises = remaining;
  }

  return { logs, triggeredBetrayerId, betrayalReason };
}

export function releaseWrestlerFromJail(
  data: SaveData,
  wrestlerId: string,
  destinationRoom: OverworldRoomId = 'dojo',
  releaseCause: 'bail' | 'riot' | 'other' = 'other'
): void {
  const w = data.wrestlers[wrestlerId];
  const wasJailed = Boolean(
    w?.criminalRecord?.inJail ||
      (data.jailedRosterIds ?? []).includes(wrestlerId) ||
      (data.jailedWrestlerIds ?? []).includes(wrestlerId) ||
      (data.rosterIds[0] === wrestlerId && data.inJail)
  );
  if (w) {
    w.criminalRecord.inJail = false;
    w.criminalRecord.sentence = null;
    w.currentLocation = destinationRoom;
  }
  if (data.rosterIds[0] === wrestlerId) {
    data.inJail = false;
    data.jailSentence = null;
  }
  data.jailedRosterIds = (data.jailedRosterIds ?? []).filter((id) => id !== wrestlerId);
  data.jailedWrestlerIds = (data.jailedWrestlerIds ?? []).filter((id) => id !== wrestlerId);

  if (wasJailed) {
    if (releaseCause === 'bail') {
      resolveJailEscapePromises(data, wrestlerId, 'fulfilled', 'bail paid');
    } else if (releaseCause === 'other') {
      resolveJailEscapePromises(data, wrestlerId, 'voided', 'released without riot');
    }
    // When releaseCause === 'riot', leave jail_escape promises intact for evaluatePromisesAfterMatch!
  }
}

/**
 * Ticks jail sentences for all incarcerated NPC wrestlers as well as the player.
 */
export function tickAllJailSentences(data: SaveData, dtSeconds: number): string[] {
  const releasedNames: string[] = [];
  for (const w of Object.values(data.wrestlers)) {
    if (!w.criminalRecord?.inJail) continue;
    // Player sentence is ticked separately in DojoScene / gameState for HUD updates
    if (w.id === data.rosterIds[0]) continue;
    if (!w.criminalRecord.sentence) continue;
    w.criminalRecord.sentence.remainingSeconds = Math.max(
      0,
      w.criminalRecord.sentence.remainingSeconds - dtSeconds
    );
    if (w.criminalRecord.sentence.remainingSeconds <= 0) {
      releaseWrestlerFromJail(data, w.id, 'streets');
      releasedNames.push(WRESTLER_TEMPLATES[w.id]?.name ?? w.id);
    }
  }
  return releasedNames;
}

/** Losing a match costs every free stablemate but the captain some loyalty. */
export function applyDefeatLoyaltyLoss(data: SaveData): void {
  for (let i = 1; i < data.rosterIds.length; i++) {
    const id = data.rosterIds[i];
    const w = data.wrestlers[id];
    const jailed =
      w?.criminalRecord?.inJail ||
      (data.jailedRosterIds ?? []).includes(id) ||
      (data.jailedWrestlerIds ?? []).includes(id);
    if (w && !jailed) w.loyalty = Math.max(0, w.loyalty - 14);
  }
}

/** Who walks out with the turncoat if he beats you, himself first. */
export function betrayalDefectors(data: SaveData, turncoatId: string): string[] {
  const leadId = data.rosterIds[0];

  // Determine which other player stablemates follow the turncoat based on relationships, loyalty & promises!
  const defectorIds: string[] = [turncoatId];
  for (let i = 1; i < data.rosterIds.length; i++) {
    const mateId = data.rosterIds[i];
    if (mateId === turncoatId) continue;
    const mate = data.wrestlers[mateId];
    if (!mate || mate.criminalRecord.inJail) continue;

    const relToTurncoat = getRelationshipReadonly(data, mateId, turncoatId);
    const relToLead = getRelationshipReadonly(data, mateId, leadId);
    const turncoatPull = (relToTurncoat?.affinity ?? 0) + (relToTurncoat?.chemistry ?? 0) * 0.6;
    const leadPull = (relToLead?.affinity ?? 0) + mate.loyalty * 0.9;
    const hasBrokenPromise = mate.promises.some((p) => p.matchesLeft <= 1);

    // Defect if closer to turncoat than captain, or deeply disloyal / angry
    if (turncoatPull > leadPull || mate.loyalty < 35 || (hasBrokenPromise && mate.loyalty < 55)) {
      defectorIds.push(mateId);
    }
  }
  return defectorIds;
}

/** The free agent a turncoat who leaves alone signs up, so his new stable has a partner for him. */
export function betrayalRecruit(data: SaveData, leavingIds: string[]) {
  return ALL_WRESTLER_LIST.find(
    (t) =>
      !data.rosterIds.includes(t.id) &&
      !data.rivalStables.some((s) => s.memberIds.includes(t.id)) &&
      !leavingIds.includes(t.id) &&
      !data.wrestlers[t.id]?.criminalRecord?.inJail
  );
}

/** Who signs a turncoat you beat: the smallest rival stable with room, or nobody. */
export function betrayalDestination(data: SaveData): RivalStable | null {
  const smallest = [...data.rivalStables].sort((a, b) => a.memberIds.length - b.memberIds.length)[0];
  return smallest && smallest.memberIds.length < 4 ? smallest : null;
}

/**
 * Betrayal resolution when a turncoat DEFEATS the player in a Double-Cross.
 * Preserves ALL persistent wrestler state, lets teammates defect based on individual
 * relationships & loyalty, forms a new competing stable (or joins one), and belts follow their holder!
 */
export function resolveBetrayalDefeat(
  data: SaveData,
  turncoatId: string
): {
  turncoatName: string;
  defectorNames: string[];
  newStableName: string;
  newStableId: string;
} {
  const leadId = data.rosterIds[0];
  const turncoat = data.wrestlers[turncoatId];
  const turncoatTpl = WRESTLER_TEMPLATES[turncoatId];
  const turncoatName = turncoatTpl?.name ?? 'Turncoat';

  const defectorIds = betrayalDefectors(data, turncoatId);

  // Remove defectors from player's roster WITHOUT deleting their persistent WrestlerState!
  data.rosterIds = data.rosterIds.filter((id) => !defectorIds.includes(id));
  data.jailedRosterIds = (data.jailedRosterIds ?? []).filter((id) => !defectorIds.includes(id));
  for (const did of defectorIds) {
    resolveProtectTeammatePromises(data, did, 'voided', 'defected from stable');
  }

  // Form a brand new competing stable with generated name, color, and identity
  const existingNames = new Set<string>([
    data.stableName,
    ...data.rivalStables.map((s) => s.name),
  ]);
  const newStableId = `rival_stable_betrayal_${Date.now()}_${Math.floor(Math.random() * 999)}`;
  const newStableName = generateRandomStableName(existingNames);
  const accentColor =
    turncoatTpl?.accentColor ?? STABLE_COLORS[data.rivalStables.length % STABLE_COLORS.length];

  const newStable: RivalStable = {
    id: newStableId,
    name: newStableName,
    rankPoints: Math.max(920, data.playerRankPoints - 40),
    wins: 1,
    losses: 0,
    memberIds: [...defectorIds],
    managerId: null,
    accentColor,
    titlesHeld: [],
  };

  // Update each defector's authoritative record (keeping stats, XP, belts, injuries, equipment!)
  for (const did of defectorIds) {
    const w = data.wrestlers[did];
    if (w) {
      w.stableId = newStableId;
      w.loyalty = did === turncoatId ? 95 : 75;
      w.currentLocation = 'arena';
      adjustWrestlerMorality(data, did, 0, 14);
      recordBetrayal(data, did, leadId, `Defected from ${data.stableName} to form ${newStableName}`);
    }
  }

  // If only 1 defector, they can optionally recruit 1 free agent so their stable can field tag matches later
  if (newStable.memberIds.length === 1) {
    const freeAgent = betrayalRecruit(data, newStable.memberIds);
    if (freeAgent) {
      newStable.memberIds.push(freeAgent.id);
      if (data.wrestlers[freeAgent.id]) {
        data.wrestlers[freeAgent.id].stableId = newStableId;
      }
    }
  }

  data.rivalStables.push(newStable);

  // Physical championships automatically follow their holders!
  syncLegacyTitleFlags(data);

  const defectorNames = defectorIds
    .filter((id) => id !== turncoatId)
    .map((id) => WRESTLER_TEMPLATES[id]?.name ?? id);

  return { turncoatName, defectorNames, newStableName, newStableId };
}

/**
 * Betrayal resolution when the player BEATS the turncoat in a Double-Cross.
 * Turncoat leaves the stable and becomes a persistent free agent or joins a rival stable with grudge intact.
 */
export function resolveBetrayalVictory(data: SaveData, turncoatId: string): string {
  const leadId = data.rosterIds[0];
  const tpl = WRESTLER_TEMPLATES[turncoatId];
  const name = tpl?.name ?? 'Turncoat';

  data.rosterIds = data.rosterIds.filter((id) => id !== turncoatId);
  data.jailedRosterIds = (data.jailedRosterIds ?? []).filter((id) => id !== turncoatId);
  resolveProtectTeammatePromises(data, turncoatId, 'voided', 'left after betrayal');

  const w = data.wrestlers[turncoatId];
  if (w) {
    // Join smallest rival stable or go free agent
    const smallest = betrayalDestination(data);
    if (smallest) {
      smallest.memberIds.push(turncoatId);
      w.stableId = smallest.id;
      w.loyalty = 60;
      recordBetrayal(data, turncoatId, leadId, `Lost Double-Cross and joined ${smallest.name}`);
      syncLegacyTitleFlags(data);
      return `${name} left ${data.stableName} and signed with ${smallest.name} (rivalry active)!`;
    }
    w.stableId = null;
    w.loyalty = 50;
    recordBetrayal(data, turncoatId, leadId, `Lost Double-Cross and became a bitter free agent`);
  }

  syncLegacyTitleFlags(data);
  return `${name} left ${data.stableName} as a persistent rival free agent!`;
}

/**
 * Lightweight, rule-consistent wrestling simulation between two rival stables.
 * Replaces the old ranking-point coin flip with actual wrestler attributes, styles,
 * injuries, chemistry, manager modifiers, weapons, cheating, and persistent consequences.
 */
export function simulateRivalStableMatch(data: SaveData): {
  headline: string;
  winnerStableId: string;
  loserStableId: string;
  winnerParticipantIds: string[];
  loserParticipantIds: string[];
  titleChanged?: TitleTier;
  injuredWrestlerId?: string;
  jailedWrestlerId?: string;
} | null {
  const activeStables = data.rivalStables.filter(
    (s) => s.memberIds.filter((id) => !data.wrestlers[id]?.criminalRecord?.inJail).length > 0
  );
  if (activeStables.length < 2) return null;

  const idxA = Math.floor(Math.random() * activeStables.length);
  let idxB = Math.floor(Math.random() * activeStables.length);
  if (idxB === idxA) idxB = (idxA + 1) % activeStables.length;

  const stableA = activeStables[idxA];
  const stableB = activeStables[idxB];

  const availA = stableA.memberIds.filter((id) => !data.wrestlers[id]?.criminalRecord?.inJail);
  const availB = stableB.memberIds.filter((id) => !data.wrestlers[id]?.criminalRecord?.inJail);
  const maxSlots = Math.min(3, availA.length, availB.length);
  const slotCount = maxSlots >= 3 && Math.random() < 0.25 ? 3 : maxSlots >= 2 && Math.random() < 0.5 ? 2 : 1;
  const isHardcore = Math.random() < 0.22;

  const teamA = availA.slice(0, slotCount);
  const teamB = availB.slice(0, slotCount);

  const computeTeamPower = (
    teamIds: string[],
    oppIds: string[],
    stable: RivalStable
  ): { score: number; cheated: boolean; cheaterId: string | null } => {
    let total = 0;
    let cheated = false;
    let cheaterId: string | null = null;

    for (const id of teamIds) {
      const w = data.wrestlers[id];
      const tpl = WRESTLER_TEMPLATES[id];
      if (!w || !tpl) continue;

      let unitPower =
        w.level * 12 +
        w.strike * 1.15 +
        w.grapple * 1.2 +
        w.def * 0.9 +
        w.spd * 0.7 +
        w.maxHp * 0.14 +
        w.maxSta * 0.15;

      // Injury penalties
      if (w.neckInjury) unitPower *= 0.78;
      if (w.injuries.length > 0) unitPower *= Math.max(0.7, 1 - w.injuries.length * 0.1);

      // Loyalty morale modifier
      unitPower *= 0.88 + (w.loyalty / 100) * 0.22;

      // Style effectiveness average vs opponents
      let styleSum = 0;
      for (const oppId of oppIds) {
        const oppTpl = WRESTLER_TEMPLATES[oppId];
        const eff = getStyleEffectiveness(tpl.styles, oppTpl?.styles ?? ['Strong Style']);
        styleSum += eff.multiplier;
      }
      const avgStyle = oppIds.length > 0 ? styleSum / oppIds.length : 1;
      unitPower *= 0.8 + Math.min(1.8, avgStyle) * 0.25;

      // Equipped weapon / hardcore stipulation bonus
      if (w.equippedWeaponId && WEAPON_CATALOG[w.equippedWeaponId]) {
        const wpn = WEAPON_CATALOG[w.equippedWeaponId];
        unitPower += (isHardcore ? 14 : 6) + wpn.brutality * 1.5;
      }

      // Cheating tendency from individual heelMeter & ruleBreakerLevel
      const cheatProb = Math.min(0.45, (w.heelMeter / 220) + w.ruleBreakerLevel * 0.04);
      if (Math.random() < cheatProb) {
        cheated = true;
        cheaterId = id;
        const caughtChance = isHardcore ? 0 : stable.managerId === 'viper_vance' ? 0.26 : 0.14;
        if (Math.random() < caughtChance) {
          unitPower *= 0.65; // Caught cheating penalty
        } else {
          unitPower *= 1.16; // Dirty advantage
        }
      }

      total += unitPower;
    }

    // Pairwise Team Chemistry bonus
    if (teamIds.length >= 2) {
      let chemTotal = 0;
      let pairs = 0;
      for (let i = 0; i < teamIds.length; i++) {
        for (let j = i + 1; j < teamIds.length; j++) {
          const rel = getRelationshipReadonly(data, teamIds[i], teamIds[j]);
          const tier = getTeamChemistryTier(rel?.chemistry ?? 0).tier;
          chemTotal += tier * 10 + (rel?.chemistry ?? 0) * 0.15;
          pairs++;
        }
      }
      if (pairs > 0) total += chemTotal / pairs;
    }

    // Manager bonuses & drawbacks
    if (stable.managerId === 'coach_kowal') total += 10; // extra strike/grapple, slight stamina hit
    else if (stable.managerId === 'viper_vance' && cheated) total += 14;
    else if (stable.managerId === 'eddie_vane') total += 6;

    // Slight combat variance
    total *= 0.88 + Math.random() * 0.24;
    return { score: total, cheated, cheaterId };
  };

  const resA = computeTeamPower(teamA, teamB, stableA);
  const resB = computeTeamPower(teamB, teamA, stableB);
  const aWins = resA.score >= resB.score;

  const winner = aWins ? stableA : stableB;
  const loser = aWins ? stableB : stableA;
  const winIds = aWins ? teamA : teamB;
  const loseIds = aWins ? teamB : teamA;
  const winCheat = aWins ? resA : resB;

  data.totalWorldMatches = (data.totalWorldMatches ?? 0) + 1;

  // Rank & record updates
  const delta = 26 + Math.floor(Math.random() * 18);
  winner.rankPoints += delta;
  winner.wins += 1;
  loser.rankPoints = Math.max(700, loser.rankPoints - Math.round(delta * 0.72));
  loser.losses += 1;

  // Individual XP, records, morality, loyalty, relationships
  const xpAward = slotCount === 3 ? 65 : slotCount === 2 ? 52 : 42;
  for (const wid of winIds) {
    const w = data.wrestlers[wid];
    if (!w) continue;
    w.wins += 1;
    w.popularity += 3;
    w.loyalty = Math.min(100, w.loyalty + 5);
    grantWrestlerXp(w, xpAward);
    if (winCheat.cheated && winCheat.cheaterId === wid) {
      w.ruleBreakerXp += 1;
      w.ruleBreakerLevel = Math.min(5, Math.floor(w.ruleBreakerXp / 2));
      adjustWrestlerMorality(data, wid, 0, 5);
    } else {
      adjustWrestlerMorality(data, wid, 3, 0);
    }
  }
  if (winIds.length >= 2) {
    recordSharedVictory(data, winIds, true);
  }

  let injuredWrestlerId: string | undefined;
  let jailedWrestlerId: string | undefined;

  for (const lid of loseIds) {
    const w = data.wrestlers[lid];
    if (!w) continue;
    w.losses += 1;
    w.loyalty = Math.max(0, w.loyalty - 8);
    grantWrestlerXp(w, Math.round(xpAward * 0.45));

    // Real injury chance (higher in Hardcore matches)
    if (Math.random() < (isHardcore ? 0.28 : 0.1)) {
      const inj = INJURIES[Math.floor(Math.random() * INJURIES.length)];
      if (!w.injuries.includes(inj)) {
        w.injuries.push(inj);
        injuredWrestlerId = lid;
      }
    }
  }

  // Cross-team rivalry development
  if (winIds[0] && loseIds[0]) {
    recordConflict(data, winIds[0], loseIds[0], 10, `Clashed in ${winner.name} vs ${loser.name}`);
  }

  // Physical Championship transfer if a belt holder participated on the losing side!
  let titleChanged: TitleTier | undefined;
  const matchingTier: TitleTier = slotCount === 1 ? 'singles' : slotCount === 2 ? 'tag' : 'trios';
  const belt = data.championships?.[matchingTier];
  if (belt && belt.holderIds.some((hid) => loseIds.includes(hid))) {
    awardChampionship(
      data,
      matchingTier,
      winIds,
      winner.name,
      belt.venueName,
      isHardcore ? 'Hardcore Pinfall' : 'Pinfall Victory'
    );
    titleChanged = matchingTier;
  }

  // Occasional arrest for hardcore/cheating rival wrestler
  if (isHardcore && winCheat.cheaterId && Math.random() < 0.2) {
    imprisonWrestler(data, winCheat.cheaterId, `Post-match assault during ${winner.name} vs ${loser.name}`);
    jailedWrestlerId = winCheat.cheaterId;
  }

  // Rival stable internal drama: defection, leadership change, or approaching player!
  processRivalStableDrama(data, loser);

  const fmtLabel = slotCount === 3 ? '3v3' : slotCount === 2 ? '2v2' : '1v1';
  const winLeadName = WRESTLER_TEMPLATES[winIds[0]]?.name ?? winner.name;
  const loseLeadName = WRESTLER_TEMPLATES[loseIds[0]]?.name ?? loser.name;

  let headline = `${fmtLabel}${isHardcore ? ' HARDCORE' : ''}: ${winner.name} (${winLeadName}) defeated ${loser.name} (${loseLeadName})!`;
  if (titleChanged) {
    headline = `TITLE CHANGE! ${winLeadName} (${winner.name}) captured the ${titleChanged.toUpperCase()} BELT from ${loseLeadName}!`;
  } else if (jailedWrestlerId) {
    const jName = WRESTLER_TEMPLATES[jailedWrestlerId]?.name ?? 'Wrestler';
    headline = `ARREST! ${jName} (${winner.name}) was jailed after a brutal assault on ${loseLeadName}!`;
  } else if (injuredWrestlerId) {
    const iName = WRESTLER_TEMPLATES[injuredWrestlerId]?.name ?? 'Wrestler';
    headline = `INJURY! ${iName} (${loser.name}) suffered an injury in their loss to ${winner.name}!`;
  }

  // Dissolve any empty rival stable
  data.rivalStables = data.rivalStables.filter((s) => s.memberIds.length > 0);
  syncLegacyTitleFlags(data);

  return {
    headline,
    winnerStableId: winner.id,
    loserStableId: loser.id,
    winnerParticipantIds: winIds,
    loserParticipantIds: loseIds,
    titleChanged,
    injuredWrestlerId,
    jailedWrestlerId,
  };
}

function processRivalStableDrama(data: SaveData, stable: RivalStable): void {
  if (stable.memberIds.length === 0) return;

  // Find disgruntled low-loyalty member
  const disgruntled = stable.memberIds
    .map((id) => data.wrestlers[id])
    .filter((w): w is WrestlerState => Boolean(w) && !w.criminalRecord.inJail && w.loyalty < 35);

  if (disgruntled.length === 0) return;
  const rebel = disgruntled[0];
  const rebelName = WRESTLER_TEMPLATES[rebel.id]?.name ?? rebel.id;

  // 1. Leadership coup if rebel has higher level than stable leader
  const leaderId = stable.memberIds[0];
  const leader = data.wrestlers[leaderId];
  if (rebel.id !== leaderId && leader && rebel.level > leader.level && Math.random() < 0.4) {
    stable.memberIds = [rebel.id, ...stable.memberIds.filter((id) => id !== rebel.id)];
    rebel.loyalty = 80;
    recordConflict(data, rebel.id, leaderId, 25, `Seized leadership of ${stable.name}`);
    data.recentNews = [
      `COUP IN ${stable.name}! ${rebelName} ousted ${WRESTLER_TEMPLATES[leaderId]?.name ?? 'leader'} to lead the stable!`,
      ...data.recentNews,
    ].slice(0, 6);
    return;
  }

  // 2. Defection / approaching player to join!
  if (Math.random() < 0.35) {
    stable.memberIds = stable.memberIds.filter((id) => id !== rebel.id);
    rebel.stableId = null;
    rebel.loyalty = 50;
    if (data.rosterIds.length < (data.maxRosterSize || 4) && !data.disgruntledApproachId) {
      data.disgruntledApproachId = rebel.id;
      data.recentNews = [
        `DEFECTION! ${rebelName} walked out on ${stable.name} and wants to talk to ${data.stableName}!`,
        ...data.recentNews,
      ].slice(0, 6);
    }
  }
}

export interface PromiseMatchContext {
  participatedIds?: string[];
  koPlayerIds?: string[];
  pinSavedIds?: string[];
  freedJailIds?: string[];
}

/**
 * Evaluates all active promises on player's stablemates after a match.
 * Crucially:
 * - 'revenge' ONLY fulfills when the SPECIFIC targetWrestlerId participated in the defeated rival lineup.
 * - 'protect_teammate' ONLY fulfills when the SPECIFIC targetWrestlerId participated & survived without KO,
 *   OR was directly rescued from a pin during the match.
 */
export function evaluatePromisesAfterMatch(
  data: SaveData,
  match: MatchDef,
  won: boolean,
  ctx?: PromiseMatchContext
): {
  fulfilledLogs: string[];
  brokenLogs: string[];
  voidedLogs: string[];
  triggeredBetrayerId: string | null;
  betrayalReason: string | null;
} {
  const leadId = data.rosterIds[0];
  const fulfilledLogs: string[] = [];
  const brokenLogs: string[] = [];
  const voidedLogs: string[] = [];
  let triggeredBetrayerId: string | null = null;
  let betrayalReason: string | null = null;

  const defeatedRivalIds = new Set(match.rivals.map((r) => r.id));
  const participatedSet = new Set(ctx?.participatedIds ?? []);
  const koSet = new Set(ctx?.koPlayerIds ?? []);
  const savedSet = new Set(ctx?.pinSavedIds ?? []);
  const freedJailSet = new Set(ctx?.freedJailIds ?? []);

  const isTargetJailed = (id: string): boolean =>
    Boolean(
      data.wrestlers[id]?.criminalRecord?.inJail ||
        (data.jailedRosterIds ?? []).includes(id) ||
        (data.jailedWrestlerIds ?? []).includes(id)
    );

  for (let i = 1; i < data.rosterIds.length; i++) {
    const wid = data.rosterIds[i];
    const w = data.wrestlers[wid];
    const tpl = WRESTLER_TEMPLATES[wid];
    if (!w || !tpl) continue;

    // Ensure legacy revengePact is synced with promises
    if (w.revengePact && !w.promises.some((p) => p.type === 'revenge')) {
      w.promises.push({
        id: `promise_rev_${wid}`,
        type: 'revenge',
        requesterId: wid,
        targetWrestlerId: w.revengePact.targetWrestlerId,
        targetWrestlerName: w.revengePact.targetWrestlerName,
        targetStableId: w.revengePact.targetStableId,
        targetStableName: w.revengePact.targetStableName,
        reason: `Personal vendetta against ${w.revengePact.targetWrestlerName}`,
        criteriaText: `Defeat ${w.revengePact.targetWrestlerName} directly in a match.`,
        matchesLeft: w.revengePact.matchesLeft,
        failureConsequence: 'Severe trust loss and potential betrayal.',
      });
    }

    const remaining: WrestlerPromise[] = [];
    for (const p of w.promises) {
      let fulfilled = false;
      let voided = false;
      let voidReason = '';

      if (won) {
        if (p.type === 'revenge') {
          // STRICT CHECK: the SPECIFIC target wrestler must have participated in the defeated lineup!
          fulfilled = Boolean(p.targetWrestlerId && defeatedRivalIds.has(p.targetWrestlerId));
        } else if (p.type === 'recover_title') {
          fulfilled = Boolean(match.isChampionship && (!p.titleTier || match.titleTier === p.titleTier));
        } else if (p.type === 'jail_escape') {
          fulfilled = Boolean(
            (match.isJailbreakRiot || match.isJailBreak) &&
              (!p.targetWrestlerId ||
                match.jailbreakTargetId === p.targetWrestlerId ||
                freedJailSet.has(p.targetWrestlerId))
          );
        } else if (p.type === 'win_match_type') {
          if (p.requiredMatchType === 'hardcore') fulfilled = Boolean(match.isHardcore);
          else if (p.requiredMatchType === 'steel_cage') fulfilled = Boolean(match.isSteelCage);
          else if (p.requiredMatchType === 'street_fight') fulfilled = match.areaMatchType === 'street_fight';
          else if (p.requiredMatchType === 'tag') fulfilled = match.format === 'tag';
          else if (p.requiredMatchType === 'trios') fulfilled = match.format === 'trios';
        } else if (p.type === 'protect_teammate') {
          // STRICT CHECK: the SPECIFIC target teammate must have been rescued from a pin
          // OR participated alongside you and finished the winning match without being KO'd!
          if (p.targetWrestlerId) {
            const wasRescued = savedSet.has(p.targetWrestlerId);
            const survivedTogether =
              participatedSet.has(p.targetWrestlerId) && !koSet.has(p.targetWrestlerId);
            fulfilled = wasRescued || survivedTogether;
          } else {
            fulfilled = false;
          }
        }
      }

      if (!fulfilled) {
        if (p.type === 'jail_escape' && p.targetWrestlerId && !isTargetJailed(p.targetWrestlerId)) {
          voided = true;
          voidReason = `${p.targetWrestlerName ?? p.targetWrestlerId} is no longer in jail`;
        } else if (p.type === 'protect_teammate' && p.targetWrestlerId && !data.rosterIds.includes(p.targetWrestlerId)) {
          voided = true;
          voidReason = `${p.targetWrestlerName ?? p.targetWrestlerId} is no longer in your stable`;
        }
      }

      if (fulfilled) {
        w.loyalty = Math.min(100, w.loyalty + 24);
        recordPromiseKept(data, leadId, wid, `Fulfilled ${p.type} promise for ${tpl.name}`);
        fulfilledLogs.push(`PROMISE FULFILLED! ${tpl.name}: "${p.criteriaText}" (+24 Loyalty, +22 Affinity)`);
        if (p.type === 'revenge') w.revengePact = null;
      } else if (voided) {
        voidedLogs.push(`PROMISE VOIDED: ${tpl.name}'s promise (${p.reason}) was voided (${voidReason}) — no penalty.`);
      } else {
        p.matchesLeft -= 1;
        if (p.type === 'revenge' && w.revengePact) {
          w.revengePact.matchesLeft = p.matchesLeft;
        }
        if (p.matchesLeft <= 0) {
          w.loyalty = Math.max(0, w.loyalty - 40);
          recordPromiseBroken(data, leadId, wid, `Broke promise: ${p.reason}`);
          brokenLogs.push(`PROMISE BROKEN! ${tpl.name} is furious: ${p.reason}`);
          if (p.type === 'revenge') w.revengePact = null;
          if (!triggeredBetrayerId) {
            triggeredBetrayerId = wid;
            betrayalReason = `You broke your promise to ${tpl.name}. You swore: ${p.criteriaText} You ran out of matches.`;
          }
        } else {
          remaining.push(p);
        }
      }
    }
    w.promises = remaining;
  }

  return { fulfilledLogs, brokenLogs, voidedLogs, triggeredBetrayerId, betrayalReason };
}

export interface AmbushCandidate {
  stableId: string;
  stableName: string;
  wrestlerId: string;
}

export function pickCompetingAmbushCandidate(
  rivalStables: Array<{ id: string; name: string; memberIds: string[] }>,
  matchRivalStableId: string | undefined,
  inMatchIds: Set<string>,
  isJailed: (id: string) => boolean
): AmbushCandidate | null {
  const others = rivalStables.filter((s) => s.id !== matchRivalStableId);
  const poolStables = others.length > 0 ? others : rivalStables;
  const candidates: AmbushCandidate[] = [];
  const seen = new Set<string>();
  for (const s of poolStables) {
    for (const mid of s.memberIds) {
      if (seen.has(mid)) continue;
      if (!WRESTLER_TEMPLATES[mid]) continue;
      if (isJailed(mid)) continue;
      if (inMatchIds.has(mid)) continue;
      seen.add(mid);
      candidates.push({ stableId: s.id, stableName: s.name, wrestlerId: mid });
    }
  }
  if (candidates.length === 0) return null;
  return candidates[Math.floor(Math.random() * candidates.length)];
}
