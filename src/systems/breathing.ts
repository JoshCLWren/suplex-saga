import type Phaser from 'phaser';
import { isStanding, POSE } from './paperDoll';

export interface Spent {
  hp: number;
  maxHp: number;
  sta: number;
  maxSta: number;
}

/** How fresh he is: the lower of his health and stamina, 0 to 1. */
export const condition = (u: Spent): number => Math.min(u.hp / Math.max(1, u.maxHp), u.sta / Math.max(1, u.maxSta));

/** The painted breath: out, in, deep, in. The fourth painting draws his feet in, so it is left out. */
const BREATH = [0, 1, 2, 1] as const;

/**
 * How a man standing by moves, by how spent he is (owner, December 26: constant heaving looked winded, standing
 * dead still looked stiff). Fresh, he shifts his weight now and then; tiring, he breathes every few seconds;
 * spent, he heaves without stopping. `every` is how often a breath starts, `step` how long each picture holds.
 */
export const IDLE_PACE = [
  { below: 0.35, every: 0, step: 300 },
  { below: 0.65, every: 1500, step: 340 },
  { below: Infinity, every: 2400, step: 380 },
] as const;

/** The frame for a man standing by at `now`. `phase` keeps two men from moving as one. */
export function idleFrame(now: number, phase: number, fresh: number): number {
  const pace = IDLE_PACE.find((p) => fresh < p.below)!;
  const t = now + phase * 997;
  if (pace.every === 0) return POSE.BREATH + BREATH[Math.floor(t / pace.step) % BREATH.length];
  const into = t % pace.every;
  const n = Math.floor(into / pace.step);
  return n < BREATH.length ? POSE.BREATH + BREATH[n] : POSE.IDLE;
}

/** A man standing by moves as `idleFrame` says; anything else he is doing is left alone. */
export function breathe(man: Phaser.GameObjects.Sprite, now: number, phase: number, fresh = 1): void {
  if (!man.active || !man.visible) return;
  const frame = Number(man.frame.name);
  if (!isStanding(frame)) return;
  const want = idleFrame(now, phase, fresh);
  if (frame !== want) man.setFrame(want);
}
