// The results methods of `gameState`. Each hands over to `state/results.ts`.
import type { MatchDef } from '../../../types';
import { settleGrudges } from '../../feud';
import type { MatchPopularitySummary, DefeatStakesSummary } from '../defaults';
import { rollPostMatchMoment, applyMatchVictory, applyMatchDefeat, getNextObjectiveText, getScore } from '../results';
import type { GameStateManager } from '../../gameState';

export const resultsApi = {
  rollPostMatchMoment(this: GameStateManager): {
    kind: 'celebration' | 'humiliation';
    title: string;
    description: string;
    moralityDelta: number;
    popDelta: number;
  } {
    return rollPostMatchMoment(this);
  },

  applyMatchVictory(
    this: GameStateManager,
    match: MatchDef,
    metrics: {
      totalTurns: number;
      totalMoves: number;
      crowdHype: number;
      remainingHpRatio: number;
      eliminations?: number;
      participatedIds?: string[];
      koPlayerIds?: string[];
      pinSavedIds?: string[];
      cheatedInMatch?: boolean;
      byDisqualification?: boolean;
      byCountout?: boolean;
      stars?: number;
    }
  ): {
    levelUps: string[];
    cashEarned: number;
    xpEarned: number;
    popSummary: MatchPopularitySummary;
  } {
    settleGrudges(this.data, match.rivals);
    return applyMatchVictory(this, match, metrics);
  },

  applyMatchDefeat(
    this: GameStateManager,
    match: MatchDef,
    opts: { byDisqualification?: boolean; byCountout?: boolean } = {}
  ): DefeatStakesSummary {
    settleGrudges(this.data, match.rivals);
    return applyMatchDefeat(this, match, opts);
  },

  getNextObjectiveText(this: GameStateManager): string {
    return getNextObjectiveText(this);
  },

  getScore(this: GameStateManager): number {
    return getScore(this);
  },
};
