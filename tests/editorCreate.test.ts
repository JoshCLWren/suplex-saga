import { readFileSync } from 'node:fs';
import { describe, test, expect } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import type { Move } from '../src/data/moveFile/move';
import {
  hitOf,
  copyDraft,
  assembleDraft,
  seedOutcome,
  type Assembly,
  type Identity,
} from '../tools/moves/editorCreate';
import { poseLibrary } from '../tools/moves/editorPoseLibrary';

function fixture(): Move {
  const check = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!check.ok) throw new Error(check.problems.join('\n'));
  return check.move;
}
function identity(m: Move): Identity {
  return { id: 'my_new_move', name: 'My new move', rules: { ...m.rules, stamina: 20 }, category: m.category };
}
function assembly(m: Move): Assembly {
  const hit = hitOf(m),
    keys = hit.poses;
  return {
    pieces: [
      { source: m, from: keys[0].id, to: keys[2].id },
      { source: m, from: keys[2].id, to: keys.at(-1)!.id },
    ],
    impact: { piece: 1, pose: hit.impact!.pose },
    sound: 'slam',
    held: null,
    attackerEnds: hit.attackerEnds,
    defenderEnds: hit.defenderEnds,
    joinSeconds: 0.3,
  };
}
describe('game-format draft authoring', () => {
  test('a deep copy has its own ID and prefilled, editable rules', () => {
    const m = fixture(),
      copy = copyDraft(m, identity(m));
    expect(copy.status).toBe('draft');
    expect(copy.rules.stamina).toBe(20);
    copy.results[0].poses[0].attacker.hips.right = 3;
    expect(m.results[0].poses[0].attacker.hips.right).not.toBe(3);
    expect(() => copyDraft(m, { ...identity(m), id: m.id })).toThrow(/different ID/);
  });
  test('clips slices time, spans and weapon angles; rekeys size overrides and smoothly joins without snapping', () => {
    const m = fixture(),
      h = hitOf(m),
      k = h.poses;
    h.contacts.push({
      id: 'press',
      hold: 'press',
      who: 'attacker',
      part: 'left_hand',
      against: { kind: 'mat' },
      fromPose: k[1].id,
      toPose: k[3].id,
    });
    h.props.push({
      id: 'prop',
      item: 'chair',
      who: 'attacker',
      hand: 'left',
      fromPose: k[1].id,
      toPose: k[3].id,
      angles: [
        { id: k[1].id, points: { forward: 1, up: 0, right: 0 } },
        { id: k[3].id, points: { forward: 0, up: 1, right: 0 } },
      ],
    });
    m.sizeOverrides.push({
      result: 'hit',
      pose: k[2].id,
      attackerSize: 'huge',
      defenderSize: 'small',
      who: 'attacker',
      man: k[2].attacker,
    });
    const merged = assembleDraft(identity(m), assembly(m)),
      r = hitOf(merged);
    expect(readMove(merged).ok).toBe(true);
    expect(r.poses[3].ease).toBe('smooth');
    expect(r.poses[3].seconds - r.poses[2].seconds).toBeCloseTo(0.3);
    expect(r.contacts.find((c) => c.id === 'p1_press')?.toPose).toBe('p1_' + k[2].id);
    expect(r.props.find((p) => p.id === 'p2_prop')?.angles[0].points.forward).toBeGreaterThan(0);
    expect(merged.sizeOverrides.map((o) => o.pose)).toEqual(expect.arrayContaining(['p1_' + k[2].id, 'p2_' + k[2].id]));
    expect(r.impact?.pose).toBe('p2_' + h.impact?.pose);
  });
  test('a broken planted foot at a splice is reported, never automatically marked as sliding', () => {
    const m = fixture(),
      p = hitOf(m).poses[0];
    p.attacker.leftFoot.target = { kind: 'space', from: 'start', forward: 0, right: 0, up: 0 };
    const other = structuredClone(m);
    hitOf(other).poses[0].attacker.leftFoot.target = { kind: 'space', from: 'start', forward: 0.5, right: 0, up: 0 };
    const a = assembly(m);
    a.pieces = [m, other].map((source) => ({ source, from: p.id, to: p.id }));
    a.impact = { piece: 1, pose: p.id };
    expect(() => assembleDraft(identity(m), a)).toThrow(/slides/);
  });
  test('library uses the actual names and exact pose content; duplicate source IDs count once', () => {
    const m = fixture(),
      name = hitOf(m).poses[0].id;
    const entries = poseLibrary([m, m], name);
    expect(entries.filter((x) => x.from === name)).toHaveLength(1);
    expect(entries[0].source).toBe(m);
    const a = assembly(m);
    a.pieces = [entries[0]];
    a.impact = { piece: 0, pose: entries[0].from };
    expect(hitOf(assembleDraft(identity(m), a)).poses[0].attacker).toEqual(
      hitOf(m).poses.find((p) => p.id === entries[0].from)?.attacker
    );
  });
  test('an outcome seed releases a hand that was gripping the other man without changing planted feet', () => {
    const m = fixture(),
      h = hitOf(m);
    m.results = [h];
    h.poses[0].attacker.leftHand.target = {
      kind: 'body',
      who: 'defender',
      part: 'chest',
      offset: { forward: 0.1, up: 0.1, right: 0 },
    };
    h.poses[0].attacker.leftHand.shape = 'grip';
    const foot = structuredClone(h.poses[0].attacker.leftFoot);
    expect(readMove(m).ok).toBe(true);
    const seeded = seedOutcome(m, 'miss'),
      key = seeded.results.find((r) => r.id === 'miss')?.poses[1];
    if (!key) throw new Error('no seeded miss');
    expect(key.attacker.leftHand).toMatchObject({ shape: 'open', target: { kind: 'relaxed' } });
    expect(key.attacker.leftFoot).toEqual(foot);
  });
  test('miss and block are distinct editable, non-damaging drafts with the same starting formation and size variant', () => {
    const m = fixture(),
      h = hitOf(m);
    m.results = [h];
    m.sizeOverrides = [
      {
        pose: h.poses[0].id,
        who: 'attacker',
        attackerSize: 'huge',
        defenderSize: 'small',
        result: 'hit',
        man: h.poses[0].attacker,
      },
    ];
    const both = seedOutcome(seedOutcome(m, 'miss'), 'blocked');
    expect(readMove(both).ok).toBe(true);
    expect(both.status).toBe('draft');
    for (const r of both.results.slice(1)) {
      expect(r.impact).toBeNull();
      expect(r.heldPose).toBeNull();
      expect(r.props).toEqual([]);
      expect(r.poses[0].attacker).toEqual(h.poses[0].attacker);
      expect(r.poses[2].defender).toEqual(h.poses[0].defender);
    }
    expect(both.results[1].poses[1].defender).not.toEqual(both.results[2].poses[1].defender);
    expect(both.sizeOverrides).toHaveLength(7);
    expect(() => seedOutcome(both, 'blocked')).toThrow(/no poses were overwritten/);
    expect(m.results).toHaveLength(1);
  });
});
