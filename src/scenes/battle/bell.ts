// Rings the bell only after this match's unit sheets are ready, and never for a match that has ended.
import { whenWrestlerTexturesReady } from '../../systems/characterRenderer';
import { sound } from '../../systems/audio';
import type { BattleUISnapshot } from './types';

export interface BellBout {
  match: unknown;
  matchToken: object;
  phase: BattleUISnapshot['phase'];
  scene: { isActive(): boolean };
  time: { delayedCall(ms: number, callback: () => void): unknown };
  watcher?: { texture: { key: string } };
  players: Array<{ spriteKey: string }>;
  rivals: Array<{ spriteKey: string }>;
  emitSnapshot(): void;
  startTurns(): void;
  cancelBellWait?: () => void;
}

export function matchStillCurrent(
  bout: Pick<BellBout, 'match' | 'matchToken' | 'scene'>,
  match: unknown,
  token: object
): boolean {
  return bout.match === match && bout.matchToken === token && bout.scene.isActive();
}

export function ringBellWhenReady(bout: BellBout): void {
  if (bout.phase !== 'intro') return;
  bout.phase = 'animating';
  const match = bout.match;
  const token = bout.matchToken;
  const keys = [...bout.players, ...bout.rivals].map((u) => u.spriteKey);
  if (bout.watcher) keys.push(bout.watcher.texture.key);
  bout.cancelBellWait?.();
  bout.cancelBellWait = whenWrestlerTexturesReady(keys, () => {
    if (!matchStillCurrent(bout, match, token) || bout.phase !== 'animating') return;
    sound.playSfx('sfx_bell');
    bout.emitSnapshot();
    bout.time.delayedCall(350, () => {
      if (!matchStillCurrent(bout, match, token)) return;
      bout.startTurns();
    });
  });
}
