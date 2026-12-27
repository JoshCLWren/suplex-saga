import { describe, expect, it } from 'vitest';
import { ALL_WRESTLER_LIST } from '../src/data/roster';
import { faceIndex, hasLongTights } from '../src/systems/paperDoll';
import type { WrestlerAppearance } from '../src/types';

/**
 * What of a look ends up on screen, following `paintHead` and `tintByRegion`: a mask hides the face, hair and
 * beard, most bandanas hide the hair, and legs are only long or bare. Eye, torso and boot style are not painted.
 */
function painted(a: WrestlerAppearance) {
  const masked = a.headgear === 'lucha_mask';
  const covered = masked || (a.headgear === 'bandana' && a.hairStyle !== 'long' && a.hairStyle !== 'mullet');
  const hair = covered || a.hairStyle === 'bald' ? 'none' : a.hairStyle;
  return {
    masked,
    shape: [
      masked ? 'mask' : faceIndex(a),
      hair,
      a.headgear,
      masked ? 'clean' : a.facialHair,
      a.build,
      hasLongTights(a),
    ],
    colour: [a.skinTone, hair === 'none' ? '' : a.hairColor, a.primaryColor, a.secondaryColor, a.bootColor],
  };
}

const differences = (a: unknown[], b: unknown[]): number => a.filter((v, i) => v !== b[i]).length;

const men = ALL_WRESTLER_LIST.map((w) => ({ id: w.id, ...painted(w.appearance) }));
const pairs = men.flatMap((a, i) => men.slice(i + 1).map((b) => [a, b] as const));

describe('no two of the 64 wrestlers look alike (#150)', () => {
  it('compares all of them', () => {
    expect(men).toHaveLength(64);
  });

  it('any two differ in at least three painted things', () => {
    const close = pairs.filter(([a, b]) => differences(a.shape, b.shape) + differences(a.colour, b.colour) < 3);
    expect(close.map(([a, b]) => `${a.id} ${b.id}`)).toEqual([]);
  });

  it('any two differ in two things of head or body, unless both are masked', () => {
    const close = pairs.filter(([a, b]) => !(a.masked && b.masked) && differences(a.shape, b.shape) < 2);
    expect(close.map(([a, b]) => `${a.id} ${b.id}`)).toEqual([]);
  });
});
