import { roadChallenger } from '../../roadDebut';
// The results methods of `gameState`. Each hands over to `state/results.ts`.
import type { MatchDef } from '../../../types';
import { settleGrudges } from '../../feud';
import { settleShark } from '../../loanShark';
import type { MatchPopularitySummary, DefeatStakesSummary } from '../defaults';
import { rollPostMatchMoment, applyMatchVictory, applyMatchDefeat, getNextObjectiveText, getScore } from '../results';
import type { GameStateManager } from '../../gameState';

export const resultsApi = {
  rollPostMatchMoment(
    this: GameStateManager,
    openingRespect = false
  ): {
    kind: 'celebration' | 'humiliation';
    title: string;
    description: string;
    moralityDelta: number;
    popDelta: number;
  } {
    return rollPostMatchMoment(this, openingRespect);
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
    gymChapterCompleted?: boolean;
  } {
    if (
      match.roadDebut &&
      (this.data.gymSimulatedAfterMatchIds?.includes(match.id) ||
        roadChallenger(this.data)?.stable !== match.rivalStableId)
    )
      return {
        levelUps: [],
        cashEarned: 0,
        xpEarned: 0,
        popSummary: {
          popularityGain: 0,
          turnToMoveRatio: 0,
          decisivenessScore: 0,
          ratingLabel: 'Already settled',
          stars: 0,
          unlockedTitleShots: [],
          championBonusCash: 0,
        },
      };
    settleGrudges(this.data, match.rivals);
    const summary = applyMatchVictory(this, match, metrics);
    settleShark(this, match, true);
    return summary;
  },

  applyMatchDefeat(
    this: GameStateManager,
    match: MatchDef,
    opts: { byDisqualification?: boolean; byCountout?: boolean } = {}
  ): DefeatStakesSummary {
    if (
      match.roadDebut &&
      (this.data.gymSimulatedAfterMatchIds?.includes(match.id) ||
        roadChallenger(this.data)?.stable !== match.rivalStableId)
    )
      return { cashLost: 0, departedWrestlerName: null, poachedNames: [] };
    settleGrudges(this.data, match.rivals);
    const stakes = applyMatchDefeat(this, match, opts);
    settleShark(this, match, false);
    return stakes;
  },

  getNextObjectiveText(this: GameStateManager): string {
    return getNextObjectiveText(this);
  },

  getScore(this: GameStateManager): number {
    return getScore(this);
  },
};
