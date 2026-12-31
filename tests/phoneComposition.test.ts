import { describe, expect, it } from 'vitest';
import { GYM } from '../src/data/arenaFile/gym';
import {
  portraitRingSingles,
  portraitRingZoom,
  wrestlerWidthDivisor,
  type CompositionBout,
} from '../src/scenes/battle/phoneComposition';

const unit = { activeSlot: 0, ko: false, onApron: false };
const single: CompositionBout = { match: { format: '1v1', activeSlots: 1 }, players: [unit], rivals: [unit] };

describe('phone composition scopes Muse’s larger portrait athletes to ring singles', () => {
  it('enlarges both ring and single-athlete width budget at 390×844', () => {
    expect(portraitRingSingles(single, 390, 844, false)).toBe(true);
    expect(portraitRingZoom(single, 390, 844, false)).toBe(GYM.camera.portraitSinglesFill);
    expect(wrestlerWidthDivisor(1, true)).toBe(225);
    // Image width expanded, same physical pixels per metre at the previous fill.
    expect((390 * GYM.camera.portraitSinglesFill) / GYM.view.width).toBeCloseTo((390 * 1.58) / 560, 8);
  });

  it.each([
    { ...single, match: { ...single.match, format: 'tag' } },
    { ...single, match: { ...single.match, format: 'trios' } },
    { ...single, match: { ...single.match, format: 'handicap_1v2' } },
    { ...single, match: { ...single.match, format: 'survivor' } },
    { ...single, match: { ...single.match, areaMatchType: 'street_fight' } },
    { ...single, match: { ...single.match, isRoyal: true } },
    { ...single, match: { ...single.match, isGauntlet: true } },
    { ...single, match: { ...single.match, isSteelCage: true } },
    { ...single, match: { ...single.match, rivalSlots: 2 } },
    { ...single, players: [unit, { ...unit, onApron: true }] },
    { ...single, rivals: [{ ...unit, onApron: true }] },
  ] satisfies CompositionBout[])(
    'keeps %j at its existing zoom and width budget even if effective count is one',
    (bout) => {
      const singles = portraitRingSingles(bout, 390, 844, false);
      expect(singles).toBe(false);
      expect(portraitRingZoom(bout, 390, 844, false)).toBe(GYM.camera.portraitOtherFill);
      expect(wrestlerWidthDivisor(1, singles)).toBe(290);
      expect(wrestlerWidthDivisor(2, singles)).toBe(330);
      expect(wrestlerWidthDivisor(3, singles)).toBe(380);
    }
  );

  it('does not apply the tighter portrait values when viewing the floor, or on landscape/desktop', () => {
    expect(portraitRingSingles(single, 390, 844, true)).toBe(false);
    expect(portraitRingZoom(single, 390, 844, true)).toBe(GYM.camera.portraitOtherFill);
    for (const [w, h] of [
      [844, 390],
      [1280, 800],
    ]) {
      const singles = portraitRingSingles(single, w, h, false);
      expect(singles).toBe(false);
      expect(portraitRingZoom(single, w, h, false)).toBe(GYM.camera.desktopFill);
      expect(wrestlerWidthDivisor(1, singles)).toBe(290);
    }
  });
});
