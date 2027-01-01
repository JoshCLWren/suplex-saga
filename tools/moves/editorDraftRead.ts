import { independentHeadMessage } from '../../src/data/moveFile/headTracks';
import { retiredMove } from '../../src/data/moveFile/retired';
import { readMove, type Read } from '../../src/data/moveFile/check';
import { move, type Move } from '../../src/data/moveFile/move';
import { matches } from '../../src/data/moveFile/schema';

type Editable = (Extract<Read, { ok: true }> & { warnings: string[] }) | Extract<Read, { ok: false }>;

const unique = (ids: readonly string[]) => new Set(ids).size === ids.length;

/** Only a structurally navigable draft may be shown despite failed move rules.
 * The game, Ready and export always use readMove, not this editor-only parser. */
export function navigable(doc: Move): boolean {
  if (doc.results.some((r) => r.headTracks?.length)) return false;
  if (!unique(doc.results.map((r) => r.id))) return false;
  for (const r of doc.results) {
    const ids = r.poses.map((p) => p.id);
    if (!r.poses.length || r.poses[0].seconds !== 0 || !unique(ids)) return false;
    if (r.poses.some((p, i) => i > 0 && p.seconds <= r.poses[i - 1].seconds)) return false;
    // Each panel reselects a saved span by ID. The two span namespaces are independent.
    if (!unique(r.contacts.map((s) => s.id)) || !unique(r.props.map((s) => s.id))) return false;
    const spans = [...r.contacts, ...r.props];
    if (r.impact && !ids.includes(r.impact.pose)) return false;
    if (r.heldPose && !ids.includes(r.heldPose)) return false;
    if (r.heldLoopFrom && !ids.includes(r.heldLoopFrom)) return false;
    if (
      spans.some(
        (s) => !ids.includes(s.fromPose) || !ids.includes(s.toPose) || ids.indexOf(s.fromPose) > ids.indexOf(s.toPose)
      )
    )
      return false;
    for (const prop of r.props) {
      const angleIds = prop.angles.map((a) => a.id);
      const from = ids.indexOf(prop.fromPose),
        to = ids.indexOf(prop.toPose);
      if (
        !unique(angleIds) ||
        angleIds.some((id) => {
          const i = ids.indexOf(id);
          return i < from || i > to;
        })
      )
        return false;
    }
  }
  const overrideIds = doc.sizeOverrides.map((o) => [o.result, o.pose, o.who, o.attackerSize, o.defenderSize].join('/'));
  return (
    unique(overrideIds) &&
    doc.sizeOverrides.every((o) => doc.results.some((r) => r.id === o.result && r.poses.some((p) => p.id === o.pose)))
  );
}
export function readEditableMove(value: unknown): Editable {
  if (matches(move, value) && value.results.some((r) => r.headTracks?.length))
    return { ok: false, problems: [independentHeadMessage] };
  const checked = readMove(value);
  if (checked.ok) return { ...checked, warnings: [] };
  if (matches(move, value) && value.status === 'draft' && navigable(value))
    return { ok: true, move: value, warnings: checked.problems };
  return checked;
}

export function editableOrThrow(value: unknown): Extract<Editable, { ok: true }> {
  const checked = readEditableMove(value);
  if (!checked.ok) throw Error(checked.problems.join('\n'));
  return checked;
}

export function openEditorDocument(value: unknown): Extract<Editable, { ok: true }> {
  const checked = editableOrThrow(value);
  if (retiredMove(checked.move.id, checked.move.name)) throw Error(checked.move.name + ' is retired.');
  return checked;
}

/** History needs a cheap eligibility check for drafts, not a full semantic warning scan on every row. */
export function historySafe(doc: Move): boolean {
  return doc.status === 'draft' ? navigable(doc) : readMove(doc).ok;
}

/** Local recovery only: preserve the exact navigable draft, including failed move rules. */
export function draftBackup(doc: Move): string {
  if (doc.status !== 'draft' || !navigable(doc)) throw Error('Only a structurally editable Draft can be backed up.');
  const checked = editableOrThrow(doc);
  return JSON.stringify(checked.move, null, 2) + '\n';
}
