import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import { dragPoint, exportMove, locked, type Selection } from '../tools/moves/editorEdit';
import { markReady, retime } from '../tools/moves/editorTimeline';

function fixture() {
  const r = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!r.ok) throw Error(r.problems.join('\n'));
  return r.move;
}
test('retime honours strict neighbours even at inexact millisecond boundaries', () => {
  const move = fixture(),
    r = move.results[0],
    key = r.poses[1].id;
  for (const end of [2.007, 2.011, 2.015, 2.019, 2.00701]) {
    r.poses[2].seconds = end;
    expect(retime(move, r.id, key, 1.5).results[0].poses[1].seconds).toBe(1.5);
    const latest = retime(move, r.id, key, 3).results[0].poses[1].seconds;
    expect(latest).toBeLessThan(end);
    expect((Math.round(latest * 1000) + 1) / 1000).toBeGreaterThanOrEqual(end);
  }
  r.poses[0].seconds = 1.001;
  r.poses[2].seconds = 1.0019;
  expect(retime(move, r.id, key, 1.0015)).toBe(move);
});
test('a gripping space-target hand only moves when explicitly released', () => {
  const move = fixture(),
    r = move.results[0],
    p = r.poses[0],
    h = p.attacker.leftHand;
  h.shape = 'grip';
  h.target = { kind: 'space', from: 'start', forward: 0, up: 1, right: 0.2 };
  const s: Selection = {
    result: r.id,
    pose: p.id,
    who: 'attacker',
    handle: 'leftHand',
    sizes: ['medium', 'medium'],
    pairingOnly: false,
  };
  const scale = { spread: 1, height: 1, corner: 0 };
  expect(locked(p.attacker, 'leftHand')).toBe(true);
  expect(dragPoint(move, s, [1, 1, 1], scale, false)).toBe(move);
  expect(dragPoint(move, s, [1, 1, 1], scale, true).results[0].poses[0].attacker.leftHand.shape).toBe('open');
});
test('export validates and preserves draft or explicitly Ready status', () => {
  const draft = fixture();
  expect(JSON.parse(exportMove({ ...draft, status: 'draft' })).status).toBe('draft');
  expect(JSON.parse(exportMove(markReady(draft))).status).toBe('ready');
  expect(() => exportMove({ ...draft, status: 'ready', results: [] })).toThrow();
});
test('local edits survive comparison and bundles must match the ID; local-only IDs never fetch', async () => {
  const { registerBundled, differentBundled } = await import('../tools/moves/editorBundledChoice');
  const old = fixture(),
    changed = { ...old, name: 'A newer bundled slam' };
  registerBundled(old.id);
  expect(await differentBundled(old, async () => changed)).toEqual(changed);
  expect(old.name).not.toBe(changed.name);
  expect(await differentBundled(old, async () => Object.fromEntries(Object.entries(old).reverse()))).toBeUndefined();
  await expect(differentBundled(old, async () => ({ ...changed, id: 'wrong_id' }))).rejects.toThrow(/different ID/);
  expect(
    await differentBundled({ ...old, id: 'unique_local_id' }, async () => {
      throw Error('unexpected fetch');
    })
  ).toBeUndefined();
});

test('a newer selection or an editor open invalidates every earlier request including repeated ids', async () => {
  const { selectionGate } = await import('../tools/moves/editorSelection');
  const gate = selectionGate(),
    first = gate.start(),
    second = gate.start();
  expect(first()).toBe(false);
  expect(second()).toBe(true);
  const opened = gate.start();
  expect(second()).toBe(false);
  expect(opened()).toBe(true);
});
