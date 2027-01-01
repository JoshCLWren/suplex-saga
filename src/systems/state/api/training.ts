// The training methods of `gameState`. Each hands over to `state/training.ts`.
import {
  setSelectedSpotter,
  spotterCandidatesFor,
  getSpotterBonus,
  applyHeavyBagResult,
  applySquatRackResult,
  applyRingDrillsResult,
  clearNeckInjury,
} from '../training';
import type { DrillGrade } from '../../gymDrills';
import type { GameStateManager } from '../../gameState';

export const trainingApi = {
  setSelectedSpotter(this: GameStateManager, spotterId: string | null): void {
    setSelectedSpotter(this, spotterId);
  },

  getSpotterCandidates(this: GameStateManager, traineeId: string) {
    return spotterCandidatesFor(this, traineeId);
  },

  getSpotterBonus(
    this: GameStateManager,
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
  },

  applyHeavyBagResult(
    this: GameStateManager,
    id: string,
    punches: number,
    target: number,
    gassedOut: boolean
  ): { statText: string; cashEarned: number; passed: boolean; chemistryGain?: number } {
    return applyHeavyBagResult(this, id, punches, target, gassedOut);
  },

  applySquatRackResult(
    this: GameStateManager,
    id: string,
    hits: number,
    totalNotes: number,
    perfects: number,
    droppedBar: boolean
  ): { statText: string; cashEarned: number; neckInjured: boolean; chemistryGain?: number } {
    return applySquatRackResult(this, id, hits, totalNotes, perfects, droppedBar);
  },

  applyRingDrillsResult(
    this: GameStateManager,
    id: string,
    grades?: readonly DrillGrade[]
  ): { statText: string; cashEarned: number; chemistryGain?: number } {
    return applyRingDrillsResult(this, id, grades);
  },

  clearNeckInjury(this: GameStateManager, wrestlerId: string): boolean {
    return clearNeckInjury(this, wrestlerId);
  },
};
