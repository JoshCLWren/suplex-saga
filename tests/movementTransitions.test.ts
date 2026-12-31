import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import type { Move, Pose, Result } from '../src/data/moveFile/move';
import { readMoveTree } from '../tools/moves/treeCompile';
import type { MoveTree, NamedPose, TimelineEntry } from '../tools/moves/treeSpec';
import { alignPose, roles, spot } from '../tools/moves/segments/transitionFrame';
import { unsupportedArticulation } from '../tools/moves/segments/transitionAnchors';
import { planTransition } from '../tools/moves/segments/transitions';
import { transitionAssemblyProblems, transitionEntries } from '../tools/moves/segments/transitionTree';
import {
  assessTransitionGeometry,
  type SegmentSelection,
  type TransitionGeometry,
  type TransitionRequest,
} from '../tools/moves/segments/transitionTypes';

const geometry: TransitionGeometry = {
  attackerModel: 'kojiro-sakamoto',
  defenderModel: 'tane-whakatau',
  sizes: { attacker: 'medium', defender: 'medium' },
  spread: 1,
  height: { attacker: 1, defender: 1 },
  corner: 2.07,
};
function source(id: string): Move {
  const value = readMove(JSON.parse(readFileSync('moves/' + id + '.json', 'utf8')));
  if (!value.ok) throw Error(value.problems.join('; '));
  return value.move;
}
function outcome(move: Move, id: Result['id']): Result {
  const result = move.results.find((r) => r.id === id);
  if (!result) throw Error(id);
  return result;
}
const selection = (move: Move, result: Result['id'], segment: string, from: string, to: string): SegmentSelection => ({
  move,
  result,
  segment,
  from,
  to,
});
function request(
  exit: SegmentSelection,
  entry: SegmentSelection,
  extra: Partial<TransitionRequest> = {}
): TransitionRequest {
  return { exit, entry, geometry, frame: 'shared', ...extra };
}
function candidate(r: TransitionRequest) {
  const plan = planTransition(r);
  if (plan.kind === 'needs_intermediate') throw Error(plan.code + ': ' + plan.reason);
  return plan;
}
function pair(p: Pose, id: string, seconds: number, ease: Pose['ease'] = 'smooth'): Pose {
  return { ...structuredClone(p), id, seconds, ease };
}
function fixture() {
  const jab = source('quick_jabs'),
    guard = outcome(jab, 'miss').poses[0];
  const make = (name: string, p: Pose) => {
    const move: Move = { ...structuredClone(jab), id: name, status: 'draft', sizeOverrides: [] };
    const r = outcome(move, 'miss');
    r.poses = [pair(p, 'start', 0), pair(p, 'end', 0.2)];
    r.impact = null;
    r.contacts = [];
    r.props = [];
    return { move, result: r, segment: selection(move, 'miss', name, 'start', 'end') };
  };
  return { a: make('a', guard), b: make('b', guard), guard };
}
function compileWithBridge(move: Move, result: Result, exitKeys: Pose[], plan: ReturnType<typeof candidate>) {
  const poses: NamedPose[] = [],
    timeline: TimelineEntry[] = [];
  for (const p of exitKeys) {
    const name = 'source_' + p.id;
    poses.push({ kind: 'pose', id: name, attacker: p.attacker, defender: p.defender });
    timeline.push({ kind: 'key', id: p.id, seconds: p.seconds, ease: p.ease, pose: name });
  }
  const last = exitKeys.at(-1);
  if (!last) throw Error('No exit key');
  const emitted = transitionEntries(plan, 'seam', last.id, last.seconds);
  const { format: _format, results: _results, ...meta } = move;
  const { poses: _poses, ...metadata } = result;
  const impact = result.impact ? { ...result.impact, pose: emitted.entryKeyMap[result.impact.pose] } : null;
  const tree: MoveTree = {
    ...meta,
    status: 'draft',
    format: 'move-tree/1',
    poses: [...poses, ...emitted.poses],
    segments: [],
    results: [{ ...metadata, impact, timeline: [...timeline, ...emitted.timeline] }],
    sizeOverrides: [],
  };
  const read = readMoveTree(tree);
  if (!read.ok) throw Error(read.problems.join('; '));
  return { move: read.move, result: read.move.results[0], emitted, tree };
}
describe('conservative offline movement transition', () => {
  it('joins the real shared Powerbomb fold without duplicating the posture or mutating the source', () => {
    const bomb = source('blaze_powerbomb'),
      before = structuredClone(bomb);
    const plan = candidate(
      request(selection(bomb, 'blocked', 'entry', 'start', 'fold'), selection(bomb, 'hit', 'load', 'fold', 'compress'))
    );
    expect(plan.kind).toBe('direct');
    expect(plan.velocity).toBe('bounded-root-tangents');
    expect(plan.geometry).toBe('unchecked');
    const start = outcome(bomb, 'blocked').poses.find((p) => p.id === 'fold');
    if (!start) throw Error('Missing fixture');
    const e = transitionEntries(plan, 'repeat', 'prefix_fold', start.seconds);
    expect(e.entryKeyMap.fold).toBe('prefix_fold');
    expect(e.timeline.map((x) => (x.kind === 'key' ? x.id : ''))).toEqual([
      'repeat_entry_load',
      'repeat_entry_compress',
    ]);
    expect(bomb).toEqual(before);
  });
  it('generates a real Knife-Edge Chop recovery→preparation bridge and compiles explicit keys in the existing tree compiler', () => {
    const chop = source('knife_edge_chop'),
      before = structuredClone(chop),
      b = outcome(chop, 'blocked'),
      m = outcome(chop, 'miss');
    const plan = candidate(
      request(
        selection(chop, 'blocked', 'recovery', 'release', 'finish'),
        selection(chop, 'miss', 'attempt', 'start', 'finish')
      )
    );
    if (plan.kind !== 'bridge') throw Error('Expected an actual small bridge');
    expect(plan.keys).toHaveLength(3);
    expect(plan.duration).toBe(0.3);
    const prefix = b.poses.slice(b.poses.findIndex((p) => p.id === 'release'));
    const origin = prefix[0].seconds;
    const { move, result, emitted, tree } = compileWithBridge(
      chop,
      m,
      prefix.map((p) => ({ ...p, seconds: p.seconds - origin })),
      plan
    );
    expect(move.status).toBe('draft');
    expect(result.impact?.pose).toBe(emitted.entryKeyMap.impact);
    expect(result.poses.filter((p) => p.id === result.impact?.pose)).toHaveLength(1);
    expect(transitionAssemblyProblems(plan, emitted, result)).toEqual([]);
    expect(readMoveTree(tree)).toEqual({ ok: true, move });
    expect(chop).toEqual(before);
    expect(transitionAssemblyProblems(plan, emitted, { ...result, impact: null }).join(' ')).toContain(
      'protected impact'
    );
    for (const pose of plan.keys)
      for (const who of roles)
        for (const foot of ['leftFoot', 'rightFoot'] as const) {
          expect(pose[who][foot].target).toEqual(plan.exitPose[who][foot].target);
        }
    const changed = structuredClone(result),
      changedKey = changed.poses.find((p) => p.id === emitted.entryKeyMap.start);
    if (!changedKey) throw Error('Missing generated entry');
    changedKey.attacker.head.nod += 1;
    expect(transitionAssemblyProblems(plan, emitted, changed).join(' ')).toContain('altered');
  });
  it('uses one common bounded rigid translation/yaw and preserves relative body offsets and timings', () => {
    const { a, b } = fixture();
    b.result.poses = b.result.poses.map((p) => alignPose(p, { yaw: 8, translation: [0.12, 0, -0.08] }, geometry));
    const plan = candidate(request(a.segment, b.segment, { frame: 'align-start' }));
    expect(plan.alignment.yaw).toBeCloseTo(-8, 8);
    expect(plan.alignedEntry[0].seconds).toBe(0);
    expect(plan.alignedEntry[1].seconds).toBe(0.2);
    for (const who of roles) {
      expect(spot(plan.alignedEntry[0][who].hips, who, geometry)).toEqual(
        expect.arrayContaining(spot(a.result.poses[0][who].hips, who, geometry).map((v) => expect.closeTo(v, 7)))
      );
      expect(plan.alignedEntry[0][who].facing).toBeCloseTo(a.result.poses[0][who].facing, 7);
      expect(plan.alignedEntry[0][who].leftHand.elbow).toEqual(a.result.poses[0][who].leftHand.elbow);
    }
  });
  it('rejects a plant displacement and a changed body grip rather than interpolating targets', () => {
    const { a, b } = fixture();
    const f = b.result.poses[0].attacker.leftFoot.target;
    if (f.kind !== 'space') throw Error('Expected plant');
    f.forward += 0.03;
    expect(planTransition(request(a.segment, b.segment))).toMatchObject({
      kind: 'needs_intermediate',
      intermediate: 'step',
      code: 'planted-foot-change',
      role: 'attacker',
      limb: 'leftFoot',
    });
    const fresh = fixture();
    fresh.b.result.poses[0].attacker.rightHand.target = {
      kind: 'body',
      who: 'defender',
      part: 'chest',
      offset: { forward: 0, up: 0, right: 0 },
    };
    expect(planTransition(request(fresh.a.segment, fresh.b.segment))).toMatchObject({
      intermediate: 'regrip',
      code: 'anchor-target-change',
    });
  });
  it('rejects unmatched support, held/impact keys and missing declared contact continuation', () => {
    const clutch = source('camel_clutch'),
      jab = source('quick_jabs');
    expect(
      planTransition(
        request(
          selection(clutch, 'hit', 'wrench', 'wrench_relaxed', 'hold'),
          selection(jab, 'hit', 'entry', 'start', 'frame_3')
        )
      )
    ).toMatchObject({ intermediate: 'release', code: 'held-boundary' });
    expect(
      planTransition(
        request(
          selection(jab, 'hit', 'strike', 'jab_start', 'impact'),
          selection(jab, 'miss', 'entry', 'start', 'frame_3')
        )
      )
    ).toMatchObject({ code: 'impact-boundary' });
    const { a, b } = fixture();
    a.result.contacts = [
      {
        id: 'supported',
        who: 'attacker',
        part: 'left_foot',
        against: { kind: 'mat' },
        hold: 'support',
        fromPose: 'start',
        toPose: 'end',
      },
    ];
    expect(planTransition(request(a.segment, b.segment))).toMatchObject({
      intermediate: 'release',
      code: 'contact-count',
    });
    b.result.contacts = [{ ...a.result.contacts[0], id: 'incoming_support' }];
    expect(
      planTransition(
        request(b.segment, {
          ...a.segment,
          move: { ...a.move, results: a.move.results.map((r) => (r.id === 'miss' ? { ...r, contacts: [] } : r)) },
        })
      )
    ).toMatchObject({ intermediate: 'release' });
    expect(
      planTransition(
        request(
          {
            ...a.segment,
            move: { ...a.move, results: a.move.results.map((r) => (r.id === 'miss' ? { ...r, contacts: [] } : r)) },
          },
          b.segment
        )
      )
    ).toMatchObject({ intermediate: 'regrip' });
    // A modest head adjustment with the identical declared support may propose a bridge; the
    // assembled result must still preserve the contact spanning both seam ends.
    b.result.poses.forEach((p) => (p.attacker.head.nod += 5));
    const plan = candidate(request(a.segment, b.segment));
    expect(plan.kind).toBe('bridge');
    expect(plan.contacts).toHaveLength(1);
    const e = transitionEntries(plan, 'join', 'end', 0.2);
    const assembled: Result = {
      ...a.result,
      poses: [
        ...a.result.poses,
        ...e.timeline.flatMap((t) => {
          if (t.kind !== 'key') return [];
          const pose = e.poses.find((p) => p.id === t.pose);
          if (pose?.kind !== 'pose') throw Error('Missing fixture');
          return [{ id: t.id, seconds: t.seconds, ease: t.ease, attacker: pose.attacker, defender: pose.defender }];
        }),
      ],
      contacts: [],
    };
    expect(transitionAssemblyProblems(plan, e, assembled).join(' ')).toContain(
      'Missing or ambiguous continuous declared contact'
    );
    assembled.contacts = [{ ...a.result.contacts[0], toPose: e.entryKeyMap.end }];
    expect(transitionAssemblyProblems(plan, e, assembled)).toEqual([]);
    // Source contact IDs are local to a result. A different exit contact happens to have
    // the same ID as the matching incoming support; it must not be widened.
    const unrelated: Result['contacts'][number] = {
      id: 'incoming_support',
      who: 'defender',
      part: 'right_foot',
      against: { kind: 'mat' },
      hold: 'support',
      fromPose: 'start',
      toPose: 'start',
    };
    a.result.contacts.push(unrelated);
    const separate = candidate(request(a.segment, b.segment)),
      separateEntries = transitionEntries(separate, 'join', 'end', 0.2);
    assembled.contacts.push({ ...unrelated, toPose: 'end' });
    expect(transitionAssemblyProblems(separate, separateEntries, assembled).join(' ')).toContain(
      'changed protected contact edge incoming_support'
    );
  });
  it('refuses large alignment, turns, incompatible stances and root velocity jumps', () => {
    const { a, b } = fixture();
    expect(planTransition(request(a.segment, b.segment, { frame: 'unknown' }))).toMatchObject({
      code: 'unknown-frame',
    });
    expect(planTransition(request(a.segment, b.segment, { entryStance: { defender: 'down' } }))).toMatchObject({
      code: 'stance-mismatch',
    });
    b.result.poses = b.result.poses.map((p) => alignPose(p, { yaw: 0, translation: [0.6, 0, 0] }, geometry));
    expect(planTransition(request(a.segment, b.segment, { frame: 'align-start' }))).toMatchObject({
      code: 'alignment-limit',
    });
    const moving = fixture();
    moving.b.result.poses[1].attacker.hips.forward += 0.2;
    moving.b.result.poses[1].ease = 'steady';
    expect(planTransition(request(moving.a.segment, moving.b.segment))).toMatchObject({
      code: 'velocity-discontinuity',
    });
    const pivot = fixture();
    pivot.b.result.poses.forEach((p) => (p.attacker.facing += 360));
    expect(planTransition(request(pivot.a.segment, pivot.b.segment))).toMatchObject({
      code: 'facing',
      intermediate: 'turn',
    });
  });
  it('rejects altered actual adjacency even for a direct coalesced seam', () => {
    const { a, b } = fixture(),
      plan = candidate(request(a.segment, b.segment));
    expect(plan.kind).toBe('direct');
    const e = transitionEntries(plan, 'chain', 'end', 0.2);
    const appended = e.timeline.flatMap((t) => {
      if (t.kind !== 'key') return [];
      const p = e.poses.find((p) => p.id === t.pose);
      if (p?.kind !== 'pose') throw Error('Missing pair');
      return [{ id: t.id, seconds: t.seconds, ease: t.ease, attacker: p.attacker, defender: p.defender }];
    });
    const result: Result = { ...a.result, poses: [...a.result.poses, ...appended] };
    expect(transitionAssemblyProblems(plan, e, result)).toEqual([]);
    const extra = structuredClone(result);
    extra.poses.splice(2, 0, pair(extra.poses[1], 'surprise', 0.3));
    expect(transitionAssemblyProblems(plan, e, extra).join(' ')).toContain('extra, missing or reordered');
    const changed = structuredClone(result);
    changed.poses[0].attacker.hips.forward += 0.1;
    expect(transitionAssemblyProblems(plan, e, changed).join(' ')).toContain('preceding motion');
  });
  it('rejects unsupported future wrist offsets and duplicate protected impacts', () => {
    const { a, b, guard } = fixture();
    const shifted = structuredClone(guard),
      wrist = { ...shifted.attacker.leftHand, articulation: { flexion: 12, deviation: 0 } };
    shifted.attacker.leftHand = wrist;
    expect(unsupportedArticulation(guard, shifted)).toMatchObject({
      code: 'unsupported-articulation',
      role: 'attacker',
      limb: 'leftHand',
    });
    a.result.impact = { pose: 'start', sound: 'hit' };
    b.result.impact = { pose: 'end', sound: 'whoosh' };
    expect(planTransition(request(a.segment, b.segment))).toMatchObject({
      kind: 'needs_intermediate',
      disposition: 'incompatible',
      code: 'event-cardinality',
    });
  });
  it('never turns empty or unknown physical evidence into a pass', () => {
    expect(assessTransitionGeometry([])).toMatchObject({ status: 'unchecked' });
    expect(assessTransitionGeometry([{ status: 'pass' }, { status: 'unknown' }])).toMatchObject({ status: 'unknown' });
    expect(assessTransitionGeometry([{ status: 'fail' }, { status: 'unknown' }])).toMatchObject({ status: 'fail' });
    expect(assessTransitionGeometry([{ status: 'pass' }])).toMatchObject({ status: 'no-reported-failure', checked: 1 });
  });
});
