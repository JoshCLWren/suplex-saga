import { describe, expect, it } from 'vitest';
import { heistLookouts } from '../src/systems/heist';

describe('planning the vault job', () => {
  it('takes your stablemates along, never counting your captain', () => {
    expect(heistLookouts(['captain', 'friend', 'other'])).toEqual(['friend', 'other']);
    expect(heistLookouts(['captain'])).toEqual([]);
  });
});
