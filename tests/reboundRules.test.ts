import { describe, expect, test } from 'vitest';
import { planRebound, payRebound, reboundBonus, reboundPrice, REBOUND } from '../src/scenes/battle/reboundRules';
import type { CombatUnit } from '../src/scenes/battle/types';

const route = (x: number, target: number, scale = 100) => {
  const plan = planRebound(x * scale, target * scale, [0, 6 * scale], scale);
  if (!plan) throw Error('expected legal rebound');
  return plan;
};
type Runner = Pick<CombatUnit, 'hp' | 'stance' | 'ko' | 'down' | 'held' | 'ropeRebound' | 'sta'>;
const runner = (): Runner => ({ hp: 100, stance: 'up', ko: false, down: false, sta: 30 });

describe('ring rebound', () => {
  test('actual mirrored side and exact return metres cost more when farther away', () => {
    const near = route(1, 4),
      far = route(2, 4),
      mirror = route(4, 2);
    expect(far.stamina).toBeGreaterThan(near.stamina);
    expect(far.distance).toBeCloseTo(mirror.distance);
    expect(far.stamina).toBe(mirror.stamina);
    expect(far.contact).toBeCloseTo(600 - mirror.contact);
    expect(far.exit).toBeCloseTo(600 - mirror.exit);
    expect(far.facing).toBe(-mirror.facing);
    expect(route(2, 4, 200).stamina).toBe(far.stamina);
    expect(planRebound(100, 80, [0, 150], 100)).toBeNull();
    expect(planRebound(15, 20, [0, 600], 100)).toBeNull(); // no room to return past the opponent
  });
  test('charge once, reject insufficient stamina, and never stack a rebound', () => {
    const u = runner(),
      plan = route(2, 4);
    u.sta = plan.stamina - 1;
    u.ropeRebound = { hp: u.hp };
    expect(payRebound(u, plan)).toBe(false);
    expect(u.sta).toBe(plan.stamina - 1);
    u.sta = 30;
    expect(payRebound(u, plan)).toBe(true);
    expect(u.sta).toBe(30 - plan.stamina);
    expect(u.ropeRebound).toBeUndefined();
  });
  test('next attack discount is consumed, interrupted by damage or bad posture', () => {
    const u = runner();
    u.ropeRebound = { hp: u.hp };
    expect(reboundPrice(u, 20)).toBe(20 - REBOUND.momentum);
    expect(reboundPrice(u, 2)).toBe(0);
    u.hp -= 1;
    expect(reboundBonus(u)).toBe(0);
    u.ropeRebound = { hp: u.hp };
    u.stance = 'down';
    expect(reboundBonus(u)).toBe(0);
    u.stance = 'up';
    u.held = true;
    expect(reboundBonus(u)).toBe(0);
    u.held = false;
    u.ropeRebound = undefined;
    expect(reboundPrice(u, 20)).toBe(20);
  });
});
