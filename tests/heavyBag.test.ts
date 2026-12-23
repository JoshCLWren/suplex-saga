import { describe, expect, it } from 'vitest';
import { BAG, bagIsReady, bagTarget, punchBag, startBag, tickBag, type BagState } from '../src/systems/heavyBag';

const SOLO = { hasSpotter: false, windowMult: 1, breathMult: 1 };
const HELPED = { hasSpotter: true, windowMult: 1.3, breathMult: 0.7 };
const arrive = (s: BagState) => (s.swing = s.period);

describe('heavy bag', () => {
  it('is finished by hitting the called hand each time the bag comes back', () => {
    const s = startBag(1, SOLO);
    let last: string | null = null;
    for (let i = 0; i < bagTarget(1); i++) {
      arrive(s);
      last = punchBag(s, s.hand);
    }
    expect(last).toBe('done');
    expect(s.landed).toBe(s.target);
  });

  it('cannot be won by mashing', () => {
    const s = startBag(1, SOLO);
    for (let i = 0; i < 2000 && !s.over; i++) {
      tickBag(s, 1 / 60);
      if (i % 6 === 0) punchBag(s, i % 12 === 0 ? 'left' : 'right');
    }
    expect(s.over).toBe(true);
    expect(s.landed).toBeLessThan(s.target / 2);
  });

  it('swings into you if you leave it', () => {
    const s = startBag(1, SOLO);
    expect(tickBag(s, s.period + s.window + 0.01)).toBe('bagged');
    expect(s.breath).toBe(BAG.breath - BAG.baggedCost);
  });

  it('does not count the wrong hand', () => {
    const s = startBag(1, SOLO);
    arrive(s);
    expect(punchBag(s, s.hand === 'left' ? 'right' : 'left')).toBe('wrong_hand');
    expect(s.landed).toBe(0);
  });

  it('gives a spotter a wider window and one save', () => {
    const alone = startBag(1, SOLO);
    const helped = startBag(1, HELPED);
    alone.swing = helped.swing = alone.period - BAG.window * 1.2;
    expect(bagIsReady(alone)).toBe(false);
    expect(bagIsReady(helped)).toBe(true);
    alone.breath = helped.breath = 1;
    alone.swing = helped.swing = 0;
    expect(punchBag(alone, 'left')).toBe('gassed');
    expect(punchBag(helped, 'left')).toBe('saved');
    helped.breath = 1;
    expect(punchBag(helped, 'left')).toBe('gassed');
  });
});
