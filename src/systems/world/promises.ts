// Settling the player's promises after a match, and who comes looking for him.
import { WRESTLER_TEMPLATES } from '../../data/roster';
import type { MatchDef, SaveData, WrestlerPromise } from '../../types';
import { recordPromiseBroken, recordPromiseKept } from '../relationships';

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
            const survivedTogether = participatedSet.has(p.targetWrestlerId) && !koSet.has(p.targetWrestlerId);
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
        } else if (
          p.type === 'protect_teammate' &&
          p.targetWrestlerId &&
          !data.rosterIds.includes(p.targetWrestlerId)
        ) {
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
