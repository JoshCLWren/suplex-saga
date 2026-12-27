import type { SaveData, TitleTier } from '../types';
import { TITLE_BRIBE_COST, TITLE_POPULARITY_REQ } from './gameState';

/** The lines on a belt's card: how to earn the shot and how far along, or how it was earned. */
export function titleShotLines(data: SaveData, tier: TitleTier): string[] {
  if (data.titles[tier]) return ['You hold this belt. Defend it to keep it.'];

  const needed = TITLE_POPULARITY_REQ[tier];
  const cost = TITLE_BRIBE_COST[tier];
  if (data.titleShots[tier]) {
    const route = data.titleShotRoutes[tier];
    if (route === 'popularity') return [`Shot earned with popularity (${needed} reached).`];
    if (route === 'bribe') return [`Shot bought from the promoter for $${cost}.`];
    if (route === 'gauntlet') return ['Shot won in the 20-man gauntlet.'];
    return ['Your shot is booked.'];
  }

  const toGo = Math.max(0, needed - data.popularity);
  const short = Math.max(0, cost - data.cash);
  return [
    toGo
      ? `Free shot at ${needed} popularity: you have ${data.popularity}, ${toGo} to go.`
      : 'You have the popularity. Win a match to book the shot.',
    `Or bribe the promoter $${cost}: you have $${data.cash}${short ? `, $${short} short` : ''}.`,
  ];
}
