import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: {} }));

import { canGrabChair, chairCaught, rivalGrabsChair, swingChair } from '../src/scenes/battle/ringsideChair';
import { lowBlow, swingWeapon, type CheatingBout } from '../src/scenes/battle/cheating';
import type { CombatUnit } from '../src/scenes/battle/types';
import { readFileSync } from 'node:fs';
import { matchFiles } from '../src/data/moveFile/catalogue';
import { readMove } from '../src/data/moveFile/check';
import { gameState } from '../src/systems/gameState';

const man = (team: 'player' | 'rival') => ({ uid: team, team }) as CombatUnit;
const bout = (match: object = {}, over: object = {}) =>
  ({ match, outside: new Set(['player', 'rival']), blind: null, ...over }) as unknown as CheatingBout;

afterEach(() => {
  vi.restoreAllMocks();
  gameState.data.activeManagerId = null;
});

describe('the chair by the ring', () => {
  it('is there for a man out on the floor, and not for one in the ring', () => {
    expect(canGrabChair(bout(), man('player'))).toBe(true);
    expect(canGrabChair(bout({}, { outside: new Set() }), man('player'))).toBe(false);
  });

  it('is not there in a brawl on the map or a battle royal', () => {
    expect(canGrabChair(bout({ areaMatchType: 'street_fight' }), man('player'))).toBe(false);
    expect(canGrabChair(bout({ isGauntlet: true }), man('player'))).toBe(false);
  });

  it('tempts only a Dirty Heel where a chair breaks the rules, and any rival where there are none', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const clean = { ...man('rival'), styles: ['Technician'] } as CombatUnit;
    const heel = { ...man('rival'), styles: ['Dirty Heel'] } as CombatUnit;
    expect(rivalGrabsChair(bout(), clean)).toBe(false);
    expect(rivalGrabsChair(bout(), heel)).toBe(true);
    expect(rivalGrabsChair(bout({ isHardcore: true }), clean)).toBe(true);
    expect(rivalGrabsChair(bout({ isSteelCage: true }), clean)).toBe(true);
  });

  it('can get your man disqualified, less often with a manager working the referee', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.2);
    expect(chairCaught(bout(), man('player'))).toBe(true);
    let seen = 0;
    let distracted = 0;
    for (let i = 0; i < 100; i++) {
      vi.spyOn(Math, 'random').mockReturnValue(i / 100);
      gameState.data.activeManagerId = null;
      if (chairCaught(bout(), man('player'))) seen++;
      gameState.data.activeManagerId = 'viper_vance';
      if (chairCaught(bout(), man('player'))) distracted++;
    }
    expect(distracted).toBeLessThan(seen);
  });

  it('is never punished where there are no rules', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    expect(chairCaught(bout({ isHardcore: true }), man('player'))).toBe(false);
    expect(chairCaught(bout({}), man('rival'))).toBe(true);
  });
});

it('unbuilt chair, owned weapon and low blow spend nothing, even for a stale direct action', async () => {
  const a = man('player');
  const b = man('rival');
  const miss = vi.fn().mockResolvedValue(false);
  const finishTurn = vi.fn();
  const scene = bout({ isHardcore: true }, { performMove: miss, finishTurn, isWeaponLegalInMatch: () => true });
  const weapon = { uid: 'no-action-chair', weaponId: 'folding_chair', durability: 2, maxDurability: 3 };
  gameState.data.weapons.push(weapon);
  const before = gameState.data.morality;
  try {
    await swingWeapon(scene, a, b, weapon.uid);
    await swingChair(scene, a, b);
    await lowBlow(scene, a, b);
    expect([weapon.durability, gameState.data.morality, a.holding]).toEqual([2, before, undefined]);
    expect(miss).not.toHaveBeenCalled();
    expect(finishTurn).not.toHaveBeenCalled();
    expect(canGrabChair(scene, a)).toBe(true);
  } finally {
    gameState.data.weapons = gameState.data.weapons.filter((w) => w !== weapon);
    gameState.data.morality = before;
  }
});

it('an authored weapon that swings but misses still spends its use and ends the turn', async () => {
  const parsed = readMove(JSON.parse(readFileSync('tests/fixtures/legacy-grapple-ready.json', 'utf8')));
  if (!parsed.ok) throw Error(parsed.problems.join('; '));
  const weapon = { uid: 'real-chair-miss', weaponId: 'folding_chair', durability: 3, maxDurability: 3 };
  const attempt = vi.fn().mockResolvedValue(false);
  const finishTurn = vi.fn();
  const scene = bout({ isHardcore: true }, { performMove: attempt, finishTurn, isWeaponLegalInMatch: () => true });
  expect(matchFiles.put({ ...parsed.move, id: 'folding_chair', name: 'Folding Chair' }).ok).toBe(true);
  gameState.data.weapons.push(weapon);
  const morality = vi.spyOn(gameState, 'adjustMorality').mockReturnValue(0);
  try {
    await swingWeapon(scene, man('player'), man('rival'), weapon.uid);
    expect(attempt).toHaveBeenCalledOnce();
    expect(weapon.durability).toBe(2);
    expect(morality).toHaveBeenCalledWith(-3);
    expect(finishTurn).toHaveBeenCalledOnce();
  } finally {
    matchFiles.remove('folding_chair');
    gameState.data.weapons = gameState.data.weapons.filter((w) => w !== weapon);
  }
});

it('a ready rival Low Blow in a no-DQ match cannot disqualify the rival', async () => {
  const parsed = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!parsed.ok) throw Error(parsed.problems.join('; '));
  const ready = { ...parsed.move, id: 'low_blow', name: 'Low Blow', status: 'ready', category: 'strike' };
  expect(matchFiles.put(ready).ok).toBe(true);
  const attempt = vi.fn().mockResolvedValue(false);
  const finishTurn = vi.fn();
  const scene = bout({ isHardcore: true }, { performMove: attempt, finishTurn });
  vi.spyOn(Math, 'random').mockReturnValue(0);
  try {
    await lowBlow(scene, man('rival'), man('player'));
    expect(attempt).toHaveBeenCalledOnce();
    expect(finishTurn).toHaveBeenCalledOnce();
  } finally {
    matchFiles.remove(ready.id);
  }
});
