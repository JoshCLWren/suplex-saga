// The wrestlers and stables the player does not control. The work is in `world/`; import from here.
export { buildAuthoritativeWrestlerState, ensureAll64WrestlersInitialized } from './world/wrestlers';
export {
  xpForLevel,
  getWrestlerMoralityProfile,
  adjustWrestlerMorality,
  evaluateNpcDecision,
  grantWrestlerXp,
} from './world/character';
export {
  getFibonacciMinutes,
  getFaceSentenceReductionPct,
  imprisonWrestler,
  resolveJailEscapePromises,
  resolveProtectTeammatePromises,
  releaseWrestlerFromJail,
  tickAllJailSentences,
} from './world/jail';
export {
  applyDefeatLoyaltyLoss,
  betrayalDefectors,
  betrayalRecruit,
  betrayalDestination,
  resolveBetrayalDefeat,
  resolveBetrayalVictory,
} from './world/betrayal';
export { simulateRivalStableMatch } from './world/rivalMatches';
export { evaluatePromisesAfterMatch, pickCompetingAmbushCandidate } from './world/promises';
export type { PromiseMatchContext, AmbushCandidate } from './world/promises';
