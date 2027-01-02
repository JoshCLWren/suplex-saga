import type { currentBattleDebug } from '../scenes/stage/battleDebug';
// The handle on `window.game` that playtest scripts drive.
import type { OverworldRoomId } from './places';

export interface GameHandle {
  state: {
    screen: 'title' | 'draft' | 'playing' | 'battle' | 'gameover';
    score: number;
    lives: number;
    cash: number;
    wins: number;
    popularity: number;
    rosterCount: number;
    champion: boolean;
    activeMatchId: string | null;
    currentRoom: OverworldRoomId;
    player: { x: number; y: number };
  };
  battleDebug?(): ReturnType<typeof currentBattleDebug>;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startMatch?(matchId: string): void;
  goToRoom?(room: OverworldRoomId): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
