import { expect, test, vi } from 'vitest';
import { readFileSync } from 'node:fs';
const hooks = vi.hoisted(() => ({ walk: vi.fn(), idle: vi.fn() }));
vi.mock('../src/scenes/battle/timing', () => ({ walk: hooks.walk }));
vi.mock('../src/scenes/battle/posing', () => ({ setIdleExpression: hooks.idle }));
vi.mock('phaser', () => ({
  default: { Math: { Clamp: (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n)) } },
}));
import { planFacingRoute, matPoint, projectMat, closestApproach } from '../src/scenes/battle/facingRoute';
import { circleOpponent, circlePlan } from '../src/scenes/battle/circleOpponent';
import { debitStamina, availableStamina } from '../src/scenes/battle/turnStamina';
import { circleFollowUps, circleMenuOption } from '../src/scenes/battle/circleOptions';
import { victimForMove, moverOf } from '../src/scenes/battle/unitRules';
import { whyNot } from '../src/systems/moveRules';
import { readMove } from '../src/data/moveFile/check';
import { matchSpec } from '../src/data/moveFile/catalogue';
import type { RingGeometry } from '../src/scenes/stage/types';
import type { CombatUnit } from '../src/scenes/battle/types';

function ring(scale = 1): RingGeometry {
  const lo = 100 * scale,
    hi = 700 * scale,
    mid = 300 * scale;
  return {
    left: lo,
    right: hi,
    top: 210 * scale,
    bottom: 390 * scale,
    postLeft: lo,
    postRight: hi,
    postY: mid,
    interiorAt: (y) => [lo + (mid - y) * 0.15, hi - (mid - y) * 0.15],
    nativeDepth: { at: (y) => (y - mid) / (30 * scale), floor: (z) => mid + z * 30 * scale, halfX: 3, halfZ: 3 },
  };
}
function unit(x: number, flipX: boolean, stance = 'up') {
  const sprite = {
    x,
    y: 300,
    flipX,
    active: true,
    setFlipX(value: boolean) {
      this.flipX = value;
      return this;
    },
  };
  return {
    sprite,
    stance,
    spatialContinuity: true,
    unitScale: 1.5,
    visibleHeight: 177,
    sta: 85,
    maxSta: 85,
    hp: 135,
    maxHp: 135,
    momentum: 20,
    name: 'Fighter',
    team: 'player',
    injury: null,
    groundY: 300,
  } as unknown as CombatUnit;
}
function move(id: string) {
  const r = readMove(JSON.parse(readFileSync('moves/' + id + '.json', 'utf8')));
  if (!r.ok) throw Error(r.problems.join('; '));
  return matchSpec(r.move);
}
const jab = move('quick_jabs'),
  german = move('german_suplex');

test('circles to fixed front or rear using a real detour and a stable physical path under resize', () => {
  const r = ring(),
    actor = { x: 500, y: 300 },
    target = { x: 400, y: 300, flipX: true };
  const route = planFacingRoute(actor, target, 'front', 100, r)!;
  expect(route).toBeDefined();
  expect(route.face).toBe(-1);
  expect(route.points.at(-1)!.x).toBeLessThan(route.target.x);
  const [start, a, b, end] = route.points;
  expect(Math.abs(a.z - route.target.z)).toBeGreaterThan(0.7);
  expect(closestApproach(start, a, route.target)).toBeGreaterThanOrEqual(
    Math.min(Math.abs(a.z - route.target.z), Math.abs(start.x - route.target.x)) - 1e-9
  );
  expect(closestApproach(a, b, route.target)).toBeGreaterThanOrEqual(Math.abs(a.z - route.target.z) - 1e-9);
  expect(closestApproach(b, end, route.target)).toBeGreaterThanOrEqual(Math.abs(a.z - route.target.z) - 1e-9);
  expect(route.stamina).toBe(Math.ceil(route.distance * 2));
  const resized = ring(0.55);
  for (const point of route.points) {
    const at = projectMat(point, resized)!;
    const world = matPoint(at.x, at.y, resized)!;
    expect(world.x).toBeCloseTo(point.x);
    expect(world.z).toBeCloseTo(point.z);
  }
  expect(planFacingRoute(actor, target, 'rear', 100, r)).toBeUndefined();
  const front = projectMat(end, r)!;
  const back = planFacingRoute(front, target, 'rear', 100, r)!;
  expect(back).toBeDefined();
  expect(back.points.at(-1)!.x).toBeGreaterThan(back.target.x);
});
test('no route when facing the wrong way against side ropes or too little real depth', () => {
  const r = ring();
  expect(planFacingRoute({ x: 300, y: 300 }, { x: 665, y: 300, flipX: false }, 'front', 100, r)).toBeUndefined();
  const shallow = { ...r, nativeDepth: { ...r.nativeDepth!, halfZ: 0.5 } };
  expect(planFacingRoute({ x: 500, y: 300 }, { x: 400, y: 300, flipX: true }, 'front', 100, shallow)).toBeUndefined();
});
test('actual front geometry permits ordinary strike against turned opponent without changing endpoint; rear moves stay rear-only', () => {
  const target = unit(400, true, 'back'),
    behind = unit(500, false),
    front = unit(300, false);
  expect(victimForMove(jab, behind, target).stance).toBe('back');
  expect(whyNot(jab, moverOf(behind), victimForMove(jab, behind, target))).toBeTruthy();
  expect(victimForMove(jab, front, target).stance).toBe('up');
  expect(whyNot(jab, moverOf(front), victimForMove(jab, front, target))).toBeNull();
  expect(target.stance).toBe('back');
  expect(target.sprite?.flipX).toBe(true);
  target.hp = 100;
  expect(whyNot(german, moverOf(behind), victimForMove(german, behind, target))).toBeNull();
  expect(whyNot(german, moverOf(front), victimForMove(german, front, target))).not.toBeNull();
  const route = circlePlan(behind, target, 'front', ring())!;
  expect(circleFollowUps(behind, target, route, [jab, german]).map((m) => m.id)).toEqual(['quick_jabs']);
  behind.sta = route.stamina;
  expect(circleFollowUps(behind, target, route, [jab])).toEqual([]);
});
test('animated route charges once, projects each leg including resize, never flips or moves opponent', async () => {
  const u = unit(500, false),
    target = unit(400, true, 'back');
  const actual = ring();
  const plan = circlePlan(u, target, 'front', actual)!;
  const stage = { ring: actual };
  const frames: { x: number; z: number }[] = [];
  let calls = 0;
  hooks.walk.mockImplementation(
    async (
      _b: unknown,
      man: CombatUnit,
      _x: unknown,
      _y: unknown,
      _ms: unknown,
      _run: unknown,
      project: (n: number) => { x: number; y: number }
    ) => {
      for (const share of [0, 0.25, 0.5, 0.75, 1]) {
        if (calls === 0 && share === 0.5) {
          stage.ring = ring(0.7);
          u.unitScale *= 0.7;
          const t = projectMat(plan.target, stage.ring)!;
          Object.assign(target.sprite!, t);
        }
        const at = project(share);
        Object.assign(man.sprite!, at);
        const world = matPoint(at.x, at.y, stage.ring)!;
        frames.push(world);
      }
      calls++;
    }
  );
  const bout = {
    stage,
    match: { format: '1v1' },
    matchToken: {},
    scene: { isActive: () => true },
    phase: 'animating',
    hasRopes: () => true,
    emitSnapshot: vi.fn(),
    logText: '',
  } as unknown as Parameters<typeof circleOpponent>[0];
  const charge = vi.fn((n: number) => {
    u.sta -= n;
    return true;
  });
  expect(await circleOpponent(bout, u, target, 'front', charge)).toBe('done');
  expect(charge).toHaveBeenCalledExactlyOnceWith(plan.stamina);
  expect(u.sta).toBe(85 - plan.stamina);
  expect(frames.length).toBe(15);
  expect(target.sprite!.flipX).toBe(true);
  expect(target.stance).toBe('back');
  expect(matPoint(target.sprite!.x, target.sprite!.y, stage.ring)!.x).toBeCloseTo(plan.target.x);
  expect(matPoint(u.sprite!.x, u.sprite!.y, stage.ring)!.x).toBeCloseTo(plan.points.at(-1)!.x);
  expect(u.sprite!.flipX).toBe(false); // now faces right toward the fixed turned opponent
  expect(victimForMove(jab, u, target).stance).toBe('up');
  expect(circlePlan(u, target, 'front', stage.ring)).toBeUndefined();
});
test('insufficient stamina or stale scene refuses without walking; target movement interrupts without fabricated endpoint', async () => {
  const u = unit(500, false),
    target = unit(400, true, 'back');
  const stage = { ring: ring() },
    bout = {
      stage,
      match: { format: '1v1' },
      matchToken: {},
      scene: { isActive: () => true },
      hasRopes: () => true,
      emitSnapshot: vi.fn(),
      logText: '',
    } as unknown as Parameters<typeof circleOpponent>[0];
  hooks.walk.mockClear();
  u.sta = 0;
  expect(await circleOpponent(bout, u, target, 'front')).toBe('refused');
  expect(hooks.walk).not.toHaveBeenCalled();
  u.sta = 85;
  hooks.walk.mockImplementation(
    async (
      _b: unknown,
      man: CombatUnit,
      _x: unknown,
      _y: unknown,
      _ms: unknown,
      _run: unknown,
      project: (n: number) => { x: number; y: number }
    ) => {
      Object.assign(man.sprite!, project(0.2));
      target.sprite!.x += 30;
      Object.assign(man.sprite!, project(1));
    }
  );
  expect(await circleOpponent(bout, u, target, 'front')).toBe('interrupted');
  expect(hooks.walk).toHaveBeenCalledTimes(1);
  expect(u.sprite!.x).toBeGreaterThan(target.sprite!.x);
});

test('practice menu only offers a funded front reposition with a legal attack afterward', () => {
  const u = unit(500, false),
    target = unit(400, true, 'back');
  const stage = { ring: ring() };
  const bout = { stage, match: { format: '1v1' }, hasRopes: () => true, hold: null } as unknown as Parameters<
    typeof circleMenuOption
  >[0];
  const plan = circlePlan(u, target, 'front', stage.ring)!;
  expect(circleMenuOption(bout, u, target, 'front', [jab])?.key).toBe('circle:front');
  expect(circleMenuOption(bout, u, target, 'front', [jab], plan.stamina + jab.rules.stamina - 1)).toBeUndefined();
  expect(circleMenuOption(bout, u, target, 'front', [german])).toBeUndefined();
  expect(circleMenuOption(bout, u, target, 'rear', [german])).toBeUndefined();
  target.stance = 'down';
  expect(circleMenuOption(bout, u, target, 'front', [jab])).toBeUndefined();
});

test('rear route and genuine German Suplex use the same stamina tank and allowance, with no early debit', async () => {
  const u = unit(300, false),
    target = unit(400, true);
  target.hp = 100;
  u.turnStamina = { initial: 38, remaining: 38 };
  const r = ring(),
    plan = circlePlan(u, target, 'rear', r)!;
  const stage = { ring: r };
  const bout = {
    stage,
    match: { format: '1v1' },
    hasRopes: () => true,
    hold: null,
    matchToken: {},
    scene: { isActive: () => true },
    emitSnapshot: vi.fn(),
    logText: '',
  } as unknown as Parameters<typeof circleOpponent>[0] & Parameters<typeof circleMenuOption>[0];
  expect(whyNot(german, moverOf(u), victimForMove(german, u, target))).toBeTruthy();
  expect(circleMenuOption(bout, u, target, 'rear', [german], availableStamina(u))?.key).toBe('circle:rear');
  u.turnStamina.remaining = plan.stamina - 1;
  expect(await circleOpponent(bout, u, target, 'rear', (n) => debitStamina(u, n))).toBe('refused');
  expect(u.sta).toBe(85);
  u.turnStamina.remaining = 38;
  hooks.walk.mockImplementation(async (_b, man: CombatUnit, _x, _y, _ms, _run, project) => {
    Object.assign(man.sprite!, project(1));
  });
  expect(await circleOpponent(bout, u, target, 'rear', (n) => debitStamina(u, n))).toBe('done');
  expect(u.sta).toBe(85 - plan.stamina);
  expect(u.turnStamina.remaining).toBe(38 - plan.stamina);
  expect(target.sprite!.x).toBe(400);
  expect(target.sprite!.flipX).toBe(true);
  expect(whyNot(german, moverOf(u), victimForMove(german, u, target))).toBeNull();
  expect(debitStamina(u, german.rules.stamina)).toBe(true);
  expect(u.turnStamina.remaining).toBe(38 - plan.stamina - german.rules.stamina);
  expect(circlePlan(u, target, 'rear', r)).toBeUndefined();
});
