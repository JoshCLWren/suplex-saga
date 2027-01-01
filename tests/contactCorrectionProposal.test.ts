import { expect, test } from 'vitest';
import { matches } from '../src/data/moveFile/schema';
import { dryRunCorrection } from '../tools/choreography/correctionProposal';
import { moveTree, moveLibrary } from '../tools/moves/treeSpec';
import { sourceRevision, type SourceBundle } from '../tools/moves/treeSourceEdit';
import { readMoveTreeWithProvenance } from '../tools/moves/treeCompile';
import { physicalModel } from '../tools/moves/physicalModel';
import { proposeMoveContactCorrection, type MoveCorrectionRequest } from '../tools/moves/contactSourceProposal';
import { proposePhysicalCorrection } from '../tools/moves/contactPhysicalProposal';
import { rig } from './support/rig';
import source from '../move-trees/examples/camel_clutch.tree.json';
import preChinFix from './fixtures/camel-clutch-pre-chin-fix.tree.json';
import library from '../move-trees/examples/camel_clutch.library.json';

function bundle(tree: unknown = source): SourceBundle {
  if (!matches(moveTree, tree) || !matches(moveLibrary, library)) throw Error('invalid source fixture');
  return structuredClone({ tree, libraries: [library] });
}
const request: MoveCorrectionRequest = {
  selection: { outcome: 'hit', key: 'hold' },
  role: 'attacker',
  hands: ['leftHand', 'rightHand'],
  limits: [
    { axis: 'forward', min: -0.1, max: 0.28, step: 0.04 },
    { axis: 'up', min: -0.2, max: 0.08, step: 0.04 },
  ],
  contactTolerance: 0.035,
  plantTolerance: 0.005,
  maxEvaluations: 120,
  maxRefinements: 6,
};

test('domain-neutral unreachable and unknown proposals never invoke materialization', () => {
  let calls = 0;
  const proposal = dryRunCorrection(
    {
      controls: [{ id: 'bat', unit: 'metres', initial: 0, min: 0, max: 0.1, step: 0.05 }],
      contacts: [{ id: 'grip', a: 'handle', b: 'hand', hard: true, priority: 0, tolerance: 0.01, stiffness: 1 }],
      evaluate: (c) =>
        new Map([
          ['handle', [c.get('bat') ?? 0, 0, 0]],
          ['hand', [1, 0, 0]],
        ]),
      maxEvaluations: 20,
      maxRefinements: 4,
    },
    () => {
      calls++;
      return 'must not be emitted';
    }
  );
  expect(proposal).toMatchObject({ status: 'unmet', applied: false, requiresAuthorAcceptance: true });
  expect(calls).toBe(0);
  const unknown = dryRunCorrection(
    {
      controls: [],
      contacts: [{ id: 'grip', a: 'missing', b: 'ground', hard: true, priority: 0, tolerance: 0, stiffness: 1 }],
      evaluate: () => new Map(),
      maxEvaluations: 1,
      maxRefinements: 0,
    },
    () => {
      calls++;
      return 'bad';
    }
  );
  expect(unknown.status).toBe('unknown');
  expect(calls).toBe(0);
});
test('domain-neutral satisfied correction is a dry-run candidate and failed materialization is explicitly unknown', () => {
  const problem: Parameters<typeof dryRunCorrection>[0] = {
    controls: [{ id: 'bat', unit: 'metres', initial: 0, min: 0, max: 1, step: 0.1 }],
    contacts: [{ id: 'grip', a: 'handle', b: 'hand', hard: true, priority: 0, tolerance: 0.01, stiffness: 1 }],
    evaluate: (c) =>
      new Map([
        ['handle', [c.get('bat') ?? 0, 0, 0]],
        ['hand', [0.3, 0, 0]],
      ]),
    maxEvaluations: 20,
    maxRefinements: 4,
  };
  expect(dryRunCorrection(problem, (c) => ({ displacement: c.get('bat') }))).toMatchObject({
    status: 'candidate',
    applied: false,
    requiresAuthorAcceptance: true,
  });
  expect(
    dryRunCorrection(problem, () => {
      throw Error('stale source');
    })
  ).toMatchObject({ status: 'unknown', applied: false });
});
test('source revision, permitted axes and occurrence are mandatory', () => {
  const b = bundle(),
    men = { attacker: rig(), defender: rig() };
  expect(proposeMoveContactCorrection(b, 'stale', men, request)).toMatchObject({
    status: 'unknown',
    applied: false,
    reason: expect.stringContaining('revision'),
  });
  expect(proposeMoveContactCorrection(b, sourceRevision(b), men, { ...request, limits: [] })).toMatchObject({
    status: 'unknown',
    applied: false,
  });
  expect(
    proposeMoveContactCorrection(b, sourceRevision(b), men, { ...request, selection: { outcome: 'hit', key: 'nope' } })
  ).toMatchObject({ status: 'unknown', applied: false });
});
test('historical source-quality Camel hold proposal changes one local hips occurrence, improves two selected anchors, but fails physical checks', async () => {
  const b = bundle(preChinFix),
    revision = sourceRevision(b);
  const compiled = readMoveTreeWithProvenance(b.tree, b.libraries);
  if (!compiled.ok) throw Error('invalid fixture');
  const hold = compiled.move.results[0].poses.find((pose) => pose.id === 'hold')!;
  expect(hold.attacker.leftHand.target).toMatchObject({ kind: 'body', who: 'defender', part: 'left_shoulder' });
  expect(hold.attacker.rightHand.target).toMatchObject({ kind: 'body', who: 'defender', part: 'right_shoulder' });
  const [attacker, defender] = await Promise.all([physicalModel('kojiro-sakamoto'), physicalModel('tane-whakatau')]);
  const receipt = proposePhysicalCorrection(b, revision, { attacker, defender }, request);
  expect('proposal' in receipt.result).toBe(true);
  if (!('proposal' in receipt.result) || receipt.result.proposal.status !== 'candidate')
    throw Error(JSON.stringify(receipt.result));
  const { proposal, location } = receipt.result;
  expect(location).toMatchObject({
    field: 'hips',
    role: 'attacker',
    owner: { id: 'hit_wrench_relaxed' },
    origin: { id: 'hold', seconds: 1.48 },
  });
  expect(proposal.applied).toBe(false);
  expect(proposal.requiresAuthorAcceptance).toBe(true);
  const candidate = proposal.candidate;
  expect(candidate.edited.receipt.changed).toEqual([request.selection]);
  expect(candidate.edited.source.libraries).toEqual(b.libraries);
  expect(candidate.edited.source.tree.poses.slice(0, b.tree.poses.length)).toEqual(b.tree.poses);
  expect(candidate.edited.explicit.status).toBe('draft');
  expect(candidate.edited.explicit.results.slice(1)).toEqual(compiled.move.results.slice(1));
  expect(candidate.edited.source.tree.poses.at(-1)).toMatchObject({
    kind: 'inherit',
    base: 'hit_hold',
    attacker: { hips: candidate.edit.replace.hips },
  });
  expect(proposal.solution.initial.filter((r) => r.id.endsWith('.contact')).every((r) => (r.distance ?? 0) > 0.2)).toBe(
    true
  );
  expect(
    proposal.solution.residuals.filter((r) => r.id.endsWith('.contact')).every((r) => (r.distance ?? Infinity) < 0.035)
  ).toBe(true);
  expect(
    proposal.solution.residuals.filter((r) => r.id.endsWith('.plant')).every((r) => (r.distance ?? Infinity) < 0.005)
  ).toBe(true);
  expect(receipt.before?.hands.every((h) => h.status === 'fail')).toBe(true);
  expect(receipt.after?.hands.every((h) => h.status === 'pass')).toBe(true);
  expect(receipt.after?.status).toBe('fail');
  expect(receipt.after?.findings.find((f) => f.category === 'floor' && f.role === 'defender')).toMatchObject({
    status: 'fail',
    metres: expect.any(Number),
  });
  expect(receipt.physicalAcceptance).toBe('not-established');
  expect(sourceRevision(b)).toEqual(revision);
}, 30000);

// The live grip already reaches both target anchors. Do not propose a redundant correction.
test('current Camel grip is already satisfied and needs no hips edit', async () => {
  const b = bundle(),
    revision = sourceRevision(b);
  const [attacker, defender] = await Promise.all([physicalModel('kojiro-sakamoto'), physicalModel('tane-whakatau')]);
  const receipt = proposePhysicalCorrection(b, revision, { attacker, defender }, request);
  expect(receipt.result).toMatchObject({
    proposal: { status: 'unchanged', applied: false, requiresAuthorAcceptance: true },
  });
  if (!('proposal' in receipt.result)) throw Error(JSON.stringify(receipt.result));
  expect(
    receipt.result.proposal.solution.initial
      .filter((r) => r.id.endsWith('.contact'))
      .every((r) => (r.distance ?? Infinity) < request.contactTolerance)
  ).toBe(true);
  expect(sourceRevision(b)).toEqual(revision);
}, 30000);
