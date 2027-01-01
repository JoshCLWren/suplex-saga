import { expect, test } from 'vitest';
import { captureReboundTraversal, projectReboundTraversal } from '../src/scenes/battle/reboundProjection';
import { planRebound, payRebound, REBOUND } from '../src/scenes/battle/reboundRules';

function ring(metre: number, centre: number, neutral: number) {
  return {
    nativeDepth: {
      at: (y: number) => (y - neutral) / metre,
      floor: (depth: number) => neutral + depth * metre,
      halfX: 3,
      halfZ: 2,
    },
    interiorAt: (y: number): readonly [number, number] => {
      const depth = (y - neutral) / metre;
      const half = (3 + depth * 0.1) * metre;
      return [centre - half, centre + half];
    },
  };
}
const phone = ring(60, 195, 430);
const landscape = ring(92, 422, 270);
const afterHud = ring(75, 195, 480);

test.each([1, -1] as const)(
  'same %s physical route contacts and exits the current ring after every reflow',
  (facing) => {
    const floor = 442; // +0.2m native depth
    const span = phone.interiorAt(floor);
    const x = facing === 1 ? span[0] + 2 * 60 : span[1] - 2 * 60;
    const foe = facing === 1 ? x + 2 * 60 : x - 2 * 60;
    const route = planRebound(x, foe, span, 60);
    if (!route) throw Error('expected plan');
    const u = { sta: 50 };
    expect(payRebound(u, route)).toBe(true);
    const traversal = captureReboundTraversal(route, x, floor, 430, 60, phone);
    for (const [geo, m, home] of [
      [phone, 60, 430],
      [landscape, 92, 270],
      [afterHud, 75, 480],
    ] as const) {
      const mid = projectReboundTraversal(traversal, 'approach', 0.5, home, m, geo)!;
      const contact = projectReboundTraversal(traversal, 'contact', 0.5, home, m, geo)!;
      const start = projectReboundTraversal(traversal, 'approach', 0, home, m, geo)!;
      const end = projectReboundTraversal(traversal, 'approach', 1, home, m, geo)!;
      const beginReturn = projectReboundTraversal(traversal, 'return', 0, home, m, geo)!;
      const exit = projectReboundTraversal(traversal, 'return', 1, home, m, geo)!;
      expect(((start.x - start.rope) * facing) / m).toBeCloseTo(2);
      expect(((mid.x - mid.rope) * facing) / m).toBeCloseTo((2 + REBOUND.backClearance) / 2);
      expect(end).toEqual(contact);
      expect(beginReturn).toEqual(contact);
      expect(((contact.x - contact.rope) * facing) / m).toBeCloseTo(REBOUND.backClearance);
      expect(((exit.x - exit.rope) * facing) / m).toBeCloseTo(REBOUND.backClearance + REBOUND.returnDistance);
      expect(contact.y).toBeCloseTo(home + 0.2 * m);
      expect(exit.y).toBe(contact.y);
      expect(geo.nativeDepth.at(exit.y)).toBeCloseTo(0.2);
    }
    expect(u.sta).toBe(50 - route.stamina);
    expect(projectReboundTraversal(traversal, 'return', 0.5, 0, 75, {})).toBeUndefined();
    expect(projectReboundTraversal(traversal, 'return', 1, 0, 75, { interiorAt: () => [0, 10] })).toBeUndefined();
  }
);
test('fallback depth offset is preserved when perspective projection is unavailable', () => {
  const route = planRebound(180, 300, [0, 400], 100);
  if (!route) throw Error('expected plan');
  const traversal = captureReboundTraversal(route, 180, 200, 180, 100, {});
  const point = projectReboundTraversal(traversal, 'contact', 1, 220, 50, { interiorAt: () => [10, 300] });
  expect(point).toEqual({ x: 19, y: 230, rope: 10 });
});
