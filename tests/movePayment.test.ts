import { describe, expect, it } from 'vitest';
import { payMove } from '../src/scenes/battle/movePayment';

const wallet = () => ({
  sta: 60,
  momentum: 20,
  hp: 100,
  stance: 'up' as const,
  down: false,
  ko: false,
  tauntBuff: true,
  ropeRebound: { hp: 100 },
});
describe('ordinary move resource payment', () => {
  it('consecutive accepted moves pay their existing stamina costs without replenishing', () => {
    const u = wallet();
    payMove(u, { stamina: 4, momentum: 0 });
    payMove(u, { stamina: 6, momentum: 8 });
    expect(u.sta).toBe(50);
    expect(u.momentum).toBe(12);
    expect(u.ropeRebound).toBeUndefined();
  });

  it('a late no-room refusal restores exactly the pre-move purse and allowance', () => {
    const u = wallet();
    const restore = payMove(u, { stamina: 16, momentum: 20 });
    expect(u.sta).toBe(44);
    expect(u.momentum).toBe(10);
    u.tauntBuff = false;
    restore();
    expect(u).toEqual(wallet());
  });

  it('free existing actions do not pay stamina or momentum but retain existing allowance consumption', () => {
    const u = wallet();
    payMove(u, { stamina: 40, momentum: 30 }, true);
    expect(u.sta).toBe(60);
    expect(u.momentum).toBe(20);
    expect(u.ropeRebound).toBeUndefined();
  });
});
