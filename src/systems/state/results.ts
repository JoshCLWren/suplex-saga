// What a finished match pays or costs, and what to aim for next. The work is in the files named below.
import type { GameStateManager } from '../gameState';

/** All this module may touch of the game state. */
export type ResultsState = Pick<
  GameStateManager,
  | 'adjustMorality'
  | 'bookTitleShot'
  | 'checkPopularityTitleShots'
  | 'data'
  | 'dismissWrestler'
  | 'getActiveRevengePactBlockingTarget'
  | 'getRuleBreakerPayoutMultiplier'
  | 'healAllFull'
  | 'imprisonPlayer'
  | 'isWrestlerJailed'
  | 'pushNews'
  | 'recordGoalProgress'
  | 'recruitWrestlerWithCondition'
  | 'saveNow'
  | 'simulateOverworldRivalClash'
>;

export { rollPostMatchMoment } from './postMatch';
export { applyMatchVictory } from './victory';
export { applyMatchDefeat } from './defeat';
export { getNextObjectiveText, getScore } from './objectives';
