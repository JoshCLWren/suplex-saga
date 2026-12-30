import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import type { Move } from '../src/data/moveFile/move';
import { readEditableMove } from '../tools/moves/editorDraftRead';
import { exportMove, type Selection } from '../tools/moves/editorEdit';
import { markReady } from '../tools/moves/editorTimeline';
import { applyDetail } from '../tools/moves/editorHandPose';

function fixture(): Move {
  const valid = readMove(JSON.parse(readFileSync('moves/top_rope_splash.json', 'utf8')));
  if (!valid.ok) throw Error(valid.problems.join('\n'));
  return { ...valid.move, id: 'local_splash', status: 'draft' };
}

/** A structurally navigable draft that fails the diving start rule after a drag. */
function brokenDraft(): Move {
  const doc = fixture();
  doc.results[0].poses[0].attacker.hips = { from: 'start', forward: 0, up: 1, right: 0 };
  return doc;
}

function selection(move: Move, pose: string, pairingOnly = false): Selection {
  return {
    result: move.results[0].id,
    pose,
    who: 'attacker',
    handle: 'hips',
    sizes: ['small', 'huge'],
    pairingOnly,
  };
}

test('head and hand detail edits keep a reopened rule-broken draft editable', () => {
  const doc = brokenDraft();
  expect(readMove(doc).ok).toBe(false);
  expect(readEditableMove(doc).ok).toBe(true);
  const pose = doc.results[0].poses[0].id;
  const original = structuredClone(doc);

  const head = applyDetail(doc, selection(doc, pose), { kind: 'head', nod: 12, turn: -5 });
  expect(head.results[0].poses[0].attacker.head).toEqual({ nod: 12, turn: -5 });
  expect(head.status).toBe('draft');
  expect(readEditableMove(head).ok).toBe(true);
  expect(readMove(head).ok).toBe(false);
  expect(() => markReady(head)).toThrow(/diving move starts/);
  expect(() => exportMove(head)).toThrow(/diving move starts/);

  const hand = applyDetail(doc, selection(doc, pose), { kind: 'hand', hand: 'rightHand', shape: 'fist' });
  expect(hand.results[0].poses[0].attacker.rightHand.shape).toBe('fist');
  expect(readEditableMove(hand).ok).toBe(true);
  expect(readMove(hand).ok).toBe(false);

  const paired = applyDetail(doc, selection(doc, pose, true), { kind: 'head', nod: 0, turn: 18 });
  expect(paired.results).toEqual(doc.results);
  expect(
    paired.sizeOverrides.find(
      (o) => o.pose === pose && o.who === 'attacker' && o.attackerSize === 'small' && o.defenderSize === 'huge'
    )?.man.head
  ).toEqual({ nod: 0, turn: 18 });
  expect(readEditableMove(paired).ok).toBe(true);
  expect(doc).toEqual(original);
});

test('invalid detail values and unusable timelines are still refused', () => {
  const doc = fixture();
  const pose = doc.results[0].poses[0].id;
  expect(() => applyDetail(doc, selection(doc, pose), { kind: 'head', nod: NaN, turn: 0 })).toThrow();
  expect(() => applyDetail(doc, selection(doc, pose), { kind: 'head', nod: 5000, turn: 0 })).toThrow(/at most 1080/);

  const duplicate = brokenDraft();
  duplicate.results[0].poses[1].id = duplicate.results[0].poses[0].id;
  expect(() => applyDetail(duplicate, selection(duplicate, pose), { kind: 'head', nod: 0, turn: 0 })).toThrow(
    /two poses/
  );
});
