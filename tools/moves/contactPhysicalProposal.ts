/** Selected-model geometry receipt for a dry-run proposal. Read-only, sampled, never approval. */
import type { Move } from '../../src/data/moveFile/move';
import { manFor } from '../../src/data/moveFile/plants';
import type { Role } from '../../src/data/moveFile/sample';
import { measuredSize } from '../../src/scenes/three/fromFile/modelFit';
import { filePlayback } from '../../src/scenes/three/fromFile/matchPlayback';
import type { PhysicalModel } from './physicalModel';
import { geometrySample, regionBones } from './physicalRegions';
import { defaults, physicalScan, type PhysicalFinding } from './physicalCheck';
import { selectSkinRegion, skinProximity, type SkinProximity } from './skinProximity';
import { proposeMoveContactCorrection, type MoveCorrectionRequest } from './contactSourceProposal';
import { readMoveTreeWithProvenance } from './treeCompile';
import type { SourceBundle } from './treeSourceEdit';

interface HandEvidence {
  hand: 'leftHand' | 'rightHand';
  status: 'pass' | 'fail' | 'unknown';
  skin?: SkinProximity;
  tolerance: number;
  reason: string;
}
interface GeometryReceipt {
  status: 'fail' | 'unknown';
  findings: PhysicalFinding[];
  hands: HandEvidence[];
  reason: string;
}
function geometry(move: Move, models: Record<Role, PhysicalModel>, request: MoveCorrectionRequest): GeometryReceipt {
  const findings = [
    ...physicalScan(move, models, {
      ...defaults,
      outcome: request.selection.outcome,
      key: request.selection.key,
      contactTolerance: request.contactTolerance,
      crossings: true,
    }),
  ];
  const r = move.results.find((r) => r.id === request.selection.outcome),
    p = r?.poses.find((p) => p.id === request.selection.key);
  if (!r || !p || !findings.length)
    return { status: 'unknown', findings, hands: [], reason: 'Selected physical key unavailable' };
  // physicalScan has drawn this exact key; take one additional skin sample for the explicitly selected non-impact anchors.
  const moment = { move: move.id, outcome: r.id, pose: p.id, seconds: p.seconds };
  const geom = {
    attacker: geometrySample(models.attacker.meshes, true),
    defender: geometrySample(models.defender.meshes, true),
  };
  const selected = manFor(
    move,
    r,
    p,
    request.role,
    measuredSize(models.attacker.skeleton),
    measuredSize(models.defender.skeleton)
  );
  const hands: HandEvidence[] = request.hands.map((hand) => {
    const target = selected[hand].target;
    if (target.kind !== 'body')
      return { hand, status: 'unknown', tolerance: request.contactTolerance, reason: 'No authored body target.' };
    const part = hand === 'leftHand' ? 'left_hand' : 'right_hand';
    if (target.who === request.role && regionBones[part].some((b) => regionBones[target.part].includes(b)))
      return {
        hand,
        status: 'unknown',
        tolerance: request.contactTolerance,
        reason: 'Same-actor overlapping skin regions cannot distinguish contact from identical vertices.',
      };
    const own = selectSkinRegion(
      { role: request.role, model: models[request.role].id, part, bones: regionBones[part] },
      geom[request.role].skin
    );
    const other = selectSkinRegion(
      { role: target.who, model: models[target.who].id, part: target.part, bones: regionBones[target.part] },
      geom[target.who].skin
    );
    const skin = skinProximity(moment, own, other);
    const status =
      skin.kind === 'unknown' || geom[request.role].missingMeshes || geom[target.who].missingMeshes
        ? 'unknown'
        : skin.distanceMetres > request.contactTolerance
          ? 'fail'
          : 'pass';
    return {
      hand,
      status,
      tolerance: request.contactTolerance,
      skin,
      reason: 'Unsigned nearest selected skin vertices; not signed penetration, grip closure or support proof',
    };
  });
  return {
    status: findings.some((f) => f.status === 'fail') || hands.some((h) => h.status === 'fail') ? 'fail' : 'unknown',
    findings,
    hands,
    reason:
      'Focused key only; complete pose/clip dynamics, mesh topology, load support and visual approval are unproven.',
  };
}
export function proposePhysicalCorrection(
  bundle: SourceBundle,
  expectedRevision: string,
  models: Record<Role, PhysicalModel>,
  request: MoveCorrectionRequest
) {
  const men = { attacker: models.attacker.skeleton, defender: models.defender.skeleton };
  const cast = {
    attacker: { id: models.attacker.id, sha256: models.attacker.sha256, size: models.attacker.size },
    defender: { id: models.defender.id, sha256: models.defender.sha256, size: models.defender.size },
  };
  const result = proposeMoveContactCorrection(bundle, expectedRevision, men, request);
  const source = readMoveTreeWithProvenance(bundle.tree, bundle.libraries);
  if (!source.ok || !('proposal' in result)) return { cast, result, physicalAcceptance: 'not-established' as const };
  const r = source.move.results.find((r) => r.id === request.selection.outcome),
    key = r?.poses.find((k) => k.id === request.selection.key);
  try {
    const before = geometry(source.move, models, request);
    if (result.proposal.status !== 'candidate')
      return { cast, result, before, physicalAcceptance: 'not-established' as const };
    const after = geometry(result.proposal.candidate.edited.explicit, models, request);
    return { cast, result, before, after, physicalAcceptance: 'not-established' as const };
  } catch (error) {
    return { cast, result, physicalAcceptance: 'not-established' as const, geometryError: String(error) };
  } finally {
    if (r && key) filePlayback(men, source.move, r).draw(key.seconds * 1000);
  }
}
