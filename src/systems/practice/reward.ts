import type { SaveData } from '../../types';
import type { GameStateManager } from '../gameState';
import { gymMatchCount, canRunGymDrill } from '../gymDrills';
import { grantWrestlerXp } from '../world/character';
import type { PracticeChallenge, PracticeProgress } from './challenge';

// Practice victory replaces the old drill's maximum result, not a new progression economy.
export const PRACTICE_REWARD = Object.freeze({ xp: 14, stamina: 6 });
export interface PracticeTicket {
  readonly data: SaveData;
  readonly heroId: string;
  readonly interval: number;
  readonly challengeId: string;
}
export const practiceMatchId = (challengeId: string, interval: number) => 'practice_' + challengeId + '_' + interval;
type RewardState = Pick<
  GameStateManager,
  'data' | 'screen' | 'activeMatchId' | 'isWrestlerJailed' | 'recordGoalProgress' | 'saveNow'
>;
const validScreen = (gs: RewardState, challengeId: string, interval: number) =>
  gs.screen === 'playing' || (gs.screen === 'battle' && gs.activeMatchId === practiceMatchId(challengeId, interval));
export function practiceTicket(
  gs: RewardState,
  heroId: string,
  challenge: PracticeChallenge
): PracticeTicket | undefined {
  if (
    !validScreen(gs, challenge.id, gymMatchCount(gs.data)) ||
    !canRunGymDrill(gs.data, heroId) ||
    gs.isWrestlerJailed(heroId)
  )
    return;
  return {
    data: gs.data,
    heroId,
    interval: gymMatchCount(gs.data),
    challengeId: challenge.id,
  };
}
/** No reservation at entry: failure/abandon is retryable. Success cannot be replayed or settled after a new booking interval. */
export function awardPractice(gs: RewardState, ticket: PracticeTicket, progress: PracticeProgress) {
  const { heroId, interval, challengeId } = ticket;
  if (
    progress.outcome !== 'success' ||
    progress.challengeId !== challengeId ||
    gs.data !== ticket.data ||
    !validScreen(gs, challengeId, interval) ||
    interval !== gymMatchCount(gs.data) ||
    !canRunGymDrill(gs.data, heroId) ||
    gs.isWrestlerJailed(heroId)
  )
    return;
  const { xp, stamina } = PRACTICE_REWARD;
  gs.data.gymDrillAtMatch = interval;
  gs.data.gymConditioning = { match: interval, stamina };
  const leveled = grantWrestlerXp(gs.data.wrestlers[heroId], xp);
  gs.data.trainingCount += 1;
  gs.recordGoalProgress('train_sets', 1);
  void gs.saveNow();
  return { xp, stamina, leveled, cashEarned: 0 };
}
