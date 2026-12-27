// The jail methods of `gameState`. Each hands over to `state/jail.ts`.
import type { MatchDef, OverworldRoomId, JailSentenceState } from '../../../types';
import {
  getFibonacciSentenceMinutes,
  getMoralitySentenceReductionPct,
  imprisonWrestlerById,
  releaseWrestlerById,
  imprisonPlayer,
  signForGuard,
  mouthOffToGuard,
  tickJailSentence,
  interactWithCellmate,
  bribeCopsForRelease,
  createCopWrestlerMatch,
  createPrisonHitMatch,
  payOwnBail,
  bailOutStablemate,
  clearWantedWarrant,
  visitableInmateIds,
  payBailOnly,
  bailOutWrestler,
} from '../jail';
import type { GameStateManager } from '../../gameState';

export const jailApi = {
  getFibonacciSentenceMinutes(this: GameStateManager, offenseNumber: number): number {
    return getFibonacciSentenceMinutes(this, offenseNumber);
  },

  getMoralitySentenceReductionPct(this: GameStateManager, wrestlerId?: string): number {
    return getMoralitySentenceReductionPct(this, wrestlerId);
  },

  imprisonWrestlerById(this: GameStateManager, wrestlerId: string, reason: string): JailSentenceState | null {
    return imprisonWrestlerById(this, wrestlerId, reason);
  },

  releaseWrestlerById(this: GameStateManager, wrestlerId: string, dest: OverworldRoomId = 'streets'): void {
    releaseWrestlerById(this, wrestlerId, dest);
  },

  imprisonPlayer(this: GameStateManager, reason: string): JailSentenceState {
    return imprisonPlayer(this, reason);
  },

  /** An autograph for the man on the desk. False if he already has one. */
  signForGuard(this: GameStateManager): boolean {
    return signForGuard(this);
  },

  mouthOffToGuard(this: GameStateManager): boolean {
    return mouthOffToGuard(this);
  },

  tickJailSentence(this: GameStateManager, dtSeconds: number): boolean {
    return tickJailSentence(this, dtSeconds);
  },

  interactWithCellmate(
    this: GameStateManager,
    action: 'befriend' | 'antagonize'
  ): {
    affinity: number;
    status: 'neutral' | 'friend' | 'enemy';
    message: string;
  } {
    return interactWithCellmate(this, action);
  },

  bribeCopsForRelease(this: GameStateManager): { ok: boolean; cost: number; reason?: string } {
    return bribeCopsForRelease(this);
  },

  createCopWrestlerMatch(this: GameStateManager): MatchDef {
    return createCopWrestlerMatch(this);
  },

  createPrisonHitMatch(this: GameStateManager, targetWrestlerId?: string): MatchDef {
    return createPrisonHitMatch(this, targetWrestlerId);
  },

  payOwnBail(this: GameStateManager): { ok: boolean; paid: number; reason?: string } {
    return payOwnBail(this);
  },

  bailOutStablemate(this: GameStateManager, wrestlerId: string): { ok: boolean; reason?: string } {
    return bailOutStablemate(this, wrestlerId);
  },

  clearWantedWarrant(this: GameStateManager): { ok: boolean; reason?: string; cost?: number } {
    return clearWantedWarrant(this);
  },

  // The desk reaches everyone, even when the three painted cells are full.
  visitableInmateIds(this: GameStateManager): string[] {
    return visitableInmateIds(this);
  },

  payBailOnly(this: GameStateManager, id: string): { ok: boolean; reason?: string } {
    return payBailOnly(this, id);
  },

  bailOutWrestler(this: GameStateManager, wrestlerId: string, bailCost: number): { ok: boolean; reason?: string } {
    return bailOutWrestler(this, wrestlerId, bailCost);
  },
};
