import { describe, expect, it, vi } from 'vitest';
import { FIRST_GYM_POOL } from '../src/data/firstGym';
import { WRESTLER_TEMPLATES } from '../src/data/roster';
import { makeGymCareer } from '../src/systems/state/firstGym';
import {
  hasManagerArt,
  MANAGER_CELL,
  managerFrame,
  preloadMapManagerArt,
  preloadRingsideManagerArt,
  ringsideCast,
} from '../src/scenes/managerArt';

function loader(cached: string[] = []) {
  const spritesheet = vi.fn();
  const scene = { textures: { exists: (key: string) => cached.includes(key) }, load: { spritesheet } };
  const keys = () => spritesheet.mock.calls.map(([key]) => key);
  return { scene, spritesheet, keys };
}

function gym() {
  const hero = structuredClone(WRESTLER_TEMPLATES.rocco);
  hero.appearance.model = FIRST_GYM_POOL[0][0];
  return makeGymCareer(hero, 'Test Gym');
}

describe('legacy manager art is lazy, not an ordinary gym dependency', () => {
  it('new ordinary gym bookings request neither manager atlas (all actual cast IDs null)', () => {
    const data = gym();
    const { scene, spritesheet } = loader();
    expect(data.activeManagerId).toBeNull();
    for (const { id } of data.rivalStables) {
      const cast = ringsideCast(data, { rivalStableId: id });
      expect(cast).toEqual({ player: null, rival: null });
      preloadRingsideManagerArt(scene, cast);
    }
    expect(spritesheet).not.toHaveBeenCalled();
  });

  it('loads the same normal sheet for either one or two distinct actual manager roles', () => {
    const data = gym();
    const rival = data.rivalStables[0];
    const booking = { rivalStableId: rival.id };
    for (const [playerId, rivalId] of [
      ['eddie_vane', null],
      [null, 'coach_kowal'],
      ['eddie_vane', 'glamour_gus'],
    ]) {
      data.activeManagerId = playerId;
      rival.managerId = rivalId;
      const { scene, spritesheet } = loader();
      preloadRingsideManagerArt(scene, ringsideCast(data, booking));
      expect(spritesheet).toHaveBeenCalledExactlyOnceWith('manager_moves', 'assets/sprites/doll/manager_moves.webp', {
        frameWidth: MANAGER_CELL,
        frameHeight: MANAGER_CELL,
      });
    }
  });

  it('preserves alternate colors only for the same manager on both sides, and skips cached sheets', () => {
    const data = gym();
    data.activeManagerId = 'viper_vance';
    data.rivalStables[0].managerId = 'viper_vance';
    const cast = ringsideCast(data, { rivalStableId: data.rivalStables[0].id });
    const cold = loader();
    preloadRingsideManagerArt(cold.scene, cast);
    expect(cold.keys()).toEqual(['manager_moves', 'manager_moves_alt']);
    const warm = loader(['manager_moves']);
    preloadRingsideManagerArt(warm.scene, cast);
    expect(warm.keys()).toEqual(['manager_moves_alt']);
    const both = loader(['manager_moves', 'manager_moves_alt']);
    preloadRingsideManagerArt(both.scene, cast);
    expect(both.keys()).toEqual([]);
  });

  it('does not load either sheet for area brawls even if managers are hired', () => {
    const data = gym();
    data.activeManagerId = 'coach_kowal';
    data.rivalStables[0].managerId = 'eddie_vane';
    const cast = ringsideCast(data, { areaMatchType: 'street_fight', rivalStableId: data.rivalStables[0].id });
    expect(cast).toEqual({ player: null, rival: null });
    const { scene, keys } = loader();
    preloadRingsideManagerArt(scene, cast);
    expect(keys()).toEqual([]);
  });

  it('the dormant dojo can still hire a manager during the scene, with existing frame IDs', () => {
    const cold = loader();
    preloadMapManagerArt(cold.scene);
    expect(cold.keys()).toEqual(['manager_moves']);
    const cached = loader(['manager_moves']);
    preloadMapManagerArt(cached.scene);
    expect(cached.keys()).toEqual([]);
    expect(managerFrame('eddie_vane', 11)).toBe(11);
    expect(managerFrame('coach_kowal', 11)).toBe(23);
    expect(managerFrame('viper_vance', 11)).toBe(35);
    expect(managerFrame('glamour_gus', 11)).toBe(47);
    expect(hasManagerArt('constructor')).toBe(false);
    expect(hasManagerArt('unknown-manager')).toBe(false);
  });
});
