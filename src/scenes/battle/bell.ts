// Rings the bell only after this match's unit sheets are ready, and never for a match that has ended.
import { whenWrestlerTexturesReady } from '../../systems/characterRenderer';
import { sound } from '../../systems/audio';
import { gameState } from '../../systems/gameState';
import type { BattleUISnapshot } from './types';

export interface BellBout {
  match: unknown;
  matchToken: object;
  phase: BattleUISnapshot['phase'];
  scene: { isActive(): boolean };
  time: { delayedCall(ms: number, callback: () => void): unknown };
  watcher?: { texture: { key: string } };
  players: Array<{ spriteKey: string; name?: string }>;
  rivals: Array<{ spriteKey: string; name?: string }>;
  emitSnapshot(): void;
  startTurns(): void;
  cancelBellWait?: () => void;
  loadingFighters?: boolean;
  matchStarting: boolean;
  logText?: string;
  returnToDojo?: () => void;
}

export function matchStillCurrent(
  bout: Pick<BellBout, 'match' | 'matchToken' | 'scene'>,
  match: unknown,
  token: object
): boolean {
  return bout.match === match && bout.matchToken === token && bout.scene.isActive();
}

const MATCH_START_MS = 800;

export function ringBellWhenReady(bout: BellBout, acknowledge?: () => Promise<boolean>): void {
  if (bout.phase !== 'intro') return;
  bout.phase = 'animating';
  const match = bout.match;
  const token = bout.matchToken;
  const keys = [...bout.players, ...bout.rivals].map((u) => u.spriteKey);
  if (bout.watcher) keys.push(bout.watcher.texture.key);
  bout.cancelBellWait?.();
  if (gameState.data.gym && bout.loadingFighters !== undefined) {
    bout.loadingFighters = true;
    bout.logText = 'Preparing the two 3D fighters…';
    bout.emitSnapshot();
  }
  const current = () => matchStillCurrent(bout, match, token) && bout.phase === 'animating' && !bout.matchStarting;
  bout.cancelBellWait = whenWrestlerTexturesReady(
    keys,
    () => {
      if (!current()) return;
      if (bout.loadingFighters !== undefined) bout.loadingFighters = false;
      const ring = () => {
        if (!current()) return;
        bout.matchStarting = true;
        bout.logText = 'The bell has rung.';
        sound.playSfx('sfx_bell');
        bout.emitSnapshot();
        bout.time.delayedCall(MATCH_START_MS, () => {
          if (!matchStillCurrent(bout, match, token) || bout.phase !== 'animating' || !bout.matchStarting) return;
          bout.matchStarting = false;
          bout.emitSnapshot();
          bout.startTurns();
        });
      };
      if (acknowledge) {
        bout.logText = 'Before the bell…';
        bout.emitSnapshot();
        void acknowledge().then(ring, ring);
      } else ring();
    },
    (key) => {
      if (!matchStillCurrent(bout, match, token) || bout.phase !== 'animating') return;
      const name = [...bout.players, ...bout.rivals].find((u) => u.spriteKey === key)?.name ?? 'wrestler';
      gameState.pushNews('Could not load ' + name + '. Book another match or retry.');
      bout.returnToDojo?.();
    }
  );
}
