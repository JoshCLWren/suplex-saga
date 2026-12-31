import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { readMove } from '../src/data/moveFile/check';
import { physicalModel } from '../tools/moves/physicalModel';
import { defaults, physicalScan } from '../tools/moves/physicalCheck';
import {
  surfaceTree,
  distanceBetweenSurfaces,
  surfaceIntersections,
  triangleInRegion,
  SampleSurfaceCache,
} from '../tools/moves/physicalBVH';
import { activeSurfacePairs, windowClassifier, physicalExitCode } from '../tools/moves/physicalBvhFindings';
import type { SurfaceTriangle } from '../tools/moves/physicalCrossing';
import type { Vec } from '../src/data/moveFile/vec';

function triangle(id: number, bone: string, vertices: SurfaceTriangle['vertices']): SurfaceTriangle {
  const influences = [{ bone, weight: 1 }];
  return {
    mesh: 'fixture',
    meshOrdinal: 0,
    triangleOrdinal: id,
    vertices,
    influences: [influences, influences, influences],
  };
}
const flat = triangle(11, 'lowerarm_r', [
  [-1, 0, -1],
  [1, 0, -1],
  [0, 0, 1],
]);
const through = triangle(22, 'spine_03', [
  [0, -1, 0],
  [0, 1, 0],
  [0.5, 1, 0],
]);
const shift = (t: SurfaceTriangle, offset: Vec, id: number): SurfaceTriangle => {
  const move = (v: Vec): Vec => [v[0] + offset[0], v[1] + offset[1], v[2] + offset[2]];
  return { ...t, triangleOrdinal: id, vertices: [move(t.vertices[0]), move(t.vertices[1]), move(t.vertices[2])] };
};
test('library reports proper crossing, disjoint bounds and exact triangle distance (not nearest vertices)', () => {
  const a = surfaceTree([flat]),
    b = surfaceTree([through]),
    far = surfaceTree([shift(flat, [0, 0.22, 0], 33)]);
  expect(surfaceIntersections(a, b, () => undefined)).toMatchObject({
    coverage: 'surface-queried',
    count: 1,
    matched: 0,
    other: { first: { triangleOrdinal: 11 }, second: { triangleOrdinal: 22 } },
  });
  expect(surfaceIntersections(a, far, () => undefined)).toMatchObject({ coverage: 'disjoint-bounds', count: 0 });
  expect(distanceBetweenSurfaces(a, far)).toMatchObject({
    kind: 'distance',
    metres: 0.22,
    first: { triangleOrdinal: 11 },
    second: { triangleOrdinal: 33 },
  });
  expect(distanceBetweenSurfaces(undefined, far)).toMatchObject({ kind: 'unknown' });
});
test('explicit local window mask classifies matching part only and never hides other intersections', () => {
  const a = surfaceTree([flat, triangle(12, 'Head', flat.vertices)]),
    b = surfaceTree([through]);
  const mask = windowClassifier([
    { id: 'cue', role: 'attacker', part: 'right_forearm', otherRole: 'defender', otherPart: 'chest' },
  ]);
  const result = surfaceIntersections(a, b, mask);
  expect(result).toMatchObject({
    coverage: 'surface-queried',
    count: 2,
    matched: 1,
    intended: { intendedWindow: 'cue' },
    other: { first: { triangleOrdinal: 12 } },
  });
  expect(surfaceIntersections(a, b, windowClassifier([]))).toMatchObject({ count: 2, matched: 0 });
  expect(surfaceIntersections(a, b, mask, 1)).toMatchObject({ coverage: 'budget-exhausted', tested: 1 });
  expect(
    triangleInRegion(
      { ...flat, influences: [[{ bone: 'lowerarm_r', weight: 1 }], [], [{ bone: 'lowerarm_r', weight: 1 }]] },
      new Set(['lowerarm_r'])
    )
  ).toBe(false);
});
test('contained closed box has no surface crossing but overlapping bounds do not certify clearance', () => {
  // Independent box triangles, small box completely contained inside larger.
  function box(half: number) {
    const x = [-half, half];
    const corners: Vec[] = x.flatMap((a) => x.flatMap((b) => x.map((c): Vec => [a, b, c])));
    const faces = [
      [0, 1, 3, 2],
      [4, 6, 7, 5],
      [0, 4, 5, 1],
      [2, 3, 7, 6],
      [0, 2, 6, 4],
      [1, 5, 7, 3],
    ];
    return faces.flatMap(([a, b, c, d], i) => [
      triangle(i * 2, 'box', [corners[a], corners[b], corners[c]]),
      triangle(i * 2 + 1, 'box', [corners[a], corners[c], corners[d]]),
    ]);
  }
  const outer = surfaceTree(box(1)),
    inner = surfaceTree(box(0.2));
  expect(surfaceIntersections(outer, inner, () => undefined)).toMatchObject({ coverage: 'surface-queried', count: 0 });
  const gap = distanceBetweenSurfaces(outer, inner);
  expect(gap.kind).toBe('distance');
  if (gap.kind === 'distance') expect(gap.metres).toBeCloseTo(0.8);
  expect(physicalExitCode([{ status: 'pass' }], true)).toBe(2);
  expect(physicalExitCode([{ status: 'unknown' }], false)).toBe(0);
  expect(physicalExitCode([{ status: 'fail' }], true)).toBe(1);
});
test('region trees cache within only one immutable sample and actual triangle provenance survives BVH reordering', () => {
  const X = Array.from({ length: 20 }, (_, i) => shift(flat, [10 + i * 5, 0, 0], 100 + i));
  const a = new SampleSurfaceCache([...X, flat]),
    b = new SampleSurfaceCache([
      shift(flat, [0, 0.13, 0], 90),
      ...X.map((t) => shift(t, [0, 3, 0], t.triangleOrdinal ?? 0)),
    ]);
  const aa = a.region(['lowerarm_r']),
    bb = b.region(['lowerarm_r']);
  expect(a.region(['lowerarm_r', 'lowerarm_r'])).toBe(aa);
  const result = distanceBetweenSurfaces(aa, bb);
  expect(result).toMatchObject({ kind: 'distance', first: { triangleOrdinal: 11 }, second: { triangleOrdinal: 90 } });
  if (result.kind === 'distance') expect(result.metres).toBeCloseTo(0.13);
  a.dispose();
  b.dispose();
});
test('named active support and explicit impact probes retain provenance', () => {
  const support: Parameters<typeof activeSurfacePairs>[0][number] = {
    id: 'support',
    hold: 'support',
    who: 'attacker',
    part: 'right_forearm',
    against: { kind: 'body', who: 'defender', part: 'chest', offset: { forward: 0, up: 0, right: 0 } },
    fromPose: 'lift',
    toPose: 'held',
  };
  const pairs = activeSurfacePairs([support], []);
  expect(windowClassifier(pairs)(flat, through)).toBe('support');
  expect(windowClassifier(activeSurfacePairs([], []))(flat, through)).toBeUndefined();
});
test('actual source-quality models: wide selected impact region is measured and reports bounded coverage', async () => {
  const read = readMove(JSON.parse(readFileSync('moves/iron_forearm.json', 'utf8')));
  if (!read.ok) throw Error(read.problems.join(';'));
  const [attacker, defender] = await Promise.all([physicalModel('kojiro-sakamoto'), physicalModel('tane-whakatau')]);
  const run = () =>
    [
      ...physicalScan(
        read.move,
        { attacker, defender },
        { ...defaults, outcome: 'hit', key: 'impact', bvh: true, bvhPairBudget: 10000 }
      ),
    ].filter((f) => f.evidence === 'bvh-triangle');
  const result = run(),
    second = run();
  expect(result).toEqual(second);
  expect(result.find((f) => f.contactId === 'forearm')).toMatchObject({
    status: 'pass',
    firstTriangle: expect.any(Object),
    secondTriangle: expect.any(Object),
  });
  expect(result.find((f) => f.category === 'overlap')).toMatchObject({
    status: 'unknown',
    triangleCoverage: expect.any(String),
  });
}, 20000);
