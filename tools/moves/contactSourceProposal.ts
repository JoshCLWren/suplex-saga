/** Dry-run occurrence-local authored hip corrections evaluated with the actual game poser. */
import type { Anchors, Contact, Control, Controls } from '../../src/choreography/contactSolver';
import { dryRunCorrection, type CorrectionProposal } from '../choreography/correctionProposal';
import type { Move, Result, Pose } from '../../src/data/moveFile/move';
import type { Role } from '../../src/data/moveFile/sample';
import type { Man } from '../../src/data/moveFile/body';
import { manFor } from '../../src/data/moveFile/plants';
import { mix, type Vec } from '../../src/data/moveFile/vec';
import { filePlayback } from '../../src/scenes/three/fromFile/matchPlayback';
import { measuredSize, surfaceAt } from '../../src/scenes/three/fromFile/modelFit';
import { sizeOf } from '../../src/scenes/three/fromFile/parts';
import type { Men } from '../../src/scenes/three/fromFile/pose';
import { readMoveTreeWithProvenance } from './treeCompile';
import { sourceRevision, editSource, type EditedSource, type SourceBundle, type SourceEdit } from './treeSourceEdit';
import type { DefinitionOrigin, ResolvedOrigin } from './treeProvenance';

type HipAxis = 'forward' | 'up' | 'right';
type Hand = 'leftHand' | 'rightHand';
type Selection = { outcome: Result['id']; key: string };
export interface HipCorrectionLimit {
  axis: HipAxis;
  /** World metre displacement relative to the original key. Zero must be in range. */
  min: number;
  max: number;
  step: number;
}
export interface MoveCorrectionRequest {
  selection: Selection;
  role: Role;
  hands: readonly Hand[];
  limits: readonly HipCorrectionLimit[];
  contactTolerance: number;
  plantTolerance: number;
  maxEvaluations: number;
  maxRefinements: number;
}
export interface LocalCandidate {
  edit: SourceEdit;
  edited: EditedSource;
}
type Location = { selection: Selection; role: Role; origin: ResolvedOrigin; owner?: DefinitionOrigin; field: 'hips' };
export type MoveCorrection =
  | { status: 'unknown'; reason: string; applied: false; requiresAuthorAcceptance: true }
  | { location: Location; proposal: CorrectionProposal<LocalCandidate> };
const roles: readonly Role[] = ['attacker', 'defender'];
const feet = ['leftFoot', 'rightFoot'] as const;

function patched(file: Move, result: Result, key: Pose, role: Role, hip: Man['hips']): { move: Move; result: Result } {
  const changed: Result = {
    ...result,
    poses: result.poses.map((p) => (p.id === key.id ? { ...p, [role]: { ...p[role], hips: hip } } : p)),
  };
  return { move: { ...file, results: file.results.map((r) => (r.id === result.id ? changed : r)) }, result: changed };
}
/** Poses each trial through the same full cursor at the exact key; no frozen other actor/loose-history substitution. */
export function proposeMoveContactCorrection(
  bundle: SourceBundle,
  expectedRevision: string,
  men: Men,
  request: MoveCorrectionRequest
): MoveCorrection {
  const unknown = (reason: string): MoveCorrection => ({
    status: 'unknown',
    reason,
    applied: false,
    requiresAuthorAcceptance: true,
  });
  if (sourceRevision(bundle) !== expectedRevision)
    return unknown('Source revision conflict; reopen source before proposing.');
  if (
    !request.hands.length ||
    new Set(request.hands).size !== request.hands.length ||
    !request.limits.length ||
    new Set(request.limits.map((l) => l.axis)).size !== request.limits.length
  )
    return unknown('Choose explicit unique hands and permitted hip axes.');
  if (
    !Number.isFinite(request.contactTolerance) ||
    request.contactTolerance < 0 ||
    !Number.isFinite(request.plantTolerance) ||
    request.plantTolerance < 0
  )
    return unknown('Contact and plant tolerances must be finite nonnegative metres.');
  const src = readMoveTreeWithProvenance(bundle.tree, bundle.libraries);
  if (!src.ok) return unknown(src.problems.join('; '));
  const result = src.move.results.find((r) => r.id === request.selection.outcome),
    key = result?.poses.find((p) => p.id === request.selection.key);
  const origin = src.provenance.results
    .find((r) => r.id === request.selection.outcome)
    ?.keys.find((k) => k.id === request.selection.key);
  if (!result || !key || !origin) return unknown('Unknown source occurrence.');
  const ownerId = origin.owners[request.role].find((o) => o.field === 'hips')?.definition;
  const location: Location = {
    selection: request.selection,
    role: request.role,
    origin,
    owner: src.provenance.definitions.find((d) => d.kind === 'pose' && d.id === ownerId),
    field: 'hips',
  };
  if (!ownerId || !location.owner) return unknown('Cannot identify the authored hips field provider.');
  // The existing edit-back transaction replaces base body fields, not a size-specific override.
  if (src.move.sizeOverrides.some((o) => o.result === result.id && o.pose === key.id && o.who === request.role))
    return unknown('Selected occurrence has a size-specific body override; edit that casting explicitly instead.');
  const [aSize, dSize] = [measuredSize(men.attacker), measuredSize(men.defender)];
  const selected = manFor(src.move, result, key, request.role, aSize, dSize);
  if (request.hands.some((h) => selected[h].target.kind !== 'body'))
    return unknown('Selected hand has no authored body target.');
  const spread = (sizeOf(men.attacker) + sizeOf(men.defender)) / 2;
  const high = selected.hips.from === 'corner' ? 1 : sizeOf(men[request.role]);
  if (![spread, high].every((v) => Number.isFinite(v) && v > 0)) return unknown('Actual poser scale unavailable.');
  const control: Control[] = request.limits.map((l) => ({
    id: l.axis,
    unit: 'metres',
    initial: 0,
    min: l.min,
    max: l.max,
    step: l.step,
  }));
  if (control.some((c) => ![c.min, c.max, c.step].every(Number.isFinite) || c.min > 0 || c.max < 0 || c.step <= 0))
    return unknown('Invalid correction limits; each permits zero and a finite positive step.');
  const hip = (values: Controls): Man['hips'] => ({
    ...selected.hips,
    forward: selected.hips.forward + (values.get('forward') ?? 0) / spread,
    up: selected.hips.up + (values.get('up') ?? 0) / high,
    right: selected.hips.right + (values.get('right') ?? 0) / spread,
  });
  const draw = (move: Move, r: Result) => filePlayback(men, move, r).draw(key.seconds * 1000);
  try {
    draw(src.move, result);
  } catch (error) {
    return unknown('Cannot pose selected original key: ' + String(error));
  }
  const contacts: Contact[] = [],
    reads = new Map<string, () => Vec | undefined>();
  const protect = (id: string, p: Vec, read: () => Vec) => {
    reads.set(id + '.fixed', () => p);
    reads.set(id, read);
    contacts.push({
      id: id + '.plant',
      a: id,
      b: id + '.fixed',
      hard: true,
      priority: 0,
      tolerance: request.plantTolerance,
      stiffness: 1,
    });
  };
  for (const role of roles) {
    const posed = manFor(src.move, result, key, role, aSize, dSize);
    for (const foot of feet) {
      if (posed[foot].target.kind === 'relaxed' || posed[foot].slides === 'yes') continue;
      const side = foot === 'leftFoot' ? 'l' : 'r';
      for (const bone of ['foot_' + side, 'ball_' + side]) {
        if (!men[role].has(bone)) return unknown('Required plant bone unavailable: ' + role + '.' + bone);
        protect(role + '.' + bone, men[role].at(bone), () => men[role].at(bone));
      }
    }
  }
  for (const hand of request.hands) {
    const target = selected[hand].target;
    if (target.kind !== 'body') continue;
    const side = hand === 'leftHand' ? 'l' : 'r',
      man = men[request.role];
    const palm = hand + '.palm',
      goal = hand + '.target';
    reads.set(palm, () => mix(man.at('hand_' + side), man.at('middle_01_' + side), 0.6));
    reads.set(goal, () =>
      surfaceAt(
        men[target.who],
        target.part,
        [target.offset.forward, target.offset.up, target.offset.right],
        man.at('upperarm_' + side)
      )
    );
    contacts.push({
      id: hand + '.contact',
      a: palm,
      b: goal,
      hard: true,
      priority: 1,
      tolerance: request.contactTolerance,
      stiffness: 1,
    });
  }
  const evaluate = (values: Controls): Anchors => {
    const next = patched(src.move, result, key, request.role, hip(values));
    draw(next.move, next.result);
    return new Map(
      [...reads].flatMap(([id, read]): [string, Vec][] => {
        const p = read();
        return p ? [[id, p]] : [];
      })
    );
  };
  try {
    const proposal = dryRunCorrection(
      {
        controls: control,
        contacts,
        evaluate,
        maxEvaluations: request.maxEvaluations,
        maxRefinements: request.maxRefinements,
      },
      (values) => {
        const edit: SourceEdit = {
          scope: { kind: 'occurrence', selection: request.selection },
          role: request.role,
          replace: { hips: hip(values) },
        };
        const edited = editSource(bundle, expectedRevision, edit);
        const expected = patched(src.move, result, key, request.role, hip(values));
        if (JSON.stringify(edited.explicit.results) !== JSON.stringify(expected.move.results))
          throw Error('Materialized movement differs from trial.');
        if (
          edited.receipt.changed.length !== 1 ||
          edited.receipt.changed[0].key !== request.selection.key ||
          edited.receipt.changed[0].outcome !== request.selection.outcome
        )
          throw Error('Expected exactly one local occurrence change.');
        return { edit, edited };
      }
    );
    return { location, proposal };
  } catch (error) {
    return unknown(String(error));
  } finally {
    // Restore the original displayed key, even following a rejected trial.
    draw(src.move, result);
  }
}
