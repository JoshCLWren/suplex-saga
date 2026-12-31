import { independentHeadMessage } from '../../../src/data/moveFile/headTracks';
import type { NamedPose, TimelineEntry } from '../treeSpec';
import { roles, same } from './transitionFrame';
import type { Pose, Result } from '../../../src/data/moveFile/move';
import type { TransitionCandidate } from './transitionTypes';

/** Prepare explicit named pose/key entries for the existing compiler. The caller still owns the
 * authored outcome, its protected events, contact spans and prop references. No automatic metadata merge. */
export function transitionEntries(
  plan: TransitionCandidate,
  namespace: string,
  exitKey: string,
  exitSeconds: number,
  outgoingKeyMap: Readonly<Record<string, string>> = {}
) {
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
    exitKeyMap: Object.fromEntries(
      plan.exitKeys.map((p) => [p.id, p.id === plan.exit.key ? exitKey : (outgoingKeyMap[p.id] ?? p.id)])
    ),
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
  if (result.headTracks?.length) return [independentHeadMessage];
  if (
    !same(emitted, transitionEntries(plan, emitted.namespace, emitted.exitKey, emitted.exitSeconds, emitted.exitKeyMap))
  )
    return ['Generated entries no longer match this transition plan; replan after editing.'];
  const exitIndex = result.poses.findIndex((p) => p.id === emitted.exitKey),
    exit = result.poses[exitIndex];
  const actualPrefix = result.poses.slice(Math.max(0, exitIndex + 1 - plan.exitKeys.length), exitIndex + 1);
  const timeOffset = emitted.exitSeconds - plan.exitPose.seconds;
  if (
    actualPrefix.length !== plan.exitKeys.length ||
    plan.exitKeys.some((p, i) => {
      const actual = actualPrefix[i];
      return (
        !actual ||
        actual.id !== emitted.exitKeyMap[p.id] ||
        Math.abs(actual.seconds - (p.seconds + timeOffset)) > 1e-8 ||
        actual.ease !== p.ease ||
        roles.some((who) => !same(actual[who], p[who]))
      );
    })
  )
    problems.push('Compiled exit segment or preceding motion is missing, retimed or altered; replan this seam.');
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
  const expected = emitted.timeline.flatMap((e) => (e.kind === 'key' ? [e.id] : []));
  const actual = result.poses.slice(exitIndex + 1, exitIndex + 1 + expected.length).map((p) => p.id);
  if (!same(expected, actual))
    problems.push('The compiled transition segment has extra, missing or reordered keys; replan intentional edits.');
  for (const [side, manifest, mapping] of [
    ['exit', plan.protected.exit, emitted.exitKeyMap],
    ['entry', plan.protected.entry, emitted.entryKeyMap],
  ] as const) {
    if (
      manifest.impact &&
      (result.impact?.pose !== mapping[manifest.impact.pose] || result.impact.sound !== manifest.impact.sound)
    )
      problems.push('Missing or changed protected impact ' + manifest.impact.pose + '.');
    if (manifest.held && result.heldPose !== mapping[manifest.held])
      problems.push('Missing or changed protected held key ' + manifest.held + '.');
    if (manifest.loopStart && result.heldLoopFrom !== mapping[manifest.loopStart])
      problems.push('Missing or changed protected loop-start ' + manifest.loopStart + '.');
    for (const c of manifest.contactEdges) {
      const { who, part, against, hold } = c;
      const from = mapping[c.fromPose],
        to = mapping[c.toPose];
      const continuation = plan.contacts.some((p) => (side === 'exit' ? p.exitContact : p.entryContact) === c.id);
      const matches = result.contacts.filter((d) => {
        if (!same({ who, part, against, hold }, { who: d.who, part: d.part, against: d.against, hold: d.hold }))
          return false;
        const da = result.poses.find((p) => p.id === d.fromPose),
          db = result.poses.find((p) => p.id === d.toPose),
          a = result.poses.find((p) => p.id === from),
          b = result.poses.find((p) => p.id === to);
        if (!da || !db) return false;
        return (
          (!from || (a && (continuation ? da.seconds <= a.seconds : da.id === a.id))) &&
          (!to || (b && (continuation ? db.seconds >= b.seconds : db.id === b.id)))
        );
      });
      if (matches.length !== 1) problems.push('Missing or changed protected contact edge ' + c.id + '.');
    }
  }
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
