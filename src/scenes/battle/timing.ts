// Promises over the scene clock: waiting, tweening and walking somewhere.
import Phaser from 'phaser';
import { walkTo, type WalkProjection } from '../RoyalBrawl';
import type { BattleScene } from '../BattleScene';

/** All this module may touch of the scene. */
export type TimingBout = Pick<BattleScene, 'phaserScene' | 'time' | 'tweens'>;

/** Resolves once he has walked there. */
export function walk(
  bout: TimingBout,
  u: Parameters<typeof walkTo>[1],
  x: number,
  y: number,
  maxMs?: number,
  run = false,
  project?: WalkProjection
): Promise<void> {
  return new Promise((done) => {
    walkTo(bout.phaserScene, u, x, y, { maxMs, run, project, arrived: () => done() });
    if (!u.sprite) done();
  });
}

export function tween(bout: TimingBout, config: Phaser.Types.Tweens.TweenBuilderConfig): Promise<void> {
  return new Promise((resolve) => {
    bout.tweens.add({ ...config, onComplete: () => resolve() });
  });
}

export function wait(bout: TimingBout, ms: number): Promise<void> {
  return new Promise((resolve) => {
    bout.time.delayedCall(ms, () => resolve());
  });
}
