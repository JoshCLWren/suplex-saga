import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
vi.mock('phaser', () => ({ default: {} }));
import { matchFiles, matchSpec } from '../src/data/moveFile/catalogue';
import { rearStance, victimForMove } from '../src/scenes/battle/unitRules';
import { whyNotMove } from '../src/scenes/battle/boutRules';
import { pickRivalMove } from '../src/scenes/battle/rivalAI';
import type { CombatUnit } from '../src/scenes/battle/types';

const name = 'german_suplex';
beforeEach(() => {
  const result = matchFiles.put(JSON.parse(readFileSync('moves/' + name + '.json', 'utf8')), name + '.json');
  if (!result.ok || result.move.status !== 'ready') throw Error('Missing actual Ready German Suplex');
});
afterEach(() => {
  vi.restoreAllMocks();
  matchFiles.remove(name);
});
function fighter(x: number, flipX: boolean, stance: CombatUnit['stance'] = 'up') {
  return {
    spatialContinuity: true,
    sprite: { x, flipX },
    stance,
    sta: 85,
    maxSta: 85,
    hp: 65,
    maxHp: 100,
    momentum: 100,
    injury: null,
    moves: [{ name: 'German Suplex' }],
    uid: 'actor',
  };
}
const testBout = () => ({ hasRopes: () => true, recentMoves: new Map(), totalTurns: 3 });

describe('existing rear attacks use actual settled position and facing', () => {
  it.each([true, false])('agrees with AI legality on both physical sides (%s flipped)', (flip) => {
    const a = fighter(flip ? 300 : 100, flip);
    const b = fighter(200, flip);
    const move = matchSpec(matchFiles.get(name)!);
    expect(rearStance(a, b)).toBe('back');
    expect(Reflect.apply(whyNotMove, undefined, [testBout(), a, b, move])).toBeNull();
    const rng = vi.spyOn(Math, 'random');
    const options = () =>
      new Set(
        Array.from({ length: 100 }, (_, roll) => {
          rng.mockReturnValue(roll / 100);
          return Reflect.apply(pickRivalMove, undefined, [testBout(), a, b])?.id;
        })
      );
    expect(options().has(name)).toBe(true);
    // The stale turned-away flag cannot let a face-to-face rear throw through.
    b.sprite.flipX = !flip;
    b.stance = 'back';
    expect(rearStance(a, b)).toBe('up');
    expect(Reflect.apply(whyNotMove, undefined, [testBout(), a, b, move])).toBe('Get behind him first');
    expect(options().has(name)).toBe(false);
  });

  it('keeps legacy/ambiguous and non-upright posture, and leaves nonrear rule context unchanged', () => {
    const a = fighter(100, false);
    const b = fighter(200, false);
    expect(rearStance(a, b)).toBe('back');
    expect(Reflect.apply(victimForMove, undefined, [{ group: 'strike' }, a, b]).stance).toBe('up');
    expect(rearStance({ ...a, spatialContinuity: false }, b)).toBe('up');
    expect(rearStance({ ...a, sprite: { x: 200, flipX: false } }, b)).toBe('up');
    expect(rearStance(a, { ...b, stance: 'down' })).toBe('down');
    expect(rearStance(a, { ...b, stance: 'top' })).toBe('top');
  });
});
