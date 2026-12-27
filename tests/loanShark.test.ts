import { describe, expect, it } from 'vitest';
import {
  borrow,
  COLLECTOR_ID,
  loanOverdue,
  matchesLeft,
  payBack,
  pickCollector,
  settleShark,
} from '../src/systems/loanShark';
import type { SaveData } from '../src/types';

const save = (cash = 0) => ({ cash, wins: 2, losses: 1, rosterIds: ['mine'] }) as unknown as SaveData;
const gsFor = (data: SaveData) => ({ data, pushNews: () => {} });
const collector = { id: `${COLLECTOR_ID}someone` };

describe('the loan shark', () => {
  it('lends once, wants half as much again, and is owed after three matches', () => {
    const data = save(10);
    expect(borrow(data, 100)).toBe(true);
    expect([data.cash, data.loan?.owed, matchesLeft(data)]).toEqual([110, 150, 3]);
    expect(borrow(data, 300)).toBe(false);
    data.wins += 2;
    expect(loanOverdue(data)).toBe(false);
    data.losses += 1;
    expect(loanOverdue(data)).toBe(true);
  });

  it('takes part payments and forgets a debt paid in full', () => {
    const data = save(0);
    borrow(data, 100);
    expect(payBack(data)).toBe(100);
    expect(data.loan?.owed).toBe(50);
    data.cash = 80;
    expect(payBack(data)).toBe(50);
    expect([data.cash, data.loan]).toEqual([30, undefined]);
  });

  it('empties your pocket up to the debt when his man beats you', () => {
    const data = save(0);
    borrow(data, 100);
    data.cash = 60;
    data.losses += 3;
    settleShark(gsFor(data), collector, false);
    expect([data.cash, data.loan?.owed, matchesLeft(data)]).toEqual([0, 90, 3]);
  });

  it('gives three more matches when you beat his man, and ignores other matches', () => {
    const data = save(0);
    borrow(data, 100);
    data.wins += 3;
    settleShark(gsFor(data), { id: 'roving_someone' }, true);
    expect(loanOverdue(data)).toBe(true);
    settleShark(gsFor(data), collector, true);
    expect([data.cash, data.loan?.owed, matchesLeft(data)]).toEqual([100, 150, 3]);
  });

  it('never sends one of your own or a man who is away', () => {
    const away = (id: string) => id === 'jailed';
    expect(pickCollector(save(), ['mine', 'jailed', 'free'], away, 0.9)).toBe('free');
    expect(pickCollector(save(), ['mine', 'jailed'], away, 0)).toBeNull();
  });
});
