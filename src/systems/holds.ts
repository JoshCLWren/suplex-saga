import type { MoveSpec, Stance } from '../data/moves';

/**
 * A submission stays on until somebody ends it (owner, December 26). These are the odds and costs of each
 * thing the two men can do on their turns while it is locked.
 */

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Ratios of health and stamina left, 0 to 1. */
export interface Strength {
  hpRatio: number;
  staRatio: number;
}

/** Stamina each choice costs. The man in the hold can always try: with too little left he just spends it all. */
export const HOLD_COST = { wrench: 12, switch: 16, breakFree: 14, reverse: 24, ropes: 8 } as const;

export function breakFreeChance(victim: Strength, specialist: boolean): number {
  return clamp(0.12 + victim.staRatio * 0.35 + victim.hpRatio * 0.3 - (specialist ? 0.1 : 0), 0.08, 0.75);
}

/** Turning it round is harder than getting out, and needs stamina in the tank. */
export function reverseChance(victim: Strength, sta: number, specialist: boolean): number {
  if (sta < HOLD_COST.reverse) return 0;
  return clamp(0.05 + victim.staRatio * 0.2 + victim.hpRatio * 0.15 - (specialist ? 0.08 : 0), 0.04, 0.4);
}

/** Health one more turn of the hold takes. */
export function wrenchDamage(power: number, maxHp: number, specialist: boolean): number {
  return Math.round(maxHp * (0.07 + Math.min(power, 2.5) * 0.035) * (specialist ? 1.25 : 1));
}

export type Escape = 'tap' | 'ropes' | 'reverse' | 'break';

/** What a computer wrestler does while he is in one. */
export function escapeChoice(
  victim: Strength,
  sta: number,
  o: { tapOdds: number; ropes: boolean; roll: number }
): Escape {
  if (o.roll < o.tapOdds * 0.5) return 'tap';
  if (o.ropes && (victim.hpRatio < 0.35 || victim.staRatio < 0.35)) return 'ropes';
  if (sta >= HOLD_COST.reverse && o.roll > 0.75) return 'reverse';
  return 'break';
}

/** Free switches still need the stance the original hold will actually leave.
 * The one switch fee replaces the next move's ordinary prices. */
export function holdSwitchReason(current: MoveSpec, next: MoveSpec, stamina: number): string | null {
  if (next.group !== 'hold') return 'Switch to a submission hold';
  if (!next.rules.foe.includes(current.rules.leaves)) {
    const labels: Record<Stance, string> = {
      up: 'He must be standing',
      back: 'Get behind him first',
      down: 'He must be down',
      top: 'He must be on the top rope',
    };
    return labels[next.rules.foe[0]] ?? 'No valid release position';
  }
  return stamina < HOLD_COST.switch ? `Needs ${HOLD_COST.switch} stamina` : null;
}
