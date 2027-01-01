/** Read-only CLI example: explicit source revision, named key, permitted correction limits and actual model IDs. */
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { matches } from '../../src/data/moveFile/schema';
import { moveTree, moveLibrary } from './treeSpec';
import { sourceRevision } from './treeSourceEdit';
import { physicalModel } from './physicalModel';
import { proposePhysicalCorrection } from './contactPhysicalProposal';
import type { MoveCorrectionRequest } from './contactSourceProposal';

async function main() {
  const [treePath, libPath, attacker, defender, requestPath] = process.argv.slice(2);
  if (!treePath || !libPath || !attacker || !defender || !requestPath)
    throw Error('Usage: contactProposal <tree.json> <library.json> <attacker-model> <defender-model> <request.json>');
  const tree: unknown = JSON.parse(readFileSync(treePath, 'utf8')),
    lib: unknown = JSON.parse(readFileSync(libPath, 'utf8'));
  if (!matches(moveTree, tree) || !matches(moveLibrary, lib)) throw Error('Invalid source tree/library');
  const data: unknown = JSON.parse(readFileSync(requestPath, 'utf8'));
  const request = readCorrectionRequest(data);
  const bundle = { tree, libraries: [lib] },
    revision = sourceRevision(bundle);
  const [a, d] = await Promise.all([physicalModel(attacker), physicalModel(defender)]);
  const receipt = proposePhysicalCorrection(bundle, revision, { attacker: a, defender: d }, request);
  console.log(
    JSON.stringify(
      {
        treePath,
        libPath,
        sourceRevisionSha256: createHash('sha256').update(revision).digest('hex'),
        request,
        ...receipt,
      },
      (key, value: unknown) => (key === 'controls' && value instanceof Map ? Object.fromEntries(value) : value)
    )
  );
  // This is an advisory dry-run, not acceptance. Measured failures or unmet required anchors exit 1; all other unresolved physical coverage exits 2.
  process.exitCode =
    receipt.after?.status === 'fail' || ('proposal' in receipt.result && receipt.result.proposal.status === 'unmet')
      ? 1
      : 2;
}
function record(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
function readCorrectionRequest(v: unknown): MoveCorrectionRequest {
  if (
    !record(v) ||
    !record(v.selection) ||
    (v.selection.outcome !== 'hit' && v.selection.outcome !== 'miss' && v.selection.outcome !== 'blocked') ||
    typeof v.selection.key !== 'string' ||
    (v.role !== 'attacker' && v.role !== 'defender') ||
    !Array.isArray(v.hands) ||
    !Array.isArray(v.limits) ||
    typeof v.contactTolerance !== 'number' ||
    typeof v.plantTolerance !== 'number' ||
    typeof v.maxEvaluations !== 'number' ||
    typeof v.maxRefinements !== 'number'
  )
    throw Error('Invalid correction request');
  const hands: MoveCorrectionRequest['hands'][number][] = v.hands.map((h: unknown) => {
    if (h !== 'leftHand' && h !== 'rightHand') throw Error('Invalid hand');
    return h;
  });
  const limits: MoveCorrectionRequest['limits'][number][] = v.limits.map((l: unknown) => {
    if (
      !record(l) ||
      (l.axis !== 'forward' && l.axis !== 'up' && l.axis !== 'right') ||
      typeof l.min !== 'number' ||
      typeof l.max !== 'number' ||
      typeof l.step !== 'number'
    )
      throw Error('Invalid limit');
    return { axis: l.axis, min: l.min, max: l.max, step: l.step };
  });
  return {
    selection: { outcome: v.selection.outcome, key: v.selection.key },
    role: v.role,
    hands,
    limits,
    contactTolerance: v.contactTolerance,
    plantTolerance: v.plantTolerance,
    maxEvaluations: v.maxEvaluations,
    maxRefinements: v.maxRefinements,
  };
}
main().catch((error: unknown) => {
  console.error(JSON.stringify({ status: 'unknown', reason: String(error), applied: false }));
  process.exitCode = 2;
});
