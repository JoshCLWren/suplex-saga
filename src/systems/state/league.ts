// Rankings, title holders, title shots and the news.
import type { RivalStable, TitleShotRoute, TitleTier } from '../../types';
import { getBeltHolderStable } from '../championships';
import { simulateRivalStableMatch } from '../worldSimulation';
import { TITLE_BRIBE_COST, TITLE_POPULARITY_REQ, type RankingEntry } from './defaults';
import type { GameStateManager } from '../gameState';

/** All this module may touch of the game state. */
export type LeagueState = Pick<GameStateManager, 'bookTitleShot' | 'data' | 'getRankings' | 'pushNews' | 'saveNow'>;

export function getRankings(gs: LeagueState): RankingEntry[] {
  const playerTitles: TitleTier[] = (['singles', 'tag', 'trios'] as TitleTier[]).filter((t) => gs.data.titles[t]);
  const list: RankingEntry[] = [
    {
      id: 'player',
      name: gs.data.stableName,
      isPlayer: true,
      rank: 1,
      rankPoints: gs.data.playerRankPoints,
      wins: gs.data.wins,
      losses: gs.data.losses,
      titlesHeld: playerTitles,
      memberIds: [...gs.data.rosterIds],
      managerId: gs.data.activeManagerId,
      accentColor: '#ffd447',
    },
    ...gs.data.rivalStables.map((s) => ({
      id: s.id,
      name: s.name,
      isPlayer: false,
      rank: 1,
      rankPoints: s.rankPoints,
      wins: s.wins,
      losses: s.losses,
      titlesHeld: s.titlesHeld,
      memberIds: [...s.memberIds],
      managerId: s.managerId ?? null,
      accentColor: s.accentColor,
    })),
  ];

  list.sort((a, b) => b.rankPoints - a.rankPoints);
  list.forEach((entry, idx) => {
    entry.rank = idx + 1;
  });
  return list;
}

export function getPlayerRank(gs: LeagueState): number {
  return gs.getRankings().find((e) => e.isPlayer)?.rank ?? 7;
}

export function getTitleHolder(
  gs: LeagueState,
  tier: TitleTier
): { isPlayer: boolean; name: string; stable?: RivalStable; holderIds: string[] } {
  return getBeltHolderStable(gs.data, tier);
}

export function simulateOverworldRivalClash(gs: LeagueState): string {
  // The gym advances its own deterministic rival round on player settlement only;
  // the general world clock must not book additional matches or drama.
  if (gs.data.gym) return '';
  const result = simulateRivalStableMatch(gs.data);
  if (!result) return '';
  // Only report actual simulated consequences in news feed
  gs.pushNews(result.headline);
  void gs.saveNow();
  return result.headline;
}

export function pushNews(gs: LeagueState, msg: string): void {
  gs.data.recentNews = [msg, ...gs.data.recentNews].slice(0, 6);
}

export function bribePromoterForTitleShot(gs: LeagueState, tier: TitleTier): { ok: boolean; reason?: string } {
  if (gs.data.titleShots[tier]) return { ok: false, reason: 'Title shot already booked!' };
  const cost = TITLE_BRIBE_COST[tier];
  if (gs.data.cash < cost) return { ok: false, reason: `Needs $${cost}` };
  gs.data.cash -= cost;
  gs.bookTitleShot(tier, 'bribe');
  gs.pushNews(`PROMOTER BRIBED ($${cost})! ${tier.toUpperCase()} Title Shot booked!`);
  void gs.saveNow();
  return { ok: true };
}

export function bookTitleShot(gs: LeagueState, tier: TitleTier, route: TitleShotRoute): void {
  gs.data.titleShots[tier] = true;
  gs.data.titleShotRoutes = { ...gs.data.titleShotRoutes, [tier]: route };
}

export function checkPopularityTitleShots(gs: LeagueState): TitleTier[] {
  if (gs.data.gym) return [];
  const unlocked: TitleTier[] = [];
  (['singles', 'tag', 'trios'] as TitleTier[]).forEach((tier) => {
    if (!gs.data.titles[tier] && !gs.data.titleShots[tier] && gs.data.popularity >= TITLE_POPULARITY_REQ[tier]) {
      gs.bookTitleShot(tier, 'popularity');
      unlocked.push(tier);
      gs.pushNews(`POPULARITY MILESTONE! Earned a FREE ${tier.toUpperCase()} Title Shot!`);
    }
  });
  return unlocked;
}
