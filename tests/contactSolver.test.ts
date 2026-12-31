import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { readMove } from '../src/data/moveFile/check';
import { camelContactExample } from '../tools/moves/contactCamelExample';
import { solveContacts, type ContactProblem, type Point3 } from '../src/choreography/contactSolver';
import { skeletonEvaluator } from '../tools/moves/choreographyContactAdapter';
import { rig } from './support/rig';

const batProblem: ContactProblem = {
  controls: [
    { id: 'x', initial: 0, min: -0.4, max: 0.4, step: 0.05, unit: 'metres' },
    { id: 'yaw', initial: 0, min: -60, max: 60, step: 10, unit: 'degrees' },
  ],
  contacts: [
    { id: 'plant', a: 'foot', b: 'floor', hard: true, priority: 0, stiffness: 1, tolerance: 0 },
    { id: 'front-grip', a: 'front-hand', b: 'front-bat', hard: true, priority: 1, stiffness: 1, tolerance: 0.005 },
    { id: 'back-grip', a: 'back-hand', b: 'back-bat', hard: true, priority: 1, stiffness: 1, tolerance: 0.005 },
  ],
  evaluate: (v) => {
    const x = v.get('x') ?? 0,
      yaw = ((v.get('yaw') ?? 0) * Math.PI) / 180;
    const handle = (d: number): Point3 => [x + d * Math.cos(yaw), 1, d * Math.sin(yaw)];
    return new Map([
      ['foot', [0, 0, 0]],
      ['floor', [0, 0, 0]],
      ['front-hand', [0.2 + 0.3 * Math.cos(Math.PI / 6), 1, 0.15]],
      ['back-hand', [0.2 - 0.3 * Math.cos(Math.PI / 6), 1, -0.15]],
      ['front-bat', handle(0.3)],
      ['back-bat', handle(-0.3)],
    ]);
  },
  maxEvaluations: 300,
  maxRefinements: 6,
};
test('two-point rigid prop alignment is deterministic and leaves fixed ground support unchanged', () => {
  const result = solveContacts(batProblem);
  expect(result.status).toBe('satisfied');
  expect(result.residuals.every((r) => r.status === 'satisfied')).toBe(true);
  expect(result.controls.get('x')).toBeCloseTo(0.2, 2);
  expect(result.controls.get('yaw')).toBeCloseTo(30, 0);
  expect(result.residuals[0].distance).toBe(0);
  expect(solveContacts(batProblem)).toEqual(result);
});
test('unreachable goal is unmet with hard control limits and no silent plant displacement', () => {
  const result = solveContacts({
    ...batProblem,
    controls: batProblem.controls.map((c) => (c.id === 'x' ? { ...c, max: 0.06 } : c)),
    maxEvaluations: 20,
  });
  expect(result.status).toBe('unmet');
  expect(result.controls.get('x')).toBeLessThanOrEqual(0.06);
  expect(result.evaluations).toBeLessThanOrEqual(20);
  expect(result.residuals[0].distance).toBe(0);
});
test('hard anchor priority wins over soft objective and lower-priority incompatible hard goal', () => {
  const result = solveContacts({
    controls: [{ id: 'x', initial: 0, min: -1, max: 1, step: 0.1, unit: 'metres' }],
    contacts: [
      { id: 'plant', a: 'moving', b: 'ground', hard: true, priority: 0, tolerance: 0, stiffness: 1 },
      { id: 'grip', a: 'moving', b: 'grip', hard: true, priority: 1, tolerance: 0, stiffness: 1 },
      { id: 'style', a: 'moving', b: 'grip', hard: false, priority: -1, tolerance: 0, stiffness: 100 },
    ],
    evaluate: (v) =>
      new Map([
        ['moving', [v.get('x') ?? 0, 0, 0]],
        ['ground', [0, 0, 0]],
        ['grip', [1, 0, 0]],
      ]),
    maxEvaluations: 40,
    maxRefinements: 2,
  });
  expect(result.status).toBe('unmet');
  expect(result.controls.get('x')).toBe(0);
  expect(result.residuals.map((r) => r.status)).toEqual(['satisfied', 'unmet', 'unmet']);
});
test('unavailable or non-finite anchor is unknown, not a solved grip; malformed input fails', () => {
  expect(solveContacts({ ...batProblem, evaluate: () => new Map() })).toMatchObject({
    status: 'unknown',
    stop: 'missing-anchor',
    evaluations: 1,
  });
  expect(
    solveContacts({
      ...batProblem,
      evaluate: () =>
        new Map([
          ['foot', [Infinity, 0, 0]],
          ['floor', [0, 0, 0]],
        ]),
    })
  ).toMatchObject({ status: 'unknown' });
  expect(() => solveContacts({ ...batProblem, maxEvaluations: 0 })).toThrow(/budget/);
  expect(() => solveContacts({ ...batProblem, controls: [...batProblem.controls, batProblem.controls[0]] })).toThrow(
    /duplicate/
  );
});
test('skeleton adapter always reposes before angular adjustment and preserves limb length', () => {
  const man = rig();
  const evaluate = skeletonEvaluator(
    () => man.reset(),
    [{ id: 'arm', skeleton: man, bone: 'upperarm_l', axis: [0, 1, 0] }],
    [
      { id: 'joint', read: () => man.at('lowerarm_l') },
      { id: 'plant', read: () => man.at('foot_l') },
    ]
  );
  const started = evaluate(new Map([['arm', 0]]));
  const turned = evaluate(new Map([['arm', 45]]));
  expect(started.get('joint')).not.toEqual(turned.get('joint'));
  expect(started.get('plant')).toEqual(turned.get('plant'));
  expect(evaluate(new Map([['arm', 0]]))).toEqual(started);
});

test('held Camel Clutch adapter safely reposes a reference pair without editing the move file', () => {
  const parsed = readMove(JSON.parse(readFileSync('moves/camel_clutch.json', 'utf8')));
  if (!parsed.ok) throw Error(parsed.problems.join(';'));
  const source = JSON.stringify(parsed.move);
  const men = { attacker: rig(), defender: rig(1.08) };
  const result = camelContactExample(parsed.move, men);
  expect(result.residuals.filter((r) => r.id.endsWith('.plant')).every((r) => r.status === 'satisfied')).toBe(true);
  expect(result.residuals.filter((r) => r.id.endsWith('.grip')).every((r) => r.distance !== undefined)).toBe(true);
  expect(result.evaluations).toBeLessThanOrEqual(240);
  expect(camelContactExample(parsed.move, men)).toEqual(result);
  expect(JSON.stringify(parsed.move)).toBe(source);
});
test('a trial with unavailable anchor cannot replace a previously measured pose', () => {
  const problem: ContactProblem = {
    controls: [{ id: 'x', initial: 0, min: -1, max: 1, step: 1, unit: 'metres' }],
    contacts: [{ id: 'anchor', a: 'moving', b: 'fixed', tolerance: 0, hard: true, priority: 0, stiffness: 1 }],
    evaluate: (v) =>
      v.get('x') === 0
        ? new Map([
            ['moving', [1, 0, 0]],
            ['fixed', [0, 0, 0]],
          ])
        : new Map(),
    maxEvaluations: 3,
    maxRefinements: 0,
  };
  expect(solveContacts(problem)).toMatchObject({
    status: 'unmet',
    evaluations: 3,
    residuals: [{ status: 'unmet', distance: 1 }],
  });
});

test('fixed controls cannot cause an unbounded empty-refinement search', () => {
  expect(() => solveContacts({ ...batProblem, maxRefinements: Number.MAX_SAFE_INTEGER })).toThrow(/budget/);
  const result = solveContacts({
    ...batProblem,
    controls: batProblem.controls.map((c) => ({ ...c, min: c.initial, max: c.initial })),
    maxRefinements: 52,
  });
  expect(result).toMatchObject({ status: 'unmet', stop: 'resolution', evaluations: 1 });
});
