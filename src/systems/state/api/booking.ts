import { lockRoadCard } from '../../roadDebut';
// The booking methods of `gameState`. Each hands over to `state/booking.ts`.
import type { AreaMatchType, MatchDef, MatchFormat, RivalStable, TitleTier } from '../../../types';
import {
  getAvailableMembersForStable,
  createRandomMatchForStable,
  createTitleMatch,
  createGauntlet,
  createRoyal,
  createDoubleCrossMatch,
  createSteelCageMatch,
  createHardcoreMatch,
  createEliminationMatch,
  createHandicapMatch,
  createJailbreakRiot,
  createAreaMatch,
  createMatchAgainstWrestler,
} from '../booking';
import type { GameStateManager } from '../../gameState';

export const bookingApi = {
  getAvailableMembersForStable(this: GameStateManager, stable: RivalStable): string[] {
    return getAvailableMembersForStable(this, stable);
  },

  createRandomMatchForStable(this: GameStateManager, stableId: string, forcedFormat?: MatchFormat): MatchDef | null {
    return createRandomMatchForStable(this, stableId, forcedFormat);
  },

  createRoadDebut(this: GameStateManager, fighter: string, stable: string): MatchDef | null {
    const match = createMatchAgainstWrestler(this, fighter, stable, { forcedFormat: '1v1', roadDebut: true });
    if (match) {
      lockRoadCard(this.data);
      void this.saveNow();
    }
    return match;
  },

  createTitleMatch(this: GameStateManager, tier: TitleTier): MatchDef | null {
    return createTitleMatch(this, tier);
  },

  createGauntlet(this: GameStateManager): MatchDef {
    return createGauntlet(this);
  },

  createRoyal(this: GameStateManager): MatchDef {
    return createRoyal(this);
  },

  createDoubleCrossMatch(this: GameStateManager, turncoatId: string): MatchDef | null {
    return createDoubleCrossMatch(this, turncoatId);
  },

  createSteelCageMatch(this: GameStateManager): MatchDef | null {
    return createSteelCageMatch(this);
  },

  createHardcoreMatch(this: GameStateManager): MatchDef | null {
    return createHardcoreMatch(this);
  },

  createEliminationMatch(this: GameStateManager): MatchDef | null {
    return createEliminationMatch(this);
  },

  createHandicapMatch(this: GameStateManager, mode: 'handicap_1v2' | 'handicap_2v3'): MatchDef | null {
    return createHandicapMatch(this, mode);
  },

  createJailbreakRiot(this: GameStateManager, targetId?: string, isStablemate = false): MatchDef {
    return createJailbreakRiot(this, targetId, isStablemate);
  },

  createAreaMatch(
    this: GameStateManager,
    areaMatchType: AreaMatchType,
    opponentId: string,
    opts: { isJailBreak?: boolean; stableId?: string | null } = {}
  ): MatchDef {
    return createAreaMatch(this, areaMatchType, opponentId, opts);
  },

  createMatchAgainstWrestler(
    this: GameStateManager,
    wrestlerId: string,
    stableId: string | null,
    opts: { recruitOnWin?: boolean; forcedFormat?: MatchFormat } = {}
  ): MatchDef | null {
    return createMatchAgainstWrestler(this, wrestlerId, stableId, opts);
  },
};
