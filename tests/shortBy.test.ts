import { afterEach, describe, expect, it } from 'vitest';
import { gameState, TITLE_BRIBE_COST } from '../src/systems/gameState';
import { bookingHtml, type BookingUI } from '../src/ui/screens/booking';
import { shortBy } from '../src/ui/screens/shortBy';

const ui = {} as BookingUI;

describe('a fight you cannot afford', () => {
  const cash = gameState.data.cash;
  afterEach(() => {
    gameState.data.cash = cash;
  });

  it('says the price and how much you are short', () => {
    expect(shortBy(150, 40)).toBe("$150, you're $110 short");
  });

  it('says so on the special matches and the title bribe', () => {
    gameState.data.cash = 40;
    const html = bookingHtml(ui);
    expect(html).toContain("Costs $150, you're $110 short");
    expect(html).toContain(`BRIBE IS ${shortBy(TITLE_BRIBE_COST.singles, 40)}`);
  });

  it('says nothing about being short when you can pay', () => {
    gameState.data.cash = 100000;
    expect(bookingHtml(ui)).not.toContain('short');
  });
});
