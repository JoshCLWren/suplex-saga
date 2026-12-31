import { describe, expect, it } from 'vitest';
import tree from '../move-trees/examples/camel_clutch.tree.json';
import lib from '../move-trees/examples/camel_clutch.library.json';
import move from '../moves/camel_clutch.json';
import { inspectMoveTree, treeDraft } from '../tools/moves/editorTreePreview';

function preview() {
  const r = inspectMoveTree(tree, [lib]);
  if (!r.ok) throw new Error(r.problems.join('\n'));
  return r.preview;
}

describe('editor move-tree import', () => {
  it('displays declared inherited poses and reused segments beside exact resolved keys, without claiming geometry', () => {
    const p = preview();
    expect(p.move).toEqual(move);
    expect(p.physical).toBe('unchecked');
    expect(p.libraries.flatMap((l) => l.entries).some((line) => line.includes('←'))).toBe(true);
    expect(p.branches.map((b) => b.outcome)).toEqual(p.move.results.map((r) => r.id));
    expect(p.branches.flatMap((b) => b.source).some((line) => line.startsWith('Segment '))).toBe(true);
    expect(p.branches[0].resolved).toEqual(move.results[0].poses.map((p) => ({ key: p.id, seconds: p.seconds })));
  });

  it('uses explicit local library files without mutating source or depending on file order', () => {
    const p = inspectMoveTree(tree, [lib]);
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.preview.move).toEqual(move);
    expect(p.preview.libraries.map((l) => l.entries.length)).toEqual([
      tree.poses.length + tree.segments.length,
      lib.poses.length + lib.segments.length,
    ]);
    expect(inspectMoveTree(tree).ok).toBe(false);
    expect(inspectMoveTree(tree, [lib, lib]).ok).toBe(false);
    expect(tree.poses.length + lib.poses.length).toBeGreaterThan(0);
  });

  it('passes exact compiler parse and expansion failures through to the editor', () => {
    const bad = inspectMoveTree({ ...tree, format: 'wrong' });
    expect(bad).toMatchObject({ ok: false, problems: [expect.stringContaining('format')] });
    const missing = inspectMoveTree({ ...tree, poses: [] });
    expect(missing).toMatchObject({ ok: false, problems: [expect.stringContaining('missing')] });
  });

  it('opens a detached Draft only with a new valid ID and unchanged poses/rules/outcomes', () => {
    const p = preview();
    expect(treeDraft(p, move.id, []).ok).toBe(false);
    expect(treeDraft(p, 'body_slam', ['body_slam']).ok).toBe(false);
    expect(treeDraft(p, 'invalid ID', []).ok).toBe(false);
    const r = treeDraft(p, 'camel_clutch_tree', []);
    expect(r).toEqual({ ok: true, move: { ...move, id: 'camel_clutch_tree', status: 'draft' } });
    if (!r.ok) return;
    r.move.results[0].poses[0].attacker.hips.up += 0.2;
    expect(p.move).toEqual(move);
  });
});
