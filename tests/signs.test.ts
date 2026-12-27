import { describe, expect, it } from 'vitest';
import { SIGN_NUDGE, signBelowHud } from '../src/scenes/dojo/signs';

describe('room signs and the top bar', () => {
  it('stays put when the bar does not reach it', () => {
    expect(signBelowHud(200, 24, 90)).toBe(200);
  });

  it('drops until it is wholly below the bar', () => {
    const y = signBelowHud(88, 24, 90) as number;
    expect(y - 12).toBeGreaterThanOrEqual(90);
    expect(y - 88).toBeLessThanOrEqual(SIGN_NUDGE);
  });

  it('is put away when its place is far under the bar', () => {
    expect(signBelowHud(88, 24, 200)).toBeNull();
  });
});
