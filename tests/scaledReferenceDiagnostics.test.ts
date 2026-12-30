import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, test } from 'vitest';
import fixture from './fixtures/body_slam.json';
import { readMove } from '../src/data/moveFile/check';
import type { Capsule } from '../src/data/moveFile/clipping';
import { segmentDistance } from '../src/data/moveFile/clipping';
import { momentAt, type Size } from '../src/data/moveFile/sample';
import { length, sub } from '../src/data/moveFile/vec';
import { bodyCapsules } from '../src/scenes/three/fromFile/capsules';
import { measuredSize } from '../src/scenes/three/fromFile/modelFit';
import { poseAt } from '../src/scenes/three/fromFile/pose';
import { scanMove } from '../tools/moves/clipDiagnostics';
import { bindFloorPadding, floorWarnings, worstFloorViolations } from '../tools/moves/referenceFloor';
import { referenceSkeleton } from '../tools/moves/referenceRig';
import { referenceFrames, referenceStrip } from '../tools/moves/stripReference';
import { writeReferenceStrips } from '../tools/moves/stripReference.entry';

function example() {
  const read = readMove(fixture);
  if (!read.ok) throw Error(read.problems.join('\n'));
  return structuredClone(read.move);
}

test('scaled bind skeletons measure real different heights, bone spans and default capsule radii', () => {
  const small = referenceSkeleton('small'),
    medium = referenceSkeleton(),
    huge = referenceSkeleton('huge');
  expect(small.height()).toBeCloseTo(1.55);
  expect(medium.height()).toBeCloseTo(1.8);
  expect(huge.height()).toBeCloseTo(2.15);
  expect([small, medium, huge].map(measuredSize)).toEqual(['small', 'medium', 'huge']);
  const span = (rig: typeof small) => rig.span('thigh_l', 'calf_l');
  expect(span(small)).toBeCloseTo((span(medium) * (1.55 - 0.14)) / 1.66);
  expect(span(huge)).toBeCloseTo((span(medium) * (2.15 - 0.14)) / 1.66);
  const radius = (rig: typeof small) => bodyCapsules('attacker', rig).find((c) => c.part === 'head')?.radius;
  expect(radius(small)).toBeCloseTo((0.1 * 1.55) / 1.8);
  expect(radius(huge)).toBeCloseTo((0.1 * 2.15) / 1.8);
});

test('scaled strip poses real small/huge reach with matching override data; legacy flag still keeps medium rigs', () => {
  const move = example(),
    result = move.results[0],
    key = result.poses[0];
  const man = structuredClone(key.attacker);
  man.hips.up = 0.9;
  man.leftHand.target = { kind: 'body', who: 'defender', part: 'head', offset: { forward: 0, up: 0, right: 0 } };
  move.sizeOverrides = [
    { result: result.id, pose: key.id, who: 'attacker', attackerSize: 'small', defenderSize: 'huge', man },
  ];
  const smallHuge = referenceFrames(move, result, 'small', 'huge', true)[0];
  const legacy = referenceFrames(move, result, 'small', 'huge')[0];
  const rig = { attacker: referenceSkeleton('small'), defender: referenceSkeleton('huge') };
  poseAt(rig, (t) => momentAt(move, result, t, 'small', 'huge'), key.seconds, move.category);
  expect(rig.attacker.at('pelvis')[1]).toBeCloseTo((0.9 * 1.55) / 1.8);
  expect(smallHuge.shapes).toEqual([
    ...bodyCapsules('attacker', rig.attacker),
    ...bodyCapsules('defender', rig.defender),
  ]);
  const find = (shapes: Capsule[], who: Capsule['who'], part: Capsule['part']) => {
    const c = shapes.find((s) => s.who === who && s.part === part);
    if (!c) throw Error('missing capsule');
    return c;
  };
  const gap = (shapes: Capsule[]) => {
    const hand = find(shapes, 'attacker', 'left_hand'),
      head = find(shapes, 'defender', 'head');
    return segmentDistance(hand.start, hand.end, head.start, head.end) - hand.radius - head.radius;
  };
  expect(gap(smallHuge.shapes)).toBeGreaterThan(gap(legacy.shapes) + 0.1);
  const thigh = find(smallHuge.shapes, 'attacker', 'left_thigh');
  expect(length(sub(thigh.end, thigh.start))).toBeCloseTo(rig.attacker.span('thigh_l', 'calf_l'));
  expect(referenceStrip(move, result, 'small', 'huge', true)).toContain('scaled reference rigs: 1.55 m / 2.15 m');
  expect(referenceStrip(move, result, 'small', 'huge')).toContain('1.80 m reference rigs');
});

test('floor report allows ordinary sole padding, ignores raised/perched envelopes, identifies excessive depth', () => {
  const shapes = bodyCapsules('attacker', referenceSkeleton('huge'));
  const padding = bindFloorPadding(shapes);
  expect(floorWarnings(shapes, padding)).toEqual([]);
  const c: Capsule = { who: 'defender', part: 'chest', start: [0, 0.02, 0], end: [1, 0.03, 0], radius: 0.15 };
  const warn = floorWarnings([c], padding);
  expect(warn).toHaveLength(1);
  expect(warn[0].depthMetres).toBeCloseTo(0.13);
  expect(warn[0].allowanceMetres).toBeCloseTo(0.03);
  expect(floorWarnings([{ ...c, start: [1, 1.3, 0], end: [1.5, 1.3, 0] }], padding)).toEqual([]);
  const foot = shapes.find((s) => s.part === 'left_foot');
  if (!foot) throw Error('missing foot');
  expect(floorWarnings([{ ...foot, start: [0, -0.2, 0] }], padding)).toHaveLength(1);
});

test('scaled scan detects a genuine floor problem in posed output and bounds report by outcome/role', () => {
  const move = example();
  const pose = move.results[0].poses[0];
  pose.attacker.hips.up = -0.2;
  pose.defender.hips.up = -0.15;
  const options: { attackerSize: Size; defenderSize: Size } = { attackerSize: 'small', defenderSize: 'huge' };
  const ordinary = [...scanMove(move, options)];
  expect(ordinary.every((s) => s.floor === undefined)).toBe(true);
  const samples = [...scanMove(move, { ...options, scaledReference: true })];
  expect(samples[0].floor?.some((f) => f.who === 'attacker' && f.depthMetres > 0.15)).toBe(true);
  expect(samples[0].floor?.some((f) => f.who === 'defender' && f.depthMetres > 0.15)).toBe(true);
  const peaks = worstFloorViolations(samples);
  expect(peaks.length).toBeLessThanOrEqual(2 * move.results.length);
  expect(peaks.some((p) => p.outcome === 'hit' && p.who === 'attacker' && p.pose === pose.id)).toBe(true);
  expect(peaks.some((p) => p.outcome === 'hit' && p.who === 'defender')).toBe(true);
  expect(worstFloorViolations(samples)).toEqual(peaks);
});

test('scaled command file names do not overwrite the original reference outputs', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'scaled-strip-'));
  try {
    mkdirSync(path.join(dir, 'moves'));
    const move = example();
    writeFileSync(path.join(dir, 'moves', `${move.id}.json`), JSON.stringify(move));
    const args = [move.id, 'hit', 'small', 'huge'];
    writeReferenceStrips(dir, args);
    writeReferenceStrips(dir, args, true);
    const read = (mode: string) =>
      readFileSync(path.join(dir, 'node_modules/.cache', `${move.id}-hit-${mode}-small-huge.svg`), 'utf8');
    expect(read('reference')).toContain('1.80 m reference rigs');
    expect(read('scaled-reference')).toContain('scaled reference rigs: 1.55 m / 2.15 m');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
