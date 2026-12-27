import { describe, expect, it } from 'vitest';
import { deposit, savingsOf, withdraw } from '../src/systems/savings';
import type { SaveData } from '../src/types';

const save = (cash: number) => ({ cash }) as SaveData;

describe('the bank teller', () => {
  it('moves money from your pocket into the bank and back', () => {
    const data = save(120);
    expect(deposit(data, 50)).toBe(50);
    expect([data.cash, savingsOf(data)]).toEqual([70, 50]);
    expect(withdraw(data, 20)).toBe(20);
    expect([data.cash, savingsOf(data)]).toEqual([90, 30]);
  });

  it('never hands over more than there is', () => {
    const data = save(30);
    expect(deposit(data, 500)).toBe(30);
    expect(withdraw(data, 500)).toBe(30);
    expect([data.cash, savingsOf(data)]).toEqual([30, 0]);
    expect(deposit(data, -10)).toBe(0);
    expect(data.cash).toBe(30);
  });
});
