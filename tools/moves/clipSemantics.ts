import type { Result } from '../../src/data/moveFile/move';

/** Sampling owns geometry, not the editor's named events, contacts or outcomes. A changed
 * timeline requires an explicit mapping; never silently move an event to a nearby sample. */
export function retainAuthoredHit(authored: Result, measured: Result): Result {
  const ids = new Set(measured.poses.map((pose) => pose.id));
  const requireKey = (id: string) => {
    if (!ids.has(id)) throw new Error(`Missing authored hit key "${id}"; name it in the clip setup before extracting.`);
  };
  for (const p of authored.poses) if (!/^(?:f|frame)_\d+$/.test(p.id)) requireKey(p.id);
  for (const c of authored.contacts) {
    requireKey(c.fromPose);
    requireKey(c.toPose);
  }
  if (authored.impact) requireKey(authored.impact.pose);
  if (authored.heldPose) requireKey(authored.heldPose);
  if (authored.heldLoopFrom) requireKey(authored.heldLoopFrom);
  for (const old of authored.contacts) {
    const candidate = measured.contacts.find((contact) => contact.id === old.id);
    if (candidate && (candidate.who !== old.who || candidate.against.kind !== old.against.kind)) {
      throw new Error(`Contact "${old.id}" changed participants; reconcile the setup before extracting.`);
    }
  }
  for (const prop of authored.props) {
    requireKey(prop.fromPose);
    requireKey(prop.toPose);
    for (const angle of prop.angles) requireKey(angle.id);
  }
  const authoredIds = new Set(authored.contacts.map((c) => c.id));
  return {
    ...authored,
    poses: measured.poses,
    impact: authored.impact ?? measured.impact,
    contacts: [...authored.contacts, ...measured.contacts.filter((c) => !authoredIds.has(c.id))],
  };
}
