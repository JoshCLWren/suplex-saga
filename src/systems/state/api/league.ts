// The league methods of `gameState`. Each hands over to `state/league.ts`.
import type { RivalStable, TitleShotRoute, TitleTier } from '../../../types';
import type { RankingEntry } from '../defaults';
import {
  getRankings,
  getPlayerRank,
  getTitleHolder,
  simulateOverworldRivalClash,
  pushNews,
  bribePromoterForTitleShot,
  bookTitleShot,
  checkPopularityTitleShots,
} from '../league';
import type { GameStateManager } from '../../gameState';

export const leagueApi = {
  getRankings(this: GameStateManager): RankingEntry[] {
    return getRankings(this);
  },

  getPlayerRank(this: GameStateManager): number {
    return getPlayerRank(this);
  },

  getTitleHolder(
    this: GameStateManager,
    tier: TitleTier
  ): { isPlayer: boolean; name: string; stable?: RivalStable; holderIds: string[] } {
    return getTitleHolder(this, tier);
  },

  simulateOverworldRivalClash(this: GameStateManager): string {
    return simulateOverworldRivalClash(this);
  },

  pushNews(this: GameStateManager, msg: string): void {
    pushNews(this, msg);
  },

  bribePromoterForTitleShot(this: GameStateManager, tier: TitleTier): { ok: boolean; reason?: string } {
    return bribePromoterForTitleShot(this, tier);
  },

  bookTitleShot(this: GameStateManager, tier: TitleTier, route: TitleShotRoute): void {
    bookTitleShot(this, tier, route);
  },

  checkPopularityTitleShots(this: GameStateManager): TitleTier[] {
    return checkPopularityTitleShots(this);
  },
};
