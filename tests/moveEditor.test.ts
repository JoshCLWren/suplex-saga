import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import {
  axisAngle,
  borrow,
  camel,
  copyPair,
  createDraft,
  dropKey,
  keyAt,
  lerpPair,
  multiply,
  pairAt,
  putKey,
  retimeKey,
  setLength,
  sheetFromWorld,
  slerp,
  toBlenderPos,
  toBlenderQuat,
  type Pair,
  type Pose,
  type Quat,
} from '../tools/move-editor/model.js';

const identity: Quat = [0, 0, 0, 1];
const pose = (x: number): Pose => ({
  root: { pos: [x, 0, 0], quat: identity },
  bones: { pelvis: identity, Head: identity },
});
const pair = (x: number): Pair => ({ A: pose(x), B: pose(x + 1) });

describe('move editor poses', () => {
  test('quaternions compose and slerp', () => {
    const half = axisAngle([0, 1, 0], Math.PI / 2);
    const full = multiply(half, half);
    expect(full[1]).toBeCloseTo(1, 6);
    expect(full[3]).toBeCloseTo(0, 6);
    const quarter = slerp(identity, full, 0.5);
    expect(quarter[1]).toBeCloseTo(Math.SQRT1_2, 6);
    expect(quarter[3]).toBeCloseTo(Math.SQRT1_2, 6);
  });

  test('pairAt interpolates between keys and clamps at the ends', () => {
    const draft = createDraft('probe');
    putKey(draft, 0, pair(0));
    putKey(draft, 10, pair(10));
    expect(pairAt(draft, -5)!.A.root.pos[0]).toBe(0);
    expect(pairAt(draft, 15)!.A.root.pos[0]).toBe(10);
    expect(pairAt(draft, 5)!.A.root.pos[0]).toBe(5);
    expect(pairAt(draft, 5)!.B.root.pos[0]).toBe(6);
  });

  test('keys can be added, dropped and retimed; the length follows', () => {
    const draft = createDraft('probe');
    setLength(draft, 0);
    putKey(draft, 0, pair(0));
    putKey(draft, 12, pair(12));
    expect(draft.length).toBe(12);
    expect(keyAt(draft, 12)).toBe(1);
    retimeKey(draft, 12, 20);
    expect(draft.keys.map((k) => k.frame)).toEqual([0, 20]);
    expect(draft.length).toBe(20);
    dropKey(draft, 0);
    expect(draft.keys.map((k) => k.frame)).toEqual([20]);
  });

  test('borrow copies a range from another move to the current frame', () => {
    const source = [
      { frame: 0, pair: pair(0) },
      { frame: 5, pair: pair(5) },
      { frame: 10, pair: pair(10) },
    ];
    const draft = createDraft('probe');
    setLength(draft, 0);
    putKey(draft, 0, pair(100));
    borrow(draft, source, 2, 8, 4);
    expect(draft.keys.map((k) => k.frame)).toEqual([0, 4, 7, 10]);
    expect(pairAt(draft, 4)!.A.root.pos[0]).toBe(2);
    expect(pairAt(draft, 10)!.A.root.pos[0]).toBe(8);
    expect(draft.length).toBe(10);
  });

  test('copyPair does not alias its source', () => {
    const original = pair(0);
    const copy = copyPair(original);
    copy.A.root.pos[0] = 99;
    copy.A.bones.pelvis[0] = 1;
    expect(original.A.root.pos[0]).toBe(0);
    expect(original.A.bones.pelvis[0]).toBe(0);
    expect(lerpPair(original, original, 0.5).A.root.pos[0]).toBe(0);
  });
});

describe('move editor sheet export', () => {
  test('turns glTF up into the sheet Z-up frame', () => {
    expect(toBlenderPos([1, 2, 3])).toEqual([1, -3, 2]);
    const q = toBlenderQuat([0, Math.SQRT1_2, 0, Math.SQRT1_2]);
    expect(q[0]).toBe(0);
    expect(q[1]).toBe(0);
    expect(q[2]).toBeCloseTo(Math.SQRT1_2, 4);
    expect(q[3]).toBeCloseTo(Math.SQRT1_2, 4);
  });

  test('names the move and its two actions', () => {
    expect(camel('snap_suplex')).toBe('SnapSuplex');
    const draft = { ...createDraft('snap_suplex'), length: 20 };
    const sheet = sheetFromWorld(draft, [
      { frame: 0, A: { root: [0, 0, 0], rot: identity, bones: {} }, B: { root: [1, 0, 0], rot: identity, bones: {} } },
    ]);
    expect(sheet.move).toBe('snap_suplex');
    expect(sheet.family).toBe('pose');
    expect(sheet.actions).toEqual({ A: 'SnapSuplex_A', B: 'SnapSuplex_B' });
    expect(sheet.keys[0].B.root).toEqual([1, 0, 0]);
  });

  test('the editor never calls itself a chain', () => {
    const dir = new URL('../tools/move-editor/', import.meta.url);
    for (const name of readdirSync(dir)) {
      if (!/\.(js|mjs|html|css)$/.test(name)) continue;
      const text = readFileSync(new URL(name, dir), 'utf8');
      expect(/\bchain\b/i.test(text), name).toBe(false);
    }
  });
});
