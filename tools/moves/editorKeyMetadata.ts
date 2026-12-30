import { pose, type Move, type Result } from '../../src/data/moveFile/move';
import { matches } from '../../src/data/moveFile/schema';
import { editableOrThrow } from './editorDraftRead';

const easeSpec = pose.spec.kind === 'object' ? pose.spec.fields.ease : undefined;
export const keyEases = easeSpec?.kind === 'enum' ? easeSpec.values : [];

/** Rename within one outcome, updating every reference in the same atomic Draft edit. */
export function editKeyMetadata(doc: Move, outcome: string, key: string, name: string, ease: string): Move {
  const result = doc.results.find((r) => r.id === outcome);
  const original = result?.poses.find((p) => p.id === key);
  if (!result || !original) throw Error('Select a named step first.');
  const changed = { ...original, id: name, ease };
  if (!matches(pose, changed))
    throw Error('Use a lowercase step name (letters, digits, underscores) and an allowed easing.');
  if (name !== key && result.poses.some((p) => p.id === name)) throw Error('This outcome already has that step name.');
  if (name === key && ease === original.ease) return doc;
  const rename = (id: string) => (id === key ? name : id);
  const span = <T extends { fromPose: string; toPose: string }>(s: T): T => ({
    ...s,
    fromPose: rename(s.fromPose),
    toPose: rename(s.toPose),
  });
  const next: Result = {
    ...result,
    poses: result.poses.map((p) => (p === original ? changed : p)),
    impact: result.impact && { ...result.impact, pose: rename(result.impact.pose) },
    heldPose: result.heldPose === null ? null : rename(result.heldPose),
    ...(result.heldLoopFrom !== undefined && { heldLoopFrom: rename(result.heldLoopFrom) }),
    contacts: result.contacts.map(span),
    props: result.props.map((p) => ({ ...span(p), angles: p.angles.map((a) => ({ ...a, id: rename(a.id) })) })),
  };
  return editableOrThrow({
    ...doc,
    status: 'draft',
    results: doc.results.map((r) => (r === result ? next : r)),
    sizeOverrides: doc.sizeOverrides.map((o) => (o.result === result.id ? { ...o, pose: rename(o.pose) } : o)),
  }).move;
}
