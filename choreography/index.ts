/** Internal, domain-neutral authoring API. Game adapters remain outside this dependency boundary. */
export { resolveDefinitions } from '../tools/choreography/referenceGraph';
export {
  materializationBudget,
  DEFAULT_MATERIALIZATION_LIMITS,
  type MaterializationBudget,
  type MaterializationCounts,
} from '../tools/choreography/materialization';
export {
  compileSections,
  compileSectionsWithProvenance,
  type TimelineEntry,
  type TimelineLimits,
  type Section,
  type ResolvedKey,
  type TracedKey,
  type Occurrence,
  type KeyOrigin,
} from '../tools/choreography/timeline';
export {
  assembleTracks,
  requireAlignment,
  type Track,
  type TrackKey,
  type Tracks,
  type Ownership,
} from '../tools/choreography/tracks';

// Experimental bounded suggestions, not physical or general animation certification.
export {
  oneIntermediate,
  type IntermediateAction,
  type IntermediateSuggestion,
  type JoinDecision,
} from '../tools/choreography/intermediateActions';
export {
  solveContacts,
  type Point3,
  type Controls,
  type Anchors,
  type Control,
  type Contact,
  type ContactProblem,
  type ContactResidual,
  type ContactSolution,
} from '../src/choreography/contactSolver';
