// The roster methods of `gameState`. Each hands over to `state/roster.ts`.
import type {
  InventoryState,
  OverworldRoomId,
  RevengePact,
  WrestlerAppearance,
  WrestlerPromise,
  WrestlerState,
} from '../../../types';
import {
  getLeadWrestler,
  getWrestler,
  getActiveRoster,
  getAllRoster,
  isWrestlerJailed,
  getAverageLevel,
  healAllFull,
  canRecruit,
  recruitWrestler,
  recruitWrestlerWithCondition,
  dismissWrestler,
  swapRosterOrder,
  saveCustomAppearance,
  inStableGear,
  isWrestlerChampion,
  setCurrentRoom,
} from '../roster';
import type { GameStateManager } from '../../gameState';

export const rosterApi = {
  getLeadWrestler(this: GameStateManager): WrestlerState {
    return getLeadWrestler(this);
  },

  getWrestler(this: GameStateManager, id: string): WrestlerState | undefined {
    return getWrestler(this, id);
  },

  getActiveRoster(this: GameStateManager): WrestlerState[] {
    return getActiveRoster(this);
  },

  getAllRoster(this: GameStateManager): WrestlerState[] {
    return getAllRoster(this);
  },

  isWrestlerJailed(this: GameStateManager, id: string): boolean {
    return isWrestlerJailed(this, id);
  },

  getAverageLevel(this: GameStateManager): number {
    return getAverageLevel(this);
  },

  healAllFull(this: GameStateManager): void {
    healAllFull(this);
  },

  canRecruit(this: GameStateManager, id: string): { ok: boolean; reason?: string } {
    return canRecruit(this, id);
  },

  recruitWrestler(this: GameStateManager, id: string): boolean {
    return recruitWrestler(this, id);
  },

  recruitWrestlerWithCondition(
    this: GameStateManager,
    id: string,
    opts: {
      costCash?: number;
      consumeItem?: keyof InventoryState;
      revengePact?: RevengePact | null;
      promise?: WrestlerPromise | null;
      initialLoyalty?: number;
    } = {}
  ): boolean {
    return recruitWrestlerWithCondition(this, id, opts);
  },

  dismissWrestler(
    this: GameStateManager,
    id: string,
    reason = 'Released from stable',
    opts: { byPlayer?: boolean } = {}
  ): boolean {
    return dismissWrestler(this, id, reason, opts);
  },

  swapRosterOrder(this: GameStateManager, idxA: number, idxB: number): void {
    swapRosterOrder(this, idxA, idxB);
  },

  saveCustomAppearance(this: GameStateManager, wrestlerId: string, appearance: WrestlerAppearance): void {
    saveCustomAppearance(this, wrestlerId, appearance);
  },

  /** A stable dresses alike: yours like its captain or in the bought scheme, a rival's in its own colour. */
  inStableGear(this: GameStateManager, wrestlerId: string, appearance: WrestlerAppearance): WrestlerAppearance {
    return inStableGear(this, wrestlerId, appearance);
  },

  /** Returns true if a given wrestler currently holds a physical championship belt. */
  isWrestlerChampion(this: GameStateManager, wrestlerId: string): boolean {
    return isWrestlerChampion(this, wrestlerId);
  },

  setCurrentRoom(this: GameStateManager, room: OverworldRoomId): void {
    setCurrentRoom(this, room);
  },
};
