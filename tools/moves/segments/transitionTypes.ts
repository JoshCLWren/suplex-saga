import type { Move, Pose, Result } from '../../../src/data/moveFile/move';
import type { Role, Size } from '../../../src/data/moveFile/sample';
import type { protectedKeys } from './contracts';
import type { Vec } from '../../../src/data/moveFile/vec';

/** Identity and inclusive key range in a validated source move. Roles are not silently swapped. */
export interface SegmentSelection {
  move: Move;
  result: Result['id'];
  segment: string;
  from: string;
  to: string;
}

/** Actual size ratios from the game poser, not the source model's height in metres.
 * Both sides must be resolved for the same selected casting. */
export interface TransitionGeometry {
  attackerModel: string;
  defenderModel: string;
  sizes: Record<Role, Size>;
  spread: number;
  height: Record<Role, number>;
  corner: number;
}

export interface TransitionRequest {
  exit: SegmentSelection;
  entry: SegmentSelection;
  geometry: TransitionGeometry;
  /** shared: already same world frame. align-start: author permits one rigid horizontal rebase.
   * unknown: never infer correspondence from similar-looking phases or names. */
  frame: 'shared' | 'align-start' | 'unknown';
  bridgeSeconds?: number;
  /** A declared entry requirement; internal stance is not guessed from a phase label. */
  entryStance?: Partial<Record<Role, Result['attackerEnds']>>;
}

export interface SeamLocation {
  move: string;
  result: Result['id'];
  segment: string;
  key: string;
  seconds: number;
}

export interface RigidAlignment {
  /** Same yaw and translation for both bodies, measured in physical world metres. */
  yaw: number;
  translation: Vec;
}

export type Intermediate = 'align' | 'step' | 'turn' | 'regrip' | 'get_up' | 'release' | 'settle' | 'author';
export interface TransitionBlock {
  kind: 'needs_intermediate';
  /** helper suggests a deliberate movement; incompatible is a malformed/invalid request;
   * unknown needs author evidence or an unsupported constraint resolved. */
  disposition: 'helper' | 'incompatible' | 'unknown';
  intermediate: Intermediate;
  code: string;
  reason: string;
  role?: Role;
  limb?: 'leftHand' | 'rightHand' | 'leftFoot' | 'rightFoot';
  exit: SeamLocation;
  entry: SeamLocation;
}

interface PairContinuation {
  /** The two original contact span IDs. Preserve/remap them explicitly in the compiled outcome. */
  exitContact: string;
  entryContact: string;
  constraint: Pick<Result['contacts'][number], 'who' | 'part' | 'against' | 'hold'>;
}

interface Candidate {
  exit: SeamLocation;
  entry: SeamLocation;
  alignment: RigidAlignment;
  context: TransitionGeometry;
  exitPose: Pose;
  /** Contiguous selected prefix, including the actual preceding key used for endpoint motion. */
  exitKeys: Pose[];
  protected: { exit: ReturnType<typeof protectedKeys>; entry: ReturnType<typeof protectedKeys> };
  /** Full incoming selection, local seconds and original key IDs preserved, detached from source. */
  alignedEntry: Pose[];
  /** Relative bridge keys are explicit data; caller chooses new non-colliding IDs and offset. */
  contacts: PairContinuation[];
  velocity: 'bounded-root-tangents' | 'missing-neighbour';
  /** Never a physical pass: actual selected-model geometry and full assembled outcome remain to be checked. */
  geometry: 'unchecked';
}

export type TransitionCandidate = Candidate &
  (
    | { kind: 'direct'; coalesce: { entryKey: string; exitKey: string } }
    | { kind: 'bridge'; duration: number; keys: Pose[] }
  );
export type TransitionPlan = TransitionBlock | TransitionCandidate;

export interface GeometryFinding {
  status: 'pass' | 'fail' | 'unknown';
  reason?: string;
}
export type TransitionGeometryResult =
  | { status: 'unchecked'; reason: string }
  | { status: 'fail' | 'unknown'; failures: GeometryFinding[]; unknown: GeometryFinding[] }
  | { status: 'no-reported-failure'; checked: number; qualifier: string };

/** A solver candidate is not a geometry receipt. Feed the actual assembled-result scanner findings,
 * including unknowns; empty receipts cannot be counted as validated. */
export function assessTransitionGeometry(findings: Iterable<GeometryFinding>): TransitionGeometryResult {
  let count = 0;
  const failures: GeometryFinding[] = [],
    unknown: GeometryFinding[] = [];
  for (const finding of findings) {
    count++;
    if (finding.status === 'fail') failures.push(finding);
    if (finding.status === 'unknown') unknown.push(finding);
  }
  if (!count) return { status: 'unchecked', reason: 'No physical findings for the assembled outcome.' };
  if (failures.length) return { status: 'fail', failures, unknown };
  if (unknown.length) return { status: 'unknown', failures, unknown };
  return {
    status: 'no-reported-failure',
    checked: count,
    qualifier: 'Only the measured findings passed; this is not proof of collision-free movement.',
  };
}
