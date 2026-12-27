import { describe, expect, it } from 'vitest';
import { heldWeapon } from '../src/systems/weaponArt';
import { BATTLE_HANDS, handSpot } from '../src/systems/weaponHands';
import type { BodyBuild } from '../src/types';

const BUILDS: BodyBuild[] = ['lean', 'average', 'heavyweight', 'giant'];
const standing = (p: 'stand' | 'walk_1' | 'kneel') => ({ p, x: 0, y: 0, r: 0, f: 1 as const });

describe('a weapon in his fist', () => {
  it('has a measured fist for the same poses on every build', () => {
    const poses = Object.keys(BATTLE_HANDS.average).sort();
    for (const build of BUILDS) expect(Object.keys(BATTLE_HANDS[build]).sort()).toEqual(poses);
  });

  it.each(BUILDS)('is held where the %s fist is painted, standing and walking', (build) => {
    for (const p of ['stand', 'walk_1'] as const) {
      const hand = handSpot(build, BATTLE_HANDS[build][p]!);
      const at = heldWeapon(standing(p), 0, 1, build);
      expect(at.x).toBeCloseTo(hand.across);
      expect(at.y).toBeCloseTo(hand.up);
    }
  });

  it('keeps a walking man from holding it at his belly like a fallen one', () => {
    expect(heldWeapon(standing('walk_1'), 0, 1).x).not.toBeCloseTo(heldWeapon(standing('kneel'), 0, 1).x);
  });

  it('shrinks a giant to the size he is drawn at', () => {
    // painted taller than the others, on a lower floor line, then scaled into the same frame
    expect(handSpot('giant', [384, 738]).up).toBeCloseTo(0);
    expect(handSpot('giant', [484, 500]).across).toBeLessThan(handSpot('average', [484, 500]).across);
  });
});
