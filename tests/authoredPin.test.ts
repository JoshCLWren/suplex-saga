import { expect, test } from 'vitest';
import { authoredPinPlacement, keepsAuthoredPin } from '../src/scenes/battle/authoredPin';

test('only the authored Roll-Up scheduled for a count is kept at its held key', () => {
  expect(keepsAuthoredPin('roll_up', false, 'held')).toBe(true);
  expect(keepsAuthoredPin('roll_up', true, 'held')).toBe(false);
  expect(keepsAuthoredPin('roll_up', false, null)).toBe(false);
  expect(keepsAuthoredPin('body_slam', false, 'held')).toBe(false);
});

test('native pin placement uses the displayed pair, not the pre-move support sprites', () => {
  const attacker = { homeX: 50, homeY: 200, sprite: { x: 50, y: 200 }, shadow: { x: 96, y: 220 } };
  const target = { homeX: 150, homeY: 200, sprite: { x: 150, y: 200 }, shadow: { x: 111, y: 220 } };
  const both = { representsUnit: () => true };
  expect(authoredPinPlacement(both, attacker, target, true)).toEqual({ x: 111, y: 220, attackerX: 96 });
  expect(authoredPinPlacement(both, attacker, target, false)).toBeUndefined();
  expect(authoredPinPlacement({ representsUnit: (u) => u === attacker }, attacker, target, true)).toBeUndefined();
});
