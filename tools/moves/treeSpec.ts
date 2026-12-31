/** Optional author-time format. All pose/body, timeline and outcome fields come from the game schema. */
import { man, manFields } from '../../src/data/moveFile/body';
import { moveFields, poseFields, resultFields } from '../../src/data/moveFile/move';
import {
  type Infer,
  list,
  number,
  object,
  oneOf,
  optional,
  partialObject,
  text,
  union,
} from '../../src/data/moveFile/schema';

const id = (description: string) => text(description, '^[a-z][a-z0-9_]*$');
const manPatch = partialObject('Replace specified complete body fields; omitted fields inherit.', manFields);

const namedPose = union('A reusable timed-independent pair posture or a single-parent variation.', [
  object('A complete pair pose.', {
    kind: oneOf('Definition kind.', ['pose']),
    id: id('Unique library posture identifier.'),
    attacker: man,
    defender: man,
  }),
  object('Extend exactly one named posture. No recursive object merging.', {
    kind: oneOf('Definition kind.', ['inherit']),
    id: id('Unique library posture identifier.'),
    base: id('Named parent pose.'),
    attacker: optional(manPatch),
    defender: optional(manPatch),
  }),
]);

const entry = union('An ordered named key or a segment inclusion.', [
  object('Place an untimed pose on this outcome timeline.', {
    kind: oneOf('Entry kind.', ['key']),
    id: poseFields.id,
    seconds: poseFields.seconds,
    ease: poseFields.ease,
    pose: id('Named posture to resolve.'),
  }),
  object('Insert an ordered segment. Add offset seconds to its keys.', {
    kind: oneOf('Entry kind.', ['segment']),
    ref: id('Named segment to resolve.'),
    offset: optional(number('Time offset added to the segment keys, default zero.', { min: 0, max: 30 })),
    prefix: optional(id('Explicit key-id namespace when reusing a segment within an outcome.')),
  }),
]);

const segment = object('A reusable ordered sequence with local times and stable key identifiers.', {
  id: id('Unique segment identifier.'),
  timeline: list('Key and/or segment entries in their authored order.', entry),
});
const libraryFields = {
  poses: list('Named reusable pose definitions.', namedPose),
  segments: list('Named reusable timeline definitions.', segment),
};
export const moveLibrary = object('An explicitly supplied reusable authoring library.', {
  format: oneOf('Library version.', ['move-library/1']),
  ...libraryFields,
});

const { poses: _poses, ...resultMetadata } = resultFields;
const { format: _format, results: _results, ...moveMetadata } = moveFields;
const treeResult = object('Existing result metadata plus an ordered timeline of pose/segment references.', {
  ...resultMetadata,
  timeline: list('The ordered branch, including any shared prefix.', entry),
});
export const moveTree = object('Author-time tree compiled to one existing explicit Move.', {
  format: oneOf('Authoring format version.', ['move-tree/1']),
  ...moveMetadata,
  ...libraryFields,
  results: list('Existing outcome branches.', treeResult),
});

export type MoveTree = Infer<typeof moveTree>;
export type MoveLibrary = Infer<typeof moveLibrary>;
export type NamedPose = Infer<typeof namedPose>;
export type TimelineEntry = Infer<typeof entry>;
export type Segment = Infer<typeof segment>;
