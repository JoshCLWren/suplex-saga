import { gymCareerProfile } from '../data/gymProfiles';
import { gymLadder } from './gymLadder';
import { makeGymCareer } from './state/firstGym';
import type { GameStateManager } from './gameState';

export function prepareIndiePlaytest(gs: GameStateManager) {
  // Only a disposable, clean career. No synthetic cash/XP or changes to an existing save.
  gs.data = makeGymCareer(gymCareerProfile('kojiro-sakamoto'), 'Local hall playtest');
  const ladder = gymLadder(gs.data);
  gs.data.gymDefeatedStableIds = ladder.challengers.map((r) => r.stable);
  const rival = ladder.challengers.find((r) => r.model === 'darnell-broadus');
  if (!rival || rival.stable === ladder.champion?.stable) throw Error('Missing hall playtest contender');
  gs.data.roadDebut = { stable: rival.stable, won: false };
  const match = gs.createRoadDebut(rival.id, rival.stable);
  if (!match) throw Error('Hall playtest booking declined');
  return match;
}
