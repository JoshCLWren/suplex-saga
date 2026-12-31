import { expect, test } from 'vitest';
import { oneIntermediate, type IntermediateAction } from '../tools/choreography/intermediateActions';
import { intermediateLibrary, suggestWrestlingIntermediate } from '../tools/moves/segments/intermediateLibrary';
import { completeMoves } from '../tools/moves/segments/catalogue';
import type { SegmentSelection, TransitionGeometry } from '../tools/moves/segments/transitionTypes';
const corpus = completeMoves();
const geometry: TransitionGeometry = {
  attackerModel: 'kojiro-sakamoto',
  defenderModel: 'tane-whakatau',
  sizes: { attacker: 'medium', defender: 'medium' },
  spread: 1,
  height: { attacker: 1, defender: 1 },
  corner: 2.07,
};
test('generic solo + prop descriptor is not tied to wrestlers or a body schema', () => {
  type Clip = { entry: number; exit: number };
  const actions: IntermediateAction<Clip, 'dancer' | 'sword' | 'camera', 'pivot'>[] = [
    {
      id: 'pivot',
      kind: 'pivot',
      roles: ['dancer'],
      clip: { entry: 0, exit: 2 },
      source: 'dance/two',
      seconds: 0.5,
      protectedEvents: [],
    },
    {
      id: 'wrong',
      kind: 'pivot',
      roles: ['camera'],
      clip: { entry: 0, exit: 2 },
      source: 'animation/camera',
      seconds: 0.5,
      protectedEvents: [],
    },
    {
      id: 'with_sword',
      kind: 'pivot',
      roles: ['dancer', 'sword'],
      clip: { entry: 0, exit: 2 },
      source: 'dance/sword',
      seconds: 0.5,
      protectedEvents: ['ownership-change'],
    },
  ];
  const out = oneIntermediate(
    actions,
    { kind: 'pivot', role: 'dancer' },
    { entry: 0, exit: 0 },
    { entry: 2, exit: 3 },
    (a, b) =>
      a.exit === b.entry ? { status: 'candidate', reason: 'matching fixture' } : { status: 'blocked', reason: 'gap' }
  );
  expect(out.map((o) => [o.action.id, o.status])).toEqual([
    ['pivot', 'unchecked-candidate'],
    ['with_sword', 'manual'],
  ]);
  expect(
    oneIntermediate(actions, { kind: 'pivot', role: 'dancer' }, { entry: 0, exit: 1 }, { entry: 2, exit: 3 }, () => ({
      status: 'unknown',
      reason: 'unresolved coordinate system',
    }))[0].status
  ).toBe('unknown');
});
test('typed reviewed source ranges determine timing and disclose actual cross-range anchors', () => {
  const { actions, unavailable } = intermediateLibrary(corpus);
  expect(unavailable).toEqual([]);
  expect(actions).toHaveLength(8);
  expect(actions.find((a) => a.id === 'sleeper_release')?.protectedEvents).toContain('contact:linked_clasp');
  expect(actions.find((a) => a.id === 'headbutt_grip')?.protectedEvents).toContain('contact:left_shoulder_grip');
  expect(actions.find((a) => a.id === 'forearm_step')?.seconds).toBe(0.285);
  expect(actions.every((a) => a.source.startsWith('moves/'))).toBe(true);
  // Removed source remains unavailable instead of becoming fabricated locomotion.
  expect(intermediateLibrary(corpus.filter((m) => m.id !== 'heavy_forearm')).unavailable).toContain('forearm_step');
});
test('real step suggestion goes through both existing seam checks, never a geometry pass', () => {
  const { actions } = intermediateLibrary(corpus);
  const step = actions.find((a) => a.id === 'forearm_step');
  if (!step) throw Error('Missing step');
  const { clip } = step;
  const exit: SegmentSelection = { ...clip, segment: 'entry', from: 'start', to: 'start' };
  const entry: SegmentSelection = { ...clip, segment: 'next', from: 'plant', to: 'drive' };
  // A direct skipped step is mechanically barred: a planted foot cannot teleport.
  const out = suggestWrestlingIntermediate({ exit, entry, frame: 'shared', geometry }, actions);
  expect(out.original.kind).toBe('needs_intermediate');
  expect(out.suggestions.some((s) => s.action.id === step.id)).toBe(true);
  expect(out.suggestions.find((s) => s.action.id === step.id)?.status).not.toBe('unchecked-candidate'); // No preceding motion evidence.
});

test('a real omitted Powerbomb recovery step is restored as a two-seam unchecked candidate', () => {
  const { actions } = intermediateLibrary(corpus);
  const step = actions.find((a) => a.id === 'powerbomb_recovery_step');
  if (!step) throw Error('Missing powerbomb');
  const exit = { ...step.clip, from: 'impact', to: 'settle' },
    entry = { ...step.clip, from: 'step', to: 'step_2' };
  const out = suggestWrestlingIntermediate({ exit, entry, frame: 'shared', geometry }, actions);
  expect(out.original.kind).toBe('needs_intermediate');
  const suggested = out.suggestions.find((s) => s.action.id === step.id);
  expect(suggested?.status).toBe('unchecked-candidate');
  expect(suggested?.before?.reason).toContain('geometry unchecked');
  expect(suggested?.after?.reason).toContain('geometry unchecked');
});

test('an interior helper cannot silently satisfy a required gameplay stance', () => {
  const { actions } = intermediateLibrary(corpus);
  const step = actions.find((a) => a.id === 'powerbomb_recovery_step');
  if (!step) throw Error('Missing source step');
  const exit = { ...step.clip, from: 'impact', to: 'settle' };
  const entry = { ...step.clip, from: 'step', to: 'step_2' };
  const out = suggestWrestlingIntermediate(
    { exit, entry, geometry, frame: 'shared', entryStance: { attacker: 'standing' } },
    actions
  );
  expect(out.suggestions.find((s) => s.action.id === step.id)?.status).toBe('unknown');
});
