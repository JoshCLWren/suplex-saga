// The conduct methods of `gameState`. Each hands over to `state/conduct.ts`.
import {
  getMoralityInfo,
  adjustMorality,
  adjustIndividualMorality,
  ensureGoalOffer,
  chooseGoal,
  recordGoalProgress,
  getRuleBreakerPayoutMultiplier,
  recordCheatSuccess,
  recordCheatCaughtDQ,
} from '../conduct';
import type { DualGoalOffer, DualGoalOption } from '../../../types';
import type { GameStateManager } from '../../gameState';

export const conductApi = {
  getMoralityInfo(
    this: GameStateManager,
    wrestlerId?: string
  ): {
    value: number;
    face: number;
    heel: number;
    label: string;
    color: string;
    isHeel: boolean;
    isFace: boolean;
  } {
    return getMoralityInfo(this, wrestlerId);
  },

  /**
   * Shifts the separate Face or Heel meter on the lead wrestler (and mirrors to global HUD fields):
   * - Positive delta boosts Face/Babyface honor meter (0..100)
   * - Negative delta boosts Heel/Rule-Breaker heat meter (0..100)
   * Both meters rise independently, allowing a "Beloved Rule-Breaker" or "Honorable Villain"!
   */
  adjustMorality(this: GameStateManager, delta: number, reason?: string): number {
    return adjustMorality(this, delta, reason);
  },

  adjustIndividualMorality(this: GameStateManager, wrestlerId: string, faceDelta: number, heelDelta: number): void {
    adjustIndividualMorality(this, wrestlerId, faceDelta, heelDelta);
  },

  ensureGoalOffer(this: GameStateManager, forceNew = false): DualGoalOffer {
    return ensureGoalOffer(this, forceNew);
  },

  chooseGoal(this: GameStateManager, alignment: 'good' | 'bad'): void {
    chooseGoal(this, alignment);
  },

  recordGoalProgress(this: GameStateManager, kind: DualGoalOption['kind'], amount = 1): string | null {
    return recordGoalProgress(this, kind, amount);
  },

  getRuleBreakerPayoutMultiplier(this: GameStateManager): number {
    return getRuleBreakerPayoutMultiplier(this);
  },

  recordCheatSuccess(this: GameStateManager): { leveledUp: boolean; newLevel: number; popLost: number } {
    return recordCheatSuccess(this);
  },

  recordCheatCaughtDQ(this: GameStateManager): void {
    recordCheatCaughtDQ(this);
  },
};
