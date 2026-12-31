import type { NamedPose, TimelineEntry } from '../treeSpec';
import { roles, same } from './transitionFrame';
import type { Pose, Result } from '../../../src/data/moveFile/move';
import type { TransitionCandidate } from './transitionTypes';

/** Prepare explicit named pose/key entries for the existing compiler. The caller still owns the
 * authored outcome, its protected events, contact spans and prop references. No automatic metadata merge. */
export function transitionEntries(plan: TransitionCandidate, namespace: string, exitKey: string, exitSeconds: number) {
  if (!/^[a-z][a-z0-9_]*$/.test(namespace) || !Number.isFinite(exitSeconds) || exitSeconds < 0 || exitSeconds > 30)
    throw Error('Invalid seam namespace or time.');
  if (!/^[a-z][a-z0-9_]*$/.test(exitKey))
    throw Error('Provide the actual compiled exit key, including any explicit prefix.');
  const first = plan.alignedEntry[0].seconds,
    poses: NamedPose[] = [],
    timeline: TimelineEntry[] = [],
    mapping: Record<string, string> = {};
  const put = (p: Pose, id: string, seconds: number) => {
    const name = namespace + '_pose_' + id;
    poses.push({
      kind: 'pose',
      id: name,
      attacker: structuredClone(p.attacker),
      defender: structuredClone(p.defender),
    });
    timeline.push({ kind: 'key', id, seconds, ease: p.ease, pose: name });
  };
  let offset = exitSeconds;
  let incoming = plan.alignedEntry;
  if (plan.kind === 'direct') {
    mapping[incoming[0].id] = exitKey;
    incoming = incoming.slice(1);
  } else {
    for (const p of plan.keys) put(p, namespace + '_bridge_' + p.id, exitSeconds + p.seconds);
    offset += plan.duration;
  }
  for (const p of incoming) {
    const id = namespace + '_entry_' + p.id;
    mapping[p.id] = id;
    put(p, id, offset + p.seconds - first);
  }
  const times = timeline.flatMap((e) => (e.kind === 'key' ? [e.seconds] : []));
  if (times.some((t, i) => t > 30 || t < 0 || t <= (i ? times[i - 1] : exitSeconds)))
    throw Error('Materialized transition would violate timeline ordering/range.');
  return {
    poses,
    timeline,
    namespace,
    exitKey,
    exitSeconds,
    entryKeyMap: mapping,
    contactContinuations: structuredClone(plan.contacts),
  };
}

/** Run after the existing compiler. A proposal is not usable if its actual seam/key mapping or
 * declared continuous contacts were discarded during assembly. Other outcome events still belong
 * to the author and the canonical checker; this does not synthesize impact or hold metadata. */
export function transitionAssemblyProblems(
  plan: TransitionCandidate,
  emitted: ReturnType<typeof transitionEntries>,
  result: Result
): string[] {
  const problems: string[] = [];
  if (!same(emitted, transitionEntries(plan, emitted.namespace, emitted.exitKey, emitted.exitSeconds)))
    return ['Generated entries no longer match this transition plan; replan after editing.'];
  const exit = result.poses.find((p) => p.id === emitted.exitKey);
  if (!exit || exit.seconds !== emitted.exitSeconds || roles.some((who) => !same(exit[who], plan.exitPose[who])))
    problems.push('Compiled exit key is absent, retimed or different from the planned posture.');
  for (const e of emitted.timeline) {
    if (e.kind !== 'key') continue;
    const actual = result.poses.find((p) => p.id === e.id),
      definition = emitted.poses.find((p) => p.id === e.pose);
    if (
      !actual ||
      definition?.kind !== 'pose' ||
      actual.seconds !== e.seconds ||
      actual.ease !== e.ease ||
      roles.some((who) => !same(actual[who], definition[who]))
    )
      problems.push('Compiled transition key ' + e.id + ' is missing, retimed or altered.');
  }
  const first = emitted.entryKeyMap[plan.alignedEntry[0].id],
    entry = result.poses.find((p) => p.id === first);
  if (!exit || !entry) return problems.concat('Compiled seam entry/exit mapping is incomplete.');
  const expectedBridge = emitted.timeline.flatMap((e) => (e.kind === 'key' && e.seconds < entry.seconds ? [e.id] : []));
  const actualBridge = result.poses
    .filter((p) => p.seconds > exit.seconds && p.seconds < entry.seconds)
    .map((p) => p.id);
  if (!same(expectedBridge, actualBridge))
    problems.push('The compiled bridge has extra, missing or reordered keys. Replan intentional edits.');
  for (const c of plan.contacts) {
    const matches = result.contacts.filter((contact) => {
      const { who, part, against, hold } = contact;
      const from = result.poses.find((p) => p.id === contact.fromPose),
        to = result.poses.find((p) => p.id === contact.toPose);
      return (
        same({ who, part, against, hold }, c.constraint) &&
        from &&
        to &&
        from.seconds <= exit.seconds &&
        to.seconds >= entry.seconds
      );
    });
    if (matches.length !== 1)
      problems.push(
        'Missing or ambiguous continuous declared contact ' +
          c.exitContact +
          ' -> ' +
          c.entryContact +
          ' through the seam.'
      );
  }
  return problems;
}
