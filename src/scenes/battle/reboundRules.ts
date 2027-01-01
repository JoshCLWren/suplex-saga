import { debitStamina } from './turnStamina';
import type { CombatUnit } from './types';

export const REBOUND = {
  baseStamina: 4,
  staminaPerMetre: 2,
  momentum: 10,
  backClearance: 0.18,
  returnDistance: 0.75,
  contactLeanDegrees: 12,
  contactMs: 150,
};

/** Shared geometry and planted contact direction for match and conditioning presentation. */
export const ropeContactX = (rope: number, facing: 1 | -1, metre: number) =>
  rope + facing * REBOUND.backClearance * metre;
export const reboundLean = (facing: 1 | -1) => -facing * REBOUND.contactLeanDegrees;

export interface ReboundPlan {
  rope: number;
  contact: number;
  exit: number;
  facing: 1 | -1;
  distance: number;
  stamina: number;
}

/** Choose the side away from the opponent, measured in physical stage metres. */
export function planRebound(
  x: number,
  foeX: number,
  span: readonly [number, number],
  metre: number
): ReboundPlan | null {
  if (!(metre > 0) || span[1] - span[0] < 2 * metre || x < span[0] || x > span[1]) return null;
  const facing = x <= foeX ? 1 : -1;
  const rope = facing === 1 ? span[0] : span[1];
  const contact = ropeContactX(rope, facing, metre);
  const exit = rope + facing * (REBOUND.backClearance + REBOUND.returnDistance) * metre;
  if (facing * (foeX - exit) < REBOUND.backClearance * metre) return null;
  const distance = (Math.abs(contact - x) + Math.abs(exit - contact)) / metre;
  return {
    rope,
    contact,
    exit,
    facing,
    distance,
    stamina: REBOUND.baseStamina + Math.ceil(distance * REBOUND.staminaPerMetre),
  };
}

/** A rebound is an ephemeral allowance, not farmable persistent momentum. A hit interrupts it. */
export function reboundBonus(u: Pick<CombatUnit, 'ropeRebound' | 'hp' | 'stance' | 'ko' | 'held' | 'down'>): number {
  return u.ropeRebound?.hp === u.hp && u.stance === 'up' && !u.ko && !u.held && !u.down ? REBOUND.momentum : 0;
}

export function reboundPrice(u: Parameters<typeof reboundBonus>[0], normalMomentum: number): number {
  return Math.max(0, normalMomentum - reboundBonus(u));
}

/** Refuse unaffordable routes without mutating state; a successful run may not stack its bonus. */
export function payRebound(u: Pick<CombatUnit, 'sta' | 'turnStamina' | 'ropeRebound'>, plan: ReboundPlan): boolean {
  if (!debitStamina(u, plan.stamina)) return false;
  u.ropeRebound = undefined;
  return true;
}
