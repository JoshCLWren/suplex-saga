import { WRESTLER_TEMPLATES } from '../data/roster';
import type { SaveData, WrestlerState } from '../types';
import { getRelationshipReadonly } from './relationships';

export interface SpotterCandidate {
  id: string;
  name: string;
  spotterScore: number;
  specialty: 'heavy_bag' | 'squat_rack' | 'both';
  eligible: boolean;
  ineligibleReason?: string;
  chemistry: number;
  affinity: number;
}

export interface SpotterEffectBreakdown {
  spotterId: string | null;
  spotterName: string;
  effectiveScore: number;
  specialtyMatch: boolean;
  extraTimeSec: number;
  o2DrainMult: number;
  rhythmWindowMult: number;
  injuryRiskReductionPct: number;
  statBonus: number;
  expectedChemGain: number;
  expectedAffinityGain: number;
}

/**
 * Checks whether a stablemate is physically and relationally eligible to spot/train with the trainee.
 * Injured, imprisoned, absent, or hostile wrestlers do not contribute training bonuses.
 */
export function evaluateSpotterEligibility(
  data: SaveData,
  traineeId: string,
  candidateId: string
): { eligible: boolean; reason?: string } {
  if (candidateId === traineeId) return { eligible: false, reason: 'Cannot spot yourself' };
  const w: WrestlerState | undefined = data.wrestlers[candidateId];
  if (!w) return { eligible: false, reason: 'Unavailable' };
  if (w.criminalRecord?.inJail || (data.jailedRosterIds ?? []).includes(candidateId)) {
    return { eligible: false, reason: 'In County Jail' };
  }
  if (w.neckInjury || (w.injuries && w.injuries.length > 0)) {
    return { eligible: false, reason: 'Injured (cannot spot)' };
  }
  if (w.currentLocation && w.currentLocation !== 'dojo' && w.stableId !== 'player') {
    return { eligible: false, reason: `Away at ${w.currentLocation.toUpperCase()}` };
  }
  const rel = getRelationshipReadonly(data, traineeId, candidateId);
  if ((rel && rel.affinity < -15) || w.loyalty < 25) {
    return { eligible: false, reason: 'Hostile / Refuses to spot' };
  }
  return { eligible: true };
}

export function getSpotterCandidates(
  data: SaveData,
  traineeId: string
): SpotterCandidate[] {
  const candidates: SpotterCandidate[] = [];
  for (const id of data.rosterIds) {
    if (id === traineeId) continue;
    const tpl = WRESTLER_TEMPLATES[id];
    if (!tpl) continue;
    const check = evaluateSpotterEligibility(data, traineeId, id);
    const rel = getRelationshipReadonly(data, traineeId, id);
    candidates.push({
      id,
      name: tpl.name,
      spotterScore: tpl.spotterScore,
      specialty: tpl.spotterSpecialty,
      eligible: check.eligible,
      ineligibleReason: check.reason,
      chemistry: rel?.chemistry ?? 0,
      affinity: rel?.affinity ?? 0,
    });
  }
  return candidates;
}

/**
 * Computes exact training modifiers for the deliberately selected spotter (or solo if none/ineligible).
 */
export function computeSpotterBreakdown(
  data: SaveData,
  traineeId: string,
  station: 'heavy_bag' | 'squat_rack',
  explicitSpotterId?: string | null
): SpotterEffectBreakdown {
  const chosenId =
    explicitSpotterId !== undefined ? explicitSpotterId : data.selectedSpotterId;

  // If no explicit spotter selected, auto-pick first eligible stablemate only if selectedSpotterId is undefined
  let activeId: string | null = chosenId ?? null;
  if (activeId) {
    const check = evaluateSpotterEligibility(data, traineeId, activeId);
    if (!check.eligible) activeId = null;
  }

  if (!activeId) {
    return {
      spotterId: null,
      spotterName: 'Solo (No Spotter)',
      effectiveScore: 0,
      specialtyMatch: false,
      extraTimeSec: 0,
      o2DrainMult: 1.0,
      rhythmWindowMult: 1.0,
      injuryRiskReductionPct: 0,
      statBonus: 0,
      expectedChemGain: 0,
      expectedAffinityGain: 0,
    };
  }

  const tpl = WRESTLER_TEMPLATES[activeId];
  const rel = getRelationshipReadonly(data, traineeId, activeId);
  const chemBonus = Math.floor((rel?.chemistry ?? 0) / 25); // 0..4
  const specialtyMatch =
    tpl?.spotterSpecialty === station || tpl?.spotterSpecialty === 'both';
  const effectiveScore = (tpl?.spotterScore ?? 5) + (specialtyMatch ? 3 : 0) + chemBonus;

  const extraTimeSec = Math.min(6, Math.round(effectiveScore * 0.35 * 10) / 10);
  const o2DrainMult = Math.max(0.58, Math.round((1 - effectiveScore * 0.025) * 100) / 100);
  const rhythmWindowMult = Math.min(1.45, Math.round((1 + effectiveScore * 0.028) * 100) / 100);
  const injuryRiskReductionPct = Math.min(75, effectiveScore * 5);
  const statBonus = Math.max(1, Math.floor(effectiveScore / 5));

  return {
    spotterId: activeId,
    spotterName: tpl?.name ?? 'Partner',
    effectiveScore,
    specialtyMatch,
    extraTimeSec,
    o2DrainMult,
    rhythmWindowMult,
    injuryRiskReductionPct,
    statBonus,
    expectedChemGain: 7,
    expectedAffinityGain: 6,
  };
}
