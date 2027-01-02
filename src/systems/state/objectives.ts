import { roadCard } from '../roadDebut';
// What to aim for next, and the score so far.
import { INDIE_SINGLES_HALL } from '../../data/indieDebut';
import { WRESTLER_TEMPLATES } from '../../data/roster';
import { gymLadder } from '../gymLadder';
import type { TitleTier } from '../../types';
import type { ResultsState } from './results';

export function getNextObjectiveText(gs: ResultsState): string {
  if (gs.data.inJail) {
    return 'Pay bail or start a riot to get out';
  }
  if (gs.data.jailedRosterIds.length > 0) {
    const locked = gs.data.jailedRosterIds;
    const first = WRESTLER_TEMPLATES[locked[0]]?.name ?? 'Stablemate';
    return `Get ${locked.length > 1 ? `${locked.length} stablemates` : first} out of JAIL`;
  }
  if (gs.data.gym) {
    const ladder = gymLadder(gs.data);
    if (ladder.complete) {
      const card = roadCard(gs.data);
      if (!gs.data.roadDebut?.won)
        return 'Chapter 1 complete. Book your road debut at ' + INDIE_SINGLES_HALL + ', or rematch in the gym.';
      if (card?.next)
        return 'Chapter 2: defeat ' + WRESTLER_TEMPLATES[card.next.id].name + ' at ' + INDIE_SINGLES_HALL + '.';
      return 'Chapter 2 complete. You won the hall card. Further chapters are not yet open.';
    }
    if (ladder.next) return 'Defeat next challenger: ' + WRESTLER_TEMPLATES[ladder.next.id].name;
    return 'Choose a gym challenger when available.';
  }
  // Highlight urgent Revenge Pacts first so the player never forgets!
  for (let i = 1; i < gs.data.rosterIds.length; i++) {
    const w = gs.data.wrestlers[gs.data.rosterIds[i]];
    if (w?.revengePact) {
      return `Beat ${w.revengePact.targetStableName} (${w.revengePact.matchesLeft} matches left)`;
    }
  }
  if (gs.data.battleRoyalAvailable) {
    return '20-Man Gauntlet is open at the ring!';
  }
  const heldCount = (['singles', 'tag', 'trios'] as TitleTier[]).filter((t) => gs.data.titles[t]).length;
  if (heldCount === 3) {
    return 'Defend your three belts';
  }
  const nextShot = (['singles', 'tag', 'trios'] as TitleTier[]).find((t) => gs.data.titleShots[t]);
  if (nextShot) {
    return `${nextShot.toUpperCase()} title shot ready: tap MATCHES`;
  }
  if (gs.data.rosterIds.length < 2) {
    return 'Walk up to a wrestler, talk, recruit him';
  }
  return 'Win matches to earn a title shot';
}

export function getScore(gs: ResultsState): number {
  const belts = (['singles', 'tag', 'trios'] as TitleTier[]).filter((t) => gs.data.titles[t]).length;
  return (
    gs.data.wins * 500 +
    gs.data.trainingCount * 50 +
    gs.data.popularity * 15 +
    gs.data.rosterIds.length * 250 +
    belts * 1500
  );
}
