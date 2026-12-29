import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import { momentAt } from '../src/data/moveFile/sample';
import { addKey, retime } from '../tools/moves/editorTimeline';
function fixture() {
  const r = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!r.ok) throw Error(r.problems.join('\n'));
  return r.move;
}
test('moving a pause preserves strict fractional suffix gaps and the previous key', () => {
  const doc = fixture(),
    r = doc.results[0];
  r.poses[1].seconds = 1.001;
  r.poses[2].seconds = 1.1;
  r.poses[3].seconds = 1.1003;
  const n = retime(doc, r.id, r.poses[2].id, -10).results[0];
  expect(n.poses[2].seconds).toBeGreaterThan(1.001);
  expect(n.poses[3].seconds - n.poses[2].seconds).toBeCloseTo(0.0003, 9);
});
test('insertion uses runtime easing and the size-specific sampled pose', () => {
  const doc = fixture(),
    r = doc.results[0],
    p = r.poses[0],
    q = r.poses[1];
  q.ease = 'snap';
  const swapped = structuredClone(p.attacker);
  swapped.hips.up += 0.2;
  doc.sizeOverrides.push({
    result: r.id,
    pose: p.id,
    who: 'attacker',
    attackerSize: 'small',
    defenderSize: 'huge',
    man: swapped,
  });
  const t = Math.round(q.seconds * 0.6 * 1000) / 1000;
  const base = momentAt({ ...doc, sizeOverrides: [] }, r, t, 'medium', 'medium');
  const special = momentAt(doc, r, t, 'small', 'huge');
  expect(base.share).toBe(0);
  const { move, key } = addKey(doc, r.id, t);
  const inserted = move.results[0].poses.find((v) => v.id === key);
  expect(inserted?.attacker).toEqual(base.from.attacker);
  const pair = move.sizeOverrides.find(
    (o) => o.pose === key && o.who === 'attacker' && o.attackerSize === 'small' && o.defenderSize === 'huge'
  );
  expect(pair?.man).toEqual(special.from.attacker);
});

test('a speed-up interpolation uses eased coordinates rather than the raw elapsed fraction', () => {
  const doc = fixture(),
    r = doc.results[0],
    first = r.poses[0],
    next = r.poses[1];
  next.ease = 'speed_up';
  const t = next.seconds / 2;
  const expected = first.attacker.hips.up + (next.attacker.hips.up - first.attacker.hips.up) * 0.25;
  const { move, key } = addKey(doc, r.id, t);
  expect(move.results[0].poses.find((p) => p.id === key)?.attacker.hips.up).toBeCloseTo(expected, 9);
});

test('crossing from a corner to the start keeps the displayed position at the inserted key', () => {
  const parsed = readMove(JSON.parse(readFileSync('moves/top_rope_splash.json', 'utf8')));
  if (!parsed.ok) throw Error(parsed.problems.join('\n'));
  const doc = parsed.move,
    r = doc.results[0];
  const t = 0.405;
  const { move, key } = addKey(doc, r.id, t);
  const p = move.results[0].poses.find((p) => p.id === key);
  expect(p?.attacker.hips.from).toBe('start');
  expect(p?.attacker.hips.forward).toBeCloseTo(-0.685, 9);
  expect(p?.attacker.hips.up).toBeCloseTo(2.2125, 9);
});

test('mixed anchors preserve actual size-pair world coordinates and fixed space targets', async () => {
  const { worldPoint, cornerX } = await import('../src/scenes/three/fromFile/pose');
  const { mix } = await import('../src/data/moveFile/vec');
  const parsed = readMove(JSON.parse(readFileSync('moves/top_rope_splash.json', 'utf8')));
  if (!parsed.ok) throw Error(parsed.problems.join('\n'));
  const doc = parsed.move,
    r = doc.results[0],
    coil = r.poses[1],
    flight = r.poses[2];
  const scales = [0.88, 1.13] as const,
    spread = (scales[0] + scales[1]) / 2,
    corner = cornerX(doc.category);
  const man = structuredClone(coil.attacker);
  man.hips.up += 0.1;
  man.leftHand.target = { kind: 'space', from: 'corner', forward: 0.2, up: 2.3, right: 0.25 };
  flight.attacker.leftHand.target = { kind: 'space', from: 'start', forward: -0.3, up: 2.4, right: 0.1 };
  doc.sizeOverrides.push({
    result: r.id,
    pose: coil.id,
    who: 'attacker',
    attackerSize: 'small',
    defenderSize: 'huge',
    man,
  });
  const at = momentAt(doc, r, 0.405, 'small', 'huge');
  const added = addKey(doc, r.id, 0.405, scales);
  const exact = momentAt(added.move, added.move.results[0], 0.405, 'small', 'huge');
  const w = (p: typeof man.hips) => worldPoint(p, corner, spread, scales[0]);
  const expectWorld = (actual: readonly number[], wanted: readonly number[]) =>
    actual.forEach((value, i) => expect(value).toBeCloseTo(wanted[i], 10));
  expectWorld(w(exact.from.attacker.hips), mix(w(at.from.attacker.hips), w(at.to.attacker.hips), at.share));
  const a = at.from.attacker.leftHand.target,
    b = at.to.attacker.leftHand.target,
    actual = exact.from.attacker.leftHand.target;
  if (a.kind !== 'space' || b.kind !== 'space' || actual.kind !== 'space') throw Error('Expected space targets');
  expectWorld(w(actual), mix(w(a), w(b), at.share));
});
