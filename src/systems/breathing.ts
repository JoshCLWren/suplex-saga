import type Phaser from 'phaser';
import { isStanding, breathFrame } from './paperDoll';

/** A man standing by shifts his weight and breathes. `phase` keeps two men from moving as one. */
export function breathe(man: Phaser.GameObjects.Sprite, now: number, phase: number): void {
  if (man.active && man.visible && isStanding(Number(man.frame.name))) man.setFrame(breathFrame(now, phase));
}
