import { expect, test } from 'vitest';
import { postBellReceipt } from '../src/ui/screens/postBellReceipt';

const moment = {
  kind: 'humiliation' as const,
  title: 'Post-bell',
  description: 'Illegal hit',
  moralityDelta: -6,
  popDelta: -6,
  postBellAttacks: 1,
  heelDelta: 6,
  faceDelta: 0,
  ruleBreakerLevel: 0,
};
test('before contact reports risk, not a fabricated sanction or deduction', () => {
  expect(postBellReceipt(undefined, 1)).toContain('your win and purse are final');
});
test('one then two landed attacks display real cumulative changes and current future modifier', () => {
  expect(postBellReceipt(moment, 1, 0)).toBe('1 hit · +6 Heel · −6 Pop');
  expect(
    postBellReceipt({ ...moment, postBellAttacks: 2, heelDelta: 12, popDelta: -12, ruleBreakerLevel: 1 }, 0.9, 0)
  ).toBe('2 hits · +12 Heel · −12 Pop · future pay −10%');
});
test('cap-limited actual deltas and established maximum payout modifier are truthful', () => {
  expect(
    postBellReceipt({ ...moment, postBellAttacks: 3, heelDelta: 0, popDelta: 0, ruleBreakerLevel: 5 }, 0.5, 40)
  ).toBe('3 hits · 0 Heel · 0 Pop · future pay −50%');
});

test('a previously earned penalty is not announced as new', () => {
  expect(postBellReceipt(moment, 0.9, 10)).toBe('1 hit · +6 Heel · −6 Pop');
});
