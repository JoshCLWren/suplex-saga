import { expect, test } from 'vitest';
import { gymCareerProfile } from '../src/data/gymProfiles';
import { FIRST_GYM_POOL, isGymBookableModel } from '../src/data/firstGym';
import {
  beginStaminaTurn,
  availableStamina,
  canSpendStamina,
  debitStamina,
  debitStaminaUpTo,
  spentTurnStamina,
  turnStaminaCeiling,
  type StaminaWallet,
} from '../src/scenes/battle/turnStamina';
import { payMove } from '../src/scenes/battle/movePayment';
import avalanche from '../moves/avalanche_driver.json';

const maxCost = avalanche.rules.stamina;

test('every actual gym profile can fund the most expensive Ready move from a full tank; Speed and conditioning matter', () => {
  for (const [model] of FIRST_GYM_POOL.filter(([id]) => isGymBookableModel(id))) {
    const { baseStats } = gymCareerProfile(model);
    expect(turnStaminaCeiling(baseStats, maxCost)).toBeGreaterThanOrEqual(maxCost);
    expect(turnStaminaCeiling(baseStats, maxCost)).toBeLessThan(baseStats.maxSta);
  }
  expect(turnStaminaCeiling({ maxSta: 85, spd: 24 }, maxCost)).toBeGreaterThan(
    turnStaminaCeiling({ maxSta: 85, spd: 12 }, maxCost)
  );
  expect(turnStaminaCeiling({ maxSta: 150, spd: 24 }, maxCost)).toBeGreaterThan(
    turnStaminaCeiling({ maxSta: 85, spd: 24 }, maxCost)
  );
});

test('real cost, no action count, no regeneration or partial payment after reaching the allowance', () => {
  const unit = { sta: 85, maxSta: 85, spd: 16, turnStamina: undefined } as StaminaWallet & {
    maxSta: number;
    spd: number;
  };
  beginStaminaTurn(unit, maxCost);
  expect(unit.turnStamina).toEqual({ initial: 38, remaining: 38 });
  for (let i = 0; i < 9; i++) expect(debitStamina(unit, 4)).toBe(true);
  expect(spentTurnStamina(unit)).toBe(true);
  expect(unit.sta).toBe(49);
  expect(availableStamina(unit)).toBe(2);
  expect(debitStamina(unit, 4)).toBe(false);
  expect(unit.sta).toBe(49);
  unit.sta += 7; // the existing next-turn breather, never during continuation
  beginStaminaTurn(unit, maxCost);
  expect(unit.turnStamina).toEqual({ initial: 38, remaining: 38 });
  expect(unit.sta).toBe(56);
});

test('low overall tank is the real bound; forced terminal escape can exhaust it but never inflate the allowance', () => {
  const unit = { sta: 5, maxSta: 85, spd: 16, turnStamina: undefined } as StaminaWallet & {
    maxSta: number;
    spd: number;
  };
  beginStaminaTurn(unit, maxCost);
  expect(canSpendStamina(unit, 6)).toBe(false);
  const restore = debitStaminaUpTo(unit, 6);
  expect(unit.sta).toBe(0);
  expect(unit.turnStamina?.remaining).toBe(0);
  restore();
  expect(unit.sta).toBe(5);
  expect(unit.turnStamina?.remaining).toBe(5);
});

test('ordinary MovePayment rollback restores both stamina values and momentum exactly', () => {
  const unit = {
    sta: 60,
    turnStamina: { initial: 38, remaining: 18 },
    momentum: 20,
    hp: 100,
    stance: 'up' as const,
    down: false,
    ko: false,
    tauntBuff: true,
    ropeRebound: { hp: 100 },
  };
  const before = structuredClone(unit);
  const rollback = payMove(unit, { stamina: 15, momentum: 12 });
  expect(unit.sta).toBe(45);
  expect(unit.turnStamina.remaining).toBe(3);
  expect(unit.momentum).toBe(18);
  rollback();
  expect(unit).toEqual(before);
});
