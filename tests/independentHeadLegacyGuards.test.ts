import { expect, test } from 'vitest';
import jab from '../moves/quick_jabs.json';
import forearm from '../moves/heavy_forearm.json';
import { readMove } from '../src/data/moveFile/check';
import type { Move, Result } from '../src/data/moveFile/move';
import { planTransition } from '../tools/moves/segments/transitions';
import { transitionEntries, transitionAssemblyProblems } from '../tools/moves/segments/transitionTree';
import { boundary, protectedKeys } from '../tools/moves/segments/contracts';
import { phases } from '../tools/moves/segments/phases';
import { decompose } from '../tools/moves/segments/extract';
import { sharedPrefixes } from '../tools/moves/segments/actorReuse';
import { intermediateLibrary } from '../tools/moves/segments/intermediateLibrary';
import { actorTracks, splitHandTracks, alignedResult, alignedHandResult } from '../tools/moves/actorTracks';
import { hitOf, rowsOf, copyDraft, seedOutcome, assembleDraft } from '../tools/moves/editorCreate';
import { poseLibrary } from '../tools/moves/editorPoseLibrary';
import { startHit } from '../tools/moves/editorStartHit';
import { readEditableMove, navigable } from '../tools/moves/editorDraftRead';
import { retime, addKey, removeKey } from '../tools/moves/editorTimeline';
import { exportMove } from '../tools/moves/editorEdit';
import { inspectMoveTree, treeDraft } from '../tools/moves/editorTreePreview';
import { readMoveTree } from '../tools/moves/treeCompile';
const failure = /Independent head tracks/;
function fixture(raw: unknown = jab) {
  const read = readMove(raw);
  if (!read.ok) throw Error(read.problems.join('; '));
  return structuredClone(read.move);
}
function attach(m: Move, result: Result) {
  for (const p of result.poses) p.attacker.head.nod = 0;
  for (const o of m.sizeOverrides) if (o.result === result.id && o.who === 'attacker') o.man.head.nod = 0;
  result.headTracks = [
    {
      kind: 'head_nod',
      who: 'attacker',
      id: 'nod',
      keys: [
        { seconds: 0, ease: 'steady', value: 0 },
        { seconds: result.poses.at(-1)!.seconds, ease: 'steady', value: 60 },
      ],
    },
  ];
}
test('tracked outgoing head cannot be silently coalesced with a zero-head incoming seam', () => {
  const a = fixture(),
    b = fixture();
  function flat(m: Move) {
    const r = m.results.find((r) => r.id === 'miss')!,
      p = structuredClone(r.poses[0]);
    p.attacker.head.nod = 0;
    r.poses = [
      { ...p, id: 'start', seconds: 0, ease: 'steady' },
      { ...structuredClone(p), id: 'end', seconds: 0.2, ease: 'steady' },
    ];
    r.contacts = [];
    r.props = [];
    r.heldPose = null;
    r.impact = null;
    m.sizeOverrides = [];
    m.status = 'draft';
    return r;
  }
  const r = flat(a);
  flat(b);
  const choice = (move: Move) => ({ move, result: 'miss' as const, segment: 'static', from: 'start', to: 'end' });
  const request = {
    exit: choice(a),
    entry: choice(b),
    frame: 'shared' as const,
    geometry: {
      attackerModel: 'a',
      defenderModel: 'b',
      sizes: { attacker: 'medium' as const, defender: 'medium' as const },
      spread: 1,
      height: { attacker: 1, defender: 1 },
      corner: 2,
    },
  };
  const untracked = planTransition(request);
  expect(untracked.kind).toBe('direct');
  if (untracked.kind === 'needs_intermediate') throw Error(untracked.reason);
  const emitted = transitionEntries(untracked, 'seam', 'end', 0.2);
  attach(a, r);
  expect(transitionAssemblyProblems(untracked, emitted, r)).toEqual([expect.stringMatching(failure)]);
  expect(planTransition(request)).toMatchObject({
    kind: 'needs_intermediate',
    disposition: 'unknown',
    code: 'unsupported-independent-tracks',
  });
  expect(() => boundary(r, 'end')).toThrow(failure);
  expect(() => protectedKeys(r, r.poses, a)).toThrow(failure);
  expect(() => phases(a.id, r)).toThrow(failure);
  expect(() => decompose(a, [])).toThrow(failure);
  expect(() => sharedPrefixes(a)).toThrow(failure);
  expect(() => actorTracks(r)).toThrow(failure);
  expect(() => splitHandTracks(r)).toThrow(failure);
  expect(() => alignedResult(r, [])).toThrow(failure);
  expect(() => alignedHandResult(r, [])).toThrow(failure);
});
test('tracked editor document stays out of legacy editing, slicing, seeds and timeline mutation', () => {
  const m = fixture(),
    r = m.results[0],
    p = r.poses[0],
    next = r.poses[1];
  const identity = { id: 'copy_track', name: m.name, category: m.category, rules: m.rules };
  const piece = { source: m, from: p.id, to: next.id };
  attach(m, r);
  expect(readMove(m).ok).toBe(true);
  expect(readEditableMove(m)).toMatchObject({ ok: false, problems: [expect.stringMatching(failure)] });
  expect(navigable({ ...m, status: 'draft' })).toBe(false);
  expect(() => hitOf(m)).toThrow(failure);
  expect(() => rowsOf(piece)).toThrow(failure);
  expect(() =>
    assembleDraft(identity, {
      pieces: [piece],
      joinSeconds: 0.1,
      impact: { piece: 0, pose: p.id },
      held: null,
      sound: 'hit',
      attackerEnds: 'standing',
      defenderEnds: 'standing',
    })
  ).toThrow(failure);
  expect(poseLibrary([m], '')).toEqual([]);
  const empty = { ...m, id: 'empty', status: 'draft' as const, results: [], sizeOverrides: [] };
  expect(() => startHit(empty, m, p.id)).toThrow(failure);
  expect(() => seedOutcome({ ...m, results: [r] }, 'miss')).toThrow(failure);
  expect(() => retime(m, r.id, next.id, next.seconds + 0.02)).toThrow(failure);
  expect(() => removeKey(m, r.id, next.id)).toThrow(failure);
  expect(() => addKey(m, r.id, 0.1)).toThrow(failure);
  // Format-complete copy and external JSON export preserve the independent source, unlike slicing.
  expect(copyDraft(m, identity).results[0].headTracks).toEqual(r.headTracks);
  expect(JSON.parse(exportMove(m)).results[0].headTracks).toEqual(r.headTracks);
});
test('whole tree compile preserves explicit independent result tracks; editor detached draft guard prevents save-before-open', () => {
  const m = fixture(),
    r = m.results[0];
  for (const p of r.poses) p.attacker.head.nod = 0;
  for (const o of m.sizeOverrides) if (o.result === r.id && o.who === 'attacker') o.man.head.nod = 0;
  const tree = decompose(m, []).tree;
  attach(m, r);
  tree.results[0].headTracks = structuredClone(r.headTracks);
  expect(readMoveTree(tree, [])).toEqual({ ok: true, move: m });
  const preview = inspectMoveTree(tree, []);
  if (!preview.ok) throw Error(preview.problems.join('; '));
  expect(treeDraft(preview.preview, 'draft_track', [])).toMatchObject({
    ok: false,
    problems: [expect.stringMatching(failure)],
  });
  const f = fixture(forearm);
  attach(f, f.results[0]);
  expect(intermediateLibrary([f]).unavailable).toContain('forearm_step');
});
