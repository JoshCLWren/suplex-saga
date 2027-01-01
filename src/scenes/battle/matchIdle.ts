import type Phaser from 'phaser';
import { EXHALE_TIRED, INHALE_TIRED, MATCH_IDLE_FRAMES } from '../three/matchIdlePose';
import { isStanding, POSE } from '../../systems/paperDoll';

const GUARD = [POSE.IDLE, POSE.BREATH, POSE.BREATH + 1, POSE.BREATH + 2, POSE.BREATH + 3, POSE.BREATH];
const TIRED = [POSE.EXHAUSTED, INHALE_TIRED, INHALE_TIRED, POSE.EXHAUSTED, EXHALE_TIRED, EXHALE_TIRED];
let motionPreference: MediaQueryList | undefined;

export function matchIdleFrame(now: number, index: number, freshness: number, reduced: boolean): number {
  const tired = freshness < 0.35;
  if (reduced) return tired ? POSE.EXHAUSTED : POSE.IDLE;
  const cycle = tired ? TIRED : GUARD;
  const step = tired ? 145 : 220;
  return cycle[Math.floor((now + index * 521) / step) % cycle.length];
}

/** Only trade upright support pictures. Never replace a walking, move, or recovery pose. */
export function breatheInGymMatch(man: Phaser.GameObjects.Sprite, now: number, index: number, freshness: number): void {
  if (!man.active || !man.visible) return;
  const current = Number(man.frame.name);
  if (!isStanding(current) && !MATCH_IDLE_FRAMES.includes(current)) return;
  motionPreference ??= typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : undefined;
  const want = matchIdleFrame(now, index, freshness, motionPreference?.matches ?? false);
  if (current !== want && man.texture.has(String(want))) man.setFrame(want);
}
