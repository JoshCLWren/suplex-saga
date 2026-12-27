// Sentences: going in, getting out, and the promises that hang on it.
import { ALL_WRESTLER_LIST, WRESTLER_TEMPLATES } from '../../data/roster';
import type { JailSentenceState, OverworldRoomId, SaveData, WrestlerPromise } from '../../types';
import { getRelationshipReadonly, recordPromiseBroken, recordPromiseKept } from '../relationships';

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

export function imprisonWrestler(data: SaveData, wrestlerId: string, reason: string): JailSentenceState | null {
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
    w.criminalRecord.sentence.remainingSeconds = Math.max(0, w.criminalRecord.sentence.remainingSeconds - dtSeconds);
    if (w.criminalRecord.sentence.remainingSeconds <= 0) {
      releaseWrestlerFromJail(data, w.id, 'streets');
      releasedNames.push(WRESTLER_TEMPLATES[w.id]?.name ?? w.id);
    }
  }
  return releasedNames;
}
