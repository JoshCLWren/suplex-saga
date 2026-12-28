// The promises methods of `gameState`. Each hands over to `state/promises.ts`.
import type { OverworldRoomId, RovingAltercation, WrestlerPromise, WrestlerPromiseType } from '../../../types';
import {
  getActiveRevengePactBlockingTarget,
  getProtectTeammatePromisesForTarget,
  canTriggerPendingDoubleCross,
  declineDoubleCross,
  buildRovingAltercation,
  refreshDojoScouts,
  resolveInfighting,
  addPromiseToWrestler,
  buildRoomEncounter,
  buildPromiseOffer,
} from '../promises';
import type { GameStateManager } from '../../gameState';

export const promisesApi = {
  getActiveRevengePactBlockingTarget(
    this: GameStateManager,
    targetId: string
  ): {
    requesterId: string;
    requesterName: string;
    targetName: string;
    reason: string;
  } | null {
    return getActiveRevengePactBlockingTarget(this, targetId);
  },

  getProtectTeammatePromisesForTarget(
    this: GameStateManager,
    targetId: string
  ): Array<{
    requesterId: string;
    requesterName: string;
    targetName: string;
  }> {
    return getProtectTeammatePromisesForTarget(this, targetId);
  },

  canTriggerPendingDoubleCross(this: GameStateManager): boolean {
    return canTriggerPendingDoubleCross(this);
  },

  declineDoubleCross(this: GameStateManager): string | null {
    return declineDoubleCross(this);
  },

  buildRovingAltercation(this: GameStateManager, wrestlerId: string, stableId: string | null): RovingAltercation {
    return buildRovingAltercation(this, wrestlerId, stableId);
  },

  refreshDojoScouts(this: GameStateManager): void {
    refreshDojoScouts(this);
  },

  resolveInfighting(
    this: GameStateManager,
    fighterAId: string,
    fighterBId: string,
    choice: 'break_up' | 'reconcile' | 'side_a' | 'side_b' | 'let_fight' | 'expel_a' | 'expel_b'
  ): string {
    return resolveInfighting(this, fighterAId, fighterBId, choice);
  },

  addPromiseToWrestler(
    this: GameStateManager,
    wrestlerId: string,
    promise: Omit<WrestlerPromise, 'id' | 'requesterId'>
  ): WrestlerPromise | null {
    return addPromiseToWrestler(this, wrestlerId, promise);
  },

  buildRoomEncounter(
    this: GameStateManager,
    wrestlerId: string,
    stableId: string | null,
    roomId: OverworldRoomId,
    opts: { isFan?: boolean; isJailed?: boolean } = {}
  ): RovingAltercation {
    return buildRoomEncounter(this, wrestlerId, stableId, roomId, opts);
  },

  buildPromiseOffer(
    this: GameStateManager,
    wrestlerId: string,
    stableId: string | null,
    preferredType?: WrestlerPromiseType
  ): Omit<WrestlerPromise, 'id' | 'requesterId'> {
    return buildPromiseOffer(this, wrestlerId, stableId, preferredType);
  },
};
