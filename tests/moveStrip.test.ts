import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, test } from 'vitest';
import fixture from './fixtures/body_slam.json';
import { readMove } from '../src/data/moveFile/check';
import type { Move } from '../src/data/moveFile/move';
import { momentAt } from '../src/data/moveFile/sample';
import { bodyCapsules } from '../src/scenes/three/fromFile/capsules';
import { setSurfaceProfile } from '../src/scenes/three/fromFile/modelFit';
import { poseAt } from '../src/scenes/three/fromFile/pose';
import { referenceSkeleton } from '../tools/moves/referenceRig';
import { referenceFrames, referenceStrip, stripMoments } from '../tools/moves/stripReference';
import { writeReferenceStrips } from '../tools/moves/stripReference.entry';

function example() {
  const checked = readMove(fixture);
  if (!checked.ok) throw Error(checked.problems.join('\n'));
  return structuredClone(checked.move);
}

test('strip preserves authored key names and times, fills short results in chronological order', () => {
  const base = example().results[0];
  const moments = stripMoments(base, 1);
  expect(moments).toEqual(base.poses.map((p) => ({ at: p.seconds, name: p.id })));
  const sparse = { ...base, poses: [base.poses[0], base.poses.at(-1)!] };
  const expanded = stripMoments(sparse);
  expect(expanded).toHaveLength(12);
  expect(expanded[0]).toEqual(moments[0]);
  expect(expanded.at(-1)).toEqual(moments.at(-1));
  expect(expanded.slice(1, -1).every((p) => p.name === '')).toBe(true);
  expect(expanded.every((p, i) => !i || p.at > expanded[i - 1].at)).toBe(true);
  expect(stripMoments({ ...sparse, poses: [base.poses[0]] })).toHaveLength(1);
});

test('offline pictures sample actual file poser, including size-pair overrides and both men', () => {
  const move = example();
  const result = move.results[0],
    pose = result.poses[0];
  const adjusted = structuredClone(pose.attacker);
  adjusted.hips.forward += 0.18;
  move.sizeOverrides = [
    { result: result.id, pose: pose.id, who: 'attacker', attackerSize: 'small', defenderSize: 'huge', man: adjusted },
  ];
  const medium = referenceFrames(move, result, 'medium', 'medium');
  const resized = referenceFrames(move, result, 'small', 'huge');
  expect(resized[0].shapes).not.toEqual(medium[0].shapes);
  expect(resized[0].shapes.filter((s) => s.who === 'attacker')).toHaveLength(17);
  expect(resized[0].shapes.filter((s) => s.who === 'defender')).toHaveLength(17);
  const frame = resized[resized.length - 2];
  const men = { attacker: referenceSkeleton(), defender: referenceSkeleton() };
  setSurfaceProfile(men.attacker, {});
  setSurfaceProfile(men.defender, {});
  poseAt(
    men,
    (seconds) => momentAt(move, result, seconds, 'small', 'huge'),
    frame.at,
    move.category,
    result.poses.find((p) => p.id === result.impact?.pose)?.seconds
  );
  expect(frame.shapes).toEqual([...bodyCapsules('attacker', men.attacker), ...bodyCapsules('defender', men.defender)]);
  expect(referenceFrames(move, result, 'small', 'huge')).toEqual(resized);
});

test('reference SVG labels every pose, impact, two fixed-scale world views and escapes names', () => {
  const move = example();
  move.name = '<Bad & Name>';
  const hit = move.results.find((r) => r.id === 'hit')!;
  const picture = referenceStrip(move, hit);
  expect(picture).toContain('&lt;Bad &amp; Name&gt;');
  expect(picture).not.toContain('<Bad');
  expect(picture).toContain('REFERENCE ONLY');
  expect(picture).toContain('SIDE: +X horizontal');
  expect(picture).toContain('FRONT: +Z horizontal');
  expect(picture).toContain('0.5 m');
  for (const p of hit.poses) expect(picture).toContain(p.seconds.toFixed(3) + 's ' + p.id);
  expect(picture).toContain(hit.impact?.pose + ' • IMPACT');
  expect(picture).not.toMatch(/NaN|Infinity/);
  expect(referenceStrip(move, hit)).toBe(picture);
});

test('offline command writes one file per authored result, reports missing poses and rejects invalid draft', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'reference-strip-test-'));
  try {
    mkdirSync(path.join(dir, 'moves'));
    const move: Move = { ...example(), id: 'strip_test', status: 'draft' };
    const file = path.join(dir, 'moves', 'strip_test.json');
    const write = () => writeFileSync(file, JSON.stringify(move));
    write();
    writeReferenceStrips(dir, ['strip_test', 'all', 'small', 'huge']);
    const folder = path.join(dir, 'node_modules/.cache');
    expect(readdirSync(folder).sort()).toEqual(
      ['blocked', 'hit', 'miss'].map((outcome) => `strip_test-${outcome}-reference-small-huge.svg`)
    );
    expect(readFileSync(path.join(folder, 'strip_test-hit-reference-small-huge.svg'), 'utf8')).toContain('small/huge');
    expect(() => writeReferenceStrips(dir, ['strip_test', 'hit', 'bad'])).toThrow(/size/);
    move.results = move.results.filter((r) => r.id === 'hit');
    write();
    expect(() => writeReferenceStrips(dir, ['strip_test', 'miss'])).toThrow(/no authored miss poses/);
    writeReferenceStrips(dir, ['strip_test', 'all']);
    move.results[0].impact = null;
    write();
    expect(() => writeReferenceStrips(dir, ['strip_test'])).toThrow(/a hit needs an impact/);
    move.results = [];
    move.sizeOverrides = [];
    write();
    expect(() => writeReferenceStrips(dir, ['strip_test', 'all'])).toThrow(/no authored poses/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
