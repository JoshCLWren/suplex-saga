import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import type { Man } from '../src/data/moveFile/body';
import { about, dot, length, sub, turn } from '../src/data/moveFile/vec';
import { worldPoint } from '../src/scenes/three/fromFile/pose';
import { pairGeometry, pairScales, referenceScale } from '../tools/moves/editorPairGeometry';
import { rotateSteps, type Rotation } from '../tools/moves/editorRotate';

function fixture() {
  const read = readMove(JSON.parse(readFileSync('moves/top_rope_splash.json', 'utf8')));
  if (!read.ok) throw Error(read.problems.join('\n'));
  const doc = read.move,
    r = doc.results[0],
    p = r.poses[0],
    m = structuredClone(p.defender);
  m.hips = { from: 'corner', forward: 0.2, up: 1.95, right: 0.15 };
  m.leftHand.target = { kind: 'space', from: 'corner', forward: 0.2, up: 2.35, right: 0.45 };
  doc.sizeOverrides.push({
    result: r.id,
    pose: p.id,
    who: 'defender',
    attackerSize: 'small',
    defenderSize: 'huge',
    man: m,
  });
  return { doc, r, p, m };
}
function vector(m: Man, g: ReturnType<typeof pairGeometry>) {
  const t = m.leftHand.target;
  if (t.kind !== 'space') throw Error('Expected space target');
  return sub(worldPoint(t, g.corner, g.spread, g.height), worldPoint(m.hips, g.corner, g.spread, g.height));
}
const desired = ['small', 'huge'] as const;
function verify(before: Man, after: Man, g: ReturnType<typeof pairGeometry>) {
  const a = vector(before, g),
    b = vector(after, g);
  expect(length(b)).toBeCloseTo(length(a), 10);
  expect(dot(a, b)).toBeCloseTo(0, 10);
  turn(about([1, 0, 0], 90), a).forEach((v, i) => expect(b[i]).toBeCloseTo(v, 10));
}
test('other-size overrides rotate in their own representative pair geometry', () => {
  const { doc, r, p, m } = fixture();
  const current = ['medium', 'medium'] as const,
    scales = [1, 1] as const;
  const request: Rotation = {
    outcome: r.id,
    key: p.id,
    who: 'defender',
    axis: 'forward',
    turn: 90,
    later: false,
    scales,
    sizes: current,
  };
  const moved = rotateSteps(doc, request);
  const after = moved.sizeOverrides.find(
    (o) => o.pose === p.id && o.attackerSize === desired[0] && o.defenderSize === desired[1]
  )?.man;
  if (!after) throw Error('Missing override');
  verify(m, after, pairGeometry(doc.category, 'defender', scales, current, desired));
});
test('when the selected pairing is the override, exact measured scales take precedence', () => {
  const { doc, r, p, m } = fixture(),
    scales = [0.6, 1] as const;
  const request: Rotation = {
    outcome: r.id,
    key: p.id,
    who: 'defender',
    axis: 'forward',
    turn: 90,
    later: false,
    scales,
    sizes: desired,
  };
  const moved = rotateSteps(doc, request);
  const after = moved.sizeOverrides.find(
    (o) => o.pose === p.id && o.attackerSize === desired[0] && o.defenderSize === desired[1]
  )?.man;
  if (!after) throw Error('Missing override');
  verify(m, after, pairGeometry(doc.category, 'defender', scales, desired, desired));
  expect(pairScales(scales, desired, ['small', 'medium'])).toEqual([0.6, referenceScale('medium')]);
});

test('report fixture quantifies the old wrong-frame rotation and the known real pair preserves it', async () => {
  const { rotateMan } = await import('../tools/moves/editorRotate');
  const { doc, m } = fixture(),
    measured = [0.6, 1] as const;
  const known = pairGeometry(doc.category, 'defender', measured, desired, desired);
  const wrong = pairGeometry(doc.category, 'defender', [1, 1], ['medium', 'medium'], ['medium', 'medium']);
  const a = vector(m, known),
    b = vector(rotateMan(m, 'forward', 90, wrong), known);
  expect(length(a)).toBeCloseTo(0.466, 3);
  expect(length(b)).toBeCloseTo(0.439, 3);
  expect(dot(a, b) / (length(a) * length(b))).toBeCloseTo(-0.211, 3);
});
