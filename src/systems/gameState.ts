// The `gameState` singleton: the data it keeps. Its methods are grouped by domain in `state/api/`.
import type { MatchDef, SaveData } from '../types';
import { createDefaultSave } from './state/defaults';
import { savesApi } from './state/api/saves';
import { rosterApi } from './state/api/roster';
import { trainingApi } from './state/api/training';
import { promisesApi } from './state/api/promises';
import { shopApi } from './state/api/shop';
import { leagueApi } from './state/api/league';
import { bookingApi } from './state/api/booking';
import { conductApi } from './state/api/conduct';
import { jailApi } from './state/api/jail';
import { resultsApi } from './state/api/results';

export {
  TITLE_BRIBE_COST,
  TITLE_POPULARITY_REQ,
  buildWrestlerState,
  pickDojoScouts,
  renameOldStables,
  createDefaultSave,
  xpForNextLevel,
} from './state/defaults';
export type { RankingEntry, MatchPopularitySummary, DefeatStakesSummary } from './state/defaults';

/** A group of methods as callers see them: `this` is the manager, or whatever part of it a domain function holds. */
type Methods<T> = { [K in keyof T]: OmitThisParameter<T[K]> };

// Declared apart from the class, so TypeScript knows the methods added to its prototype below
export interface GameStateManager
  extends
    Methods<typeof savesApi>,
    Methods<typeof rosterApi>,
    Methods<typeof trainingApi>,
    Methods<typeof promisesApi>,
    Methods<typeof shopApi>,
    Methods<typeof leagueApi>,
    Methods<typeof bookingApi>,
    Methods<typeof conductApi>,
    Methods<typeof jailApi>,
    Methods<typeof resultsApi> {}

export class GameStateManager {
  data: SaveData = createDefaultSave();
  hasExistingSave = false;
  activeMatchId: string | null = null;
  pendingMatch: MatchDef | null = null;
  lastBookingError: string | null = null;
  screen: 'title' | 'draft' | 'playing' | 'battle' | 'gameover' = 'title';
  unsubAutoSave: (() => void) | null = null;
}

Object.assign(
  GameStateManager.prototype,
  savesApi,
  rosterApi,
  trainingApi,
  promisesApi,
  shopApi,
  leagueApi,
  bookingApi,
  conductApi,
  jailApi,
  resultsApi
);

export const gameState = new GameStateManager();
