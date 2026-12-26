import { describe, expect, it } from 'vitest';
import { FOOD, FOOD_SPLAT, pickFood } from '../src/systems/food';

describe('food off the shelf', () => {
  it('can pull every item, and never one that was not painted', () => {
    const picked = new Set([...Array(100).keys()].map((i) => pickFood(i / 100)));
    expect(picked.size).toBe(FOOD.length);
    expect(pickFood(1)).toBe(FOOD.length - 1);
    expect(FOOD_SPLAT).toBe(8);
  });
});
