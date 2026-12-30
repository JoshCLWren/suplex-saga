// The saves methods of `gameState`. Each hands over to `state/saves.ts`.
import { hydrate, hydrateGym, startAutoSave, startDraftedGame, startGymCareer, resetNewGame, saveNow } from '../saves';
import type { GameStateManager } from '../../gameState';

export const savesApi = {
  hydrate(this: GameStateManager): Promise<boolean> {
    return hydrate(this);
  },

  hydrateGym(this: GameStateManager): Promise<boolean> {
    return hydrateGym(this);
  },
  startGymCareer(this: GameStateManager, starterId: string, stableName: string): Promise<void> {
    return startGymCareer(this, starterId, stableName);
  },
  startAutoSave(this: GameStateManager): void {
    startAutoSave(this);
  },

  startDraftedGame(this: GameStateManager, starterId: string, stableName: string): Promise<void> {
    return startDraftedGame(this, starterId, stableName);
  },

  resetNewGame(this: GameStateManager): Promise<void> {
    return resetNewGame(this);
  },

  saveNow(this: GameStateManager): Promise<void> {
    return saveNow(this);
  },
};
