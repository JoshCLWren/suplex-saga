import { describe, expect, it } from 'vitest';
import { callTheFinish } from '../src/systems/matchRules';

describe('calling a finish with no referee', () => {
  it('says who won, how and why', () => {
    const ko = callTheFinish('ko', 'Ace', 'Brute');
    expect(ko.title).toBe('ACE WINS BY KNOCKOUT!');
    expect(ko.why).toContain('Brute is out cold');
    expect(ko.why).toContain('no referee');
  });

  it('tells a man giving up apart from a knockout', () => {
    const quit = callTheFinish('quit', 'Ace', 'Brute');
    expect(quit.title).toBe('BRUTE GIVES UP!');
    expect(quit.why).toContain('Ace wins');
  });
});
