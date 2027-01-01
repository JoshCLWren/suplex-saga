import { afterEach, expect, test, vi } from 'vitest';
vi.mock('phaser', () => ({ default: {} }));
vi.mock('../src/scenes/battle/posing', () => ({ setIdleExpression: vi.fn() }));
vi.mock('../src/scenes/battle/timing', () => ({
  walk: vi.fn(async (_bout, unit, _x, _y, _ms, _run, project) => {
    for (const progress of [0, 0.5, 1]) Object.assign(unit.sprite, project(progress));
  }),
}));
import {
  cornerDefensePlan,
  cornerDefenseRoute,
  defendCorner,
  projectCornerDefense,
} from '../src/scenes/battle/cornerDefense';
import { REBOUND } from '../src/scenes/battle/reboundRules';
import { stagePixelsPerMetre } from '../src/scenes/three/modelScale';
import { walk } from '../src/scenes/battle/timing';
import type { RingGeometry } from '../src/scenes/stage/types';

afterEach(() => vi.clearAllMocks());

function ring(scale = 1): RingGeometry {
  const x = 250 * scale,
    half = 2.5 * 100 * scale;
  return {
    left: x - half,
    right: x + half,
    top: 200 * scale,
    bottom: 500 * scale,
    postLeft: x - half,
    postRight: x + half,
    postY: 100 * scale,
    nativeDepth: { floor: (z) => (350 + z * 50) * scale, at: (y) => (y / scale - 350) / 50, halfX: 2.5, halfZ: 3 },
    interiorAt: () => [x - half, x + half],
  };
}

test.each([1, -1])(
  'repositions away from a perched opponent with invariant physical travel/cost on both sides (%s)',
  (side) => {
    const g = ring();
    const route = cornerDefenseRoute(250, 350, 250 + side * 250, 80, 100, g)!;
    const destination = projectCornerDefense(route, g, 100, 1)!;
    expect(destination.x).toBeCloseTo(250 - side * (250 - (REBOUND.backClearance + REBOUND.returnDistance) * 100));
    expect(route.stamina).toBe(Math.ceil((Math.abs(destination.x - 250) / 100) * REBOUND.staminaPerMetre));
    expect(projectCornerDefense(route, ring(0.7), 70, 0.5)).toMatchObject({
      x: expect.closeTo(((destination.x + 250) / 2) * 0.7),
      y: expect.closeTo(245),
    });
  }
);

test('short of stamina, retreat as far as affordable; at zero still brace without moving or charging', () => {
  const g = ring();
  const limited = cornerDefenseRoute(250, 350, 500, 1, 100, g)!;
  expect(limited.stamina).toBe(1);
  expect(projectCornerDefense(limited, g, 100, 1)!.x).toBeCloseTo(200);
  const free = cornerDefenseRoute(250, 350, 500, 0, 100, g)!;
  expect(free.stamina).toBe(0);
  expect(projectCornerDefense(free, g, 100, 1)!.x).toBe(250);
  expect(cornerDefenseRoute(80, 350, 500, 40, 100, g)!.stamina).toBe(0);
});

test('actual maneuver settles guard and preserved opponent, charges exactly once, rejects a stale non-top target', async () => {
  const sprite = { x: 250, y: 350, active: true, setFlipX: vi.fn() };
  const u = {
    name: 'Grounded',
    team: 'player',
    sprite,
    spatialContinuity: true,
    stance: 'up',
    sta: 30,
    hp: 100,
    unitScale: (100 * 1.85) / 118,
  };
  const target = { name: 'Perched', sprite: { x: 500, y: 100 }, stance: 'top' };
  const bout = {
    stage: { ring: ring() },
    hasRopes: () => true,
    match: {},
    emitSnapshot: vi.fn(),
    time: { delayedCall: vi.fn((_ms, fn) => fn()) },
    advanceTurn: vi.fn(),
    phase: 'animating',
  };
  const plan = Reflect.apply(cornerDefensePlan, undefined, [u, target, bout.stage.ring])!;
  const expected = projectCornerDefense(plan, ring(), stagePixelsPerMetre(u.unitScale), 1)!;
  await Reflect.apply(defendCorner, undefined, [bout, u, target]);
  expect(u.sta).toBe(30 - plan.stamina);
  expect(u).toMatchObject({ guarding: true });
  expect(sprite).toMatchObject(expected);
  expect(target.sprite).toEqual({ x: 500, y: 100 });
  expect(bout.advanceTurn).toHaveBeenCalledOnce();
  expect(walk).toHaveBeenCalledOnce();
  const before = u.sta;
  target.stance = 'up';
  await Reflect.apply(defendCorner, undefined, [bout, u, target]);
  expect(u.sta).toBe(before);
  expect(bout.phase).toBe('player_menu');
  expect(bout.advanceTurn).toHaveBeenCalledOnce();
});
