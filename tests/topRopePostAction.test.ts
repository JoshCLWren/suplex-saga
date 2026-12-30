import { readFileSync } from 'node:fs';
import { describe, expect, test, vi } from 'vitest';
vi.mock('phaser', () => ({ default: {} }));
import { exchangeBeforeTurn } from '../src/scenes/battle/unitRules';
import { readMove } from '../src/data/moveFile/check';
import { matchSpec } from '../src/data/moveFile/catalogue';
import type { Mover, Victim } from '../src/systems/moveRules';
import { CLIMB_POST_STAMINA, TURN_BREATHER, postAction, whyNot } from '../src/systems/moveRules';

const read = readMove(JSON.parse(readFileSync('moves/top_rope_splash.json', 'utf8')));
if (!read.ok) throw Error(read.problems.join('\n'));
const splash = matchSpec(read.move);
const down: Victim = { stance: 'down', hpRatio: 1, staRatio: 1 };
const me: Mover = { sta: 50, maxSta: 100, momentum: 5, injury: null, onTop: false };

describe('turnbuckle choices use the real diving move cost on the next turn', () => {
  test('a Ready splash is reachable from the mat, after climbing and the guaranteed next-turn breath', () => {
    const ready = { ...me, sta: 8 };
    expect(whyNot(splash, ready, down)).toBe('Climb the turnbuckle first');
    expect(postAction([splash], ready, down)).toEqual({ key: 'post', locked: null });
    const next = { ...ready, sta: ready.sta - CLIMB_POST_STAMINA + TURN_BREATHER, onTop: true };
    expect(whyNot(splash, next, down)).toBeNull();
  });

  test('do not spend the sole turn if the climb or dive cannot be funded', () => {
    expect(postAction([splash], { ...me, sta: 4 }, down).locked).toBe('Needs 5 stamina');
    expect(postAction([splash], { ...me, sta: 5 }, down).locked).toBe('Needs 8 stamina before climbing');
    expect(postAction([splash], { ...me, momentum: 4 }, down).locked).toBe('Needs 5 momentum');
  });

  test('check current target and all available dives, not just the first one', () => {
    expect(postAction([splash], me, { ...down, stance: 'up' }).locked).toBe('Knock him down first');
    const unaffordable = { ...splash, rules: { ...splash.rules, momentum: 80 } };
    expect(postAction([unaffordable, splash], me, down).locked).toBeNull();
    const restricted = { ...splash, rules: { ...splash.rules, foeHealthMax: 50 } };
    expect(postAction([restricted], me, down).locked).toContain('health');
    const fatigueGate = { ...splash, rules: { ...splash.rules, myStaminaMin: 25 } };
    expect(postAction([fatigueGate], { ...me, sta: 19 }, down).locked).toBe('Needs 23 stamina before climbing');
  });

  test('the small gym second wind can fund a climb at five stamina, but not before paying the climb itself', () => {
    const actor = { uid: 'player-one', team: 'player' as const };
    expect(exchangeBeforeTurn(['side:rival'], actor)).toBe(true);
    expect(exchangeBeforeTurn(['side:rival', 'side:player'], actor)).toBe(false);
    expect(exchangeBeforeTurn(['player-one'], actor)).toBe(false);
    expect(postAction([splash], { ...me, sta: 5 }, down, true).locked).toBeNull();
    expect(postAction([splash], { ...me, sta: 4 }, down, true).locked).toBe('Needs 5 stamina');
    expect(postAction([splash], { ...me, sta: 5, momentum: 0 }, down, true).locked).toBe('Needs 5 momentum');
    const costly = { ...splash, rules: { ...splash.rules, stamina: 40 } };
    expect(postAction([costly], { ...me, sta: 17 }, down, true).locked).toBeNull();
    expect(postAction([costly], { ...me, sta: 18 }, down, true).locked).toBe('Needs 40 stamina on the turnbuckle');
  });

  test('already on the turnbuckle, always offer free descent regardless of resources or foe stance', () => {
    expect(postAction([], { ...me, sta: 0, momentum: 0, onTop: true }, { ...down, stance: 'up' })).toEqual({
      key: 'down',
      locked: null,
    });
  });
});
