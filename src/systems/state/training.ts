// Spotters, the gym stations and what they do to a man.
import { recordPinSaveOrDefense, recordSharedTraining } from '../relationships';
import { computeSpotterBreakdown, evaluateSpotterEligibility, getSpotterCandidates } from '../trainingSystem';
import type { GameStateManager } from '../gameState';
import { claimGymDrill, RING_DRILL_REWARD, type DrillGrade } from '../gymDrills';
import { grantWrestlerXp } from '../world/character';

/** All this module may touch of the game state. */
export type TrainingState = Pick<
  GameStateManager,
  'data' | 'getSpotterBonus' | 'isWrestlerJailed' | 'recordGoalProgress' | 'saveNow'
>;

export function setSelectedSpotter(gs: TrainingState, spotterId: string | null): void {
  gs.data.selectedSpotterId = spotterId;
  void gs.saveNow();
}

export function spotterCandidatesFor(gs: TrainingState, traineeId: string) {
  return getSpotterCandidates(gs.data, traineeId);
}

export function getSpotterBonus(
  gs: TrainingState,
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
  // If no spotter explicitly selected yet, pick first eligible teammate (or null if none)
  let chosenId = gs.data.selectedSpotterId;
  if (chosenId === undefined) chosenId = null;
  if (chosenId && !evaluateSpotterEligibility(gs.data, traineeId, chosenId).eligible) {
    chosenId = null;
  }
  const breakdown = computeSpotterBreakdown(gs.data, traineeId, station, chosenId);
  return {
    totalScore: breakdown.effectiveScore,
    spotterId: breakdown.spotterId,
    spotterName: breakdown.spotterName,
    spotters: breakdown.spotterId
      ? [
          {
            name: breakdown.spotterName,
            score: breakdown.effectiveScore,
            bonusLabel: breakdown.specialtyMatch ? 'SPECIALTY MATCH!' : 'PARTNER',
          },
        ]
      : [],
    extraTimeSec: breakdown.extraTimeSec,
    o2DrainMult: breakdown.o2DrainMult,
    rhythmWindowMult: breakdown.rhythmWindowMult,
    injuryRiskReductionPct: breakdown.injuryRiskReductionPct,
    statBonus: breakdown.statBonus,
    expectedChemGain: breakdown.expectedChemGain,
    expectedAffinityGain: breakdown.expectedAffinityGain,
  };
}

export function applyHeavyBagResult(
  gs: TrainingState,
  id: string,
  punches: number,
  target: number,
  gassedOut: boolean
): { statText: string; cashEarned: number; passed: boolean; chemistryGain?: number } {
  if (gs.data.gym) return { statText: 'Ring Drills are available in this gym.', cashEarned: 0, passed: false };
  const w = gs.data.wrestlers[id];
  if (!w || gs.isWrestlerJailed(id)) {
    return { statText: 'UNAVAILABLE (IN JAIL)', cashEarned: 0, passed: false };
  }

  const spot = gs.getSpotterBonus(id, 'heavy_bag');
  const passed = punches >= target && !gassedOut;
  gs.data.trainingCount += 1;

  const mgrBonus = gs.data.activeManagerId === 'coach_kowal' ? 2 : 0;
  let gain = passed
    ? 3 + spot.statBonus + mgrBonus
    : punches >= Math.floor(target * 0.5)
      ? 1 + (mgrBonus > 0 ? 1 : 0)
      : 0;
  if (punches >= target + 6 && !gassedOut) gain += 1;
  let cashEarned = passed ? 28 : punches >= Math.floor(target * 0.5) ? 12 : 5;
  if (gs.data.activeManagerId === 'eddie_vane') {
    cashEarned = Math.max(2, Math.round(cashEarned * 0.65));
  }

  if (gain > 0) {
    w.strike += gain;
    w.bonusStrike += gain;
  }
  let chemistryGain = 0;
  if (spot.spotterId) {
    const chemRes = recordSharedTraining(gs.data, id, spot.spotterId, passed);
    chemistryGain = chemRes.chemistryGain;
  }
  gs.data.cash += cashEarned;
  gs.recordGoalProgress('train_sets', 1);
  void gs.saveNow();

  return {
    statText:
      gain > 0
        ? `+${gain} STRIKE${mgrBonus > 0 ? ' (Coach Bonus!)' : ''}${chemistryGain > 0 ? ` • +${chemistryGain} CHEM` : ''}`
        : '+0 STRIKE (Gassed Out)',
    cashEarned,
    passed,
    chemistryGain,
  };
}

export function applySquatRackResult(
  gs: TrainingState,
  id: string,
  hits: number,
  totalNotes: number,
  perfects: number,
  droppedBar: boolean
): { statText: string; cashEarned: number; neckInjured: boolean; chemistryGain?: number } {
  if (gs.data.gym) return { statText: 'Ring Drills are available in this gym.', cashEarned: 0, neckInjured: false };
  const w = gs.data.wrestlers[id];
  if (!w || gs.isWrestlerJailed(id)) {
    return { statText: 'UNAVAILABLE (IN JAIL)', cashEarned: 0, neckInjured: false };
  }

  const spot = gs.getSpotterBonus(id, 'squat_rack');
  gs.data.trainingCount += 1;

  if (droppedBar) {
    // Eligible spotter can catch the bar based on injuryRiskReductionPct!
    const savedBySpotter = Boolean(spot.spotterId) && Math.random() * 100 < spot.injuryRiskReductionPct;
    if (savedBySpotter && spot.spotterId) {
      recordPinSaveOrDefense(gs.data, spot.spotterId, id, 'Caught dropped squat barbell!');
      void gs.saveNow();
      return {
        statText: `BARBELL CAUGHT BY ${spot.spotterName.toUpperCase()}! Injury prevented (+9 CHEM)!`,
        cashEarned: 8,
        neckInjured: false,
        chemistryGain: 9,
      };
    }
    w.neckInjury = true;
    void gs.saveNow();
    return {
      statText: 'NECK INJURY! (-25% ATK, -15% STA until cured with Physio Kit)',
      cashEarned: 0,
      neckInjured: true,
    };
  }

  const ratio = totalNotes > 0 ? hits / totalNotes : 0;
  const mgrBonus = gs.data.activeManagerId === 'coach_kowal' ? 2 : 0;
  const gain = (ratio >= 0.85 ? 4 : ratio >= 0.65 ? 3 : 2) + spot.statBonus + (perfects >= 6 ? 1 : 0) + mgrBonus;
  let cashEarned = ratio >= 0.85 ? 32 : 20;
  if (gs.data.activeManagerId === 'eddie_vane') {
    cashEarned = Math.max(5, Math.round(cashEarned * 0.65));
  }
  w.grapple += gain;
  w.bonusGrapple += gain;
  let chemistryGain = 0;
  if (spot.spotterId) {
    const chemRes = recordSharedTraining(gs.data, id, spot.spotterId, ratio >= 0.65);
    chemistryGain = chemRes.chemistryGain;
  }
  gs.data.cash += cashEarned;
  gs.recordGoalProgress('train_sets', 1);
  void gs.saveNow();

  return {
    statText: `+${gain} GRAPPLE${mgrBonus > 0 ? ' (Coach Bonus!)' : ''}${chemistryGain > 0 ? ` • +${chemistryGain} CHEM` : ''}`,
    cashEarned,
    neckInjured: false,
    chemistryGain,
  };
}

export function applyRingDrillsResult(
  gs: TrainingState & Pick<GameStateManager, 'screen'>,
  id: string,
  grades: readonly DrillGrade[] = []
): { statText: string; cashEarned: number; chemistryGain?: number } {
  const w = gs.data.wrestlers[id];
  if (!w || gs.isWrestlerJailed(id)) return { statText: 'UNAVAILABLE (IN JAIL)', cashEarned: 0 };
  if (gs.data.gym) {
    const reward = gs.screen === 'playing' ? claimGymDrill(gs.data, id, grades) : undefined;
    if (!reward) return { statText: 'Complete the current conditioning drill first.', cashEarned: 0 };
    const leveled = grantWrestlerXp(w, reward.xp);
    gs.data.trainingCount += 1;
    gs.recordGoalProgress('train_sets', 1);
    void gs.saveNow();
    return {
      statText: `+${reward.xp} XP${leveled ? ' (LEVEL UP!)' : ''}; +${reward.stamina} stamina next match.`,
      cashEarned: 0,
    };
  }
  const spot = gs.getSpotterBonus(id, 'heavy_bag');
  gs.data.trainingCount += 1;
  const { staGain, hpGain, cashEarned } = RING_DRILL_REWARD;
  w.maxSta += staGain;
  w.sta = w.maxSta;
  w.bonusSta += staGain;
  w.maxHp += hpGain;
  w.hp = w.maxHp;
  w.bonusHp += hpGain;
  let chemistryGain = 0;
  if (spot.spotterId) {
    const chemRes = recordSharedTraining(gs.data, id, spot.spotterId, true);
    chemistryGain = chemRes.chemistryGain;
  }
  gs.data.cash += cashEarned;
  gs.recordGoalProgress('train_sets', 1);
  void gs.saveNow();
  return {
    statText: `+${staGain} MAX STA, +${hpGain} MAX HP${chemistryGain > 0 ? ` • +${chemistryGain} CHEM` : ''}`,
    cashEarned,
    chemistryGain,
  };
}

export function clearNeckInjury(gs: TrainingState, wrestlerId: string): boolean {
  const w = gs.data.wrestlers[wrestlerId];
  if (!w || (!w.neckInjury && w.injuries.length === 0) || gs.data.inventory.neck_brace <= 0) return false;
  gs.data.inventory.neck_brace -= 1;
  w.neckInjury = false;
  w.injuries = [];
  void gs.saveNow();
  return true;
}
