/** Tiny non-wrestling author-time data fixture. All role/channel names belong to this fixture alone. */
import { resolveDefinitions } from '../referenceGraph';
import { compileSectionsWithProvenance, type Section, type TimelineEntry } from '../timeline';
import { materializationBudget } from '../materialization';
import { assembleTracks, type Track } from '../tracks';
import { oneIntermediate, type IntermediateAction, type JoinDecision } from '../intermediateActions';

export const DANCER = 'dancer_nova';
export const RIBBON = 'ribbon_a17';
export const FLOOR = 'studio_mark_7';
type Actor = typeof DANCER | typeof RIBBON;
type Ease = 'linear';
type Channel = 'heading' | 'freeFootLift' | 'armLift' | 'ribbonAngle' | 'gripOffset';
type AuthorTrack = Track<Actor, Channel, number, Ease>;
type Pose = { heading: number; support: string };
type PoseRow =
  { id: string; kind: 'pose'; value: Pose } | { id: string; kind: 'inherit'; base: string; patch: Partial<Pose> };

export const fixturePoses: readonly PoseRow[] = [
  { id: 'ready', kind: 'pose', value: { heading: 0, support: FLOOR } },
  { id: 'quarter_turn', kind: 'inherit', base: 'ready', patch: { heading: Math.PI / 2 } },
  { id: 'finish', kind: 'inherit', base: 'quarter_turn', patch: {} },
];
const key = (id: string, seconds: number, pose: string): TimelineEntry<Ease> => ({
  kind: 'key',
  id,
  seconds,
  ease: 'linear',
  pose,
});
export const fixtureSections: readonly Section<Ease>[] = [
  { id: 'prepare', timeline: [key('begin', 0, 'ready'), key('end', 0.24, 'ready')] },
  { id: 'turn', timeline: [key('begin', 0, 'ready'), key('end', 0.6, 'quarter_turn')] },
  { id: 'settled', timeline: [key('begin', 0, 'finish'), key('end', 0.24, 'finish')] },
  { id: 'reverse_turn', timeline: [key('begin', 0, 'finish'), key('end', 0.6, 'ready')] },
];
const duration = 1.5;

function track(id: string, actor: Actor, channel: Channel, values: readonly [number, number][]): AuthorTrack {
  return {
    id,
    actor,
    channel,
    keys: values.map(([seconds, value], i) => ({
      id: id + '_' + i,
      seconds,
      value,
      ease: 'linear',
      source: 'fixture/' + id + '/' + i,
    })),
  };
}
export function compilePivot(slip = false) {
  const budget = materializationBudget({ definitions: 30, entries: 100, keys: 200 });
  const resolve = resolveDefinitions<PoseRow, Pose>(
    fixturePoses,
    'studio poses',
    8,
    (row, dependency) => (row.kind === 'pose' ? structuredClone(row.value) : { ...dependency(row.base), ...row.patch }),
    budget
  );
  const expand = compileSectionsWithProvenance(
    fixtureSections,
    resolve,
    { maxDepth: 8, maxKeys: 40, minSeconds: 0, maxSeconds: 2 },
    budget
  );
  const get = (id: string) => {
    const section = fixtureSections.find((s) => s.id === id);
    if (!section) throw Error(id);
    return section;
  };
  const prepare = get('prepare'),
    turn = get('turn'),
    settled = get('settled'),
    reverse = get('reverse_turn');
  // A fixture-specific stance contract compares the authored heading and support identity.
  // This is an adapter predicate, not a substitute for physical geometry checking.
  const join = (a: Section<Ease>, b: Section<Ease>): JoinDecision => {
    const end = expand(a.timeline).at(-1)?.payload,
      start = expand(b.timeline)[0]?.payload;
    if (!end || !start) return { status: 'unknown', reason: 'Missing authored pose' };
    return end.support === start.support && end.heading === start.heading
      ? { status: 'candidate', reason: 'Same named support and heading' }
      : { status: 'blocked', reason: 'A planted pivot or support transfer is required' };
  };
  const action = (id: string, clip: Section<Ease>): IntermediateAction<Section<Ease>, Actor, 'pivot'> => ({
    id,
    kind: 'pivot',
    roles: [DANCER],
    clip,
    source: 'fixture/' + clip.id,
    seconds: 0.6,
    protectedEvents: [],
  });
  const direct = join(prepare, settled);
  const choices = oneIntermediate(
    [action('forward_quarter', turn), action('reverse_quarter', reverse)],
    { kind: 'pivot', role: DANCER },
    prepare,
    settled,
    join
  );
  const chosen = choices.find((c) => c.status === 'unchecked-candidate');
  if (!chosen) throw Error('No candidate intermediary');
  const authored: TimelineEntry<Ease>[] = [
    { kind: 'segment', ref: prepare.id, prefix: 'prep' },
    { kind: 'segment', ref: chosen.action.clip.id, offset: 0.3, prefix: 'pivot' },
    { kind: 'segment', ref: settled.id, offset: 0.96, prefix: 'finish_a' },
    // Reuse a single named held segment; unique occurrence prefixes preserve source identity.
    { kind: 'segment', ref: settled.id, offset: 1.26, prefix: 'finish_b' },
  ];
  const resolved = expand(authored);
  if (resolved.some((k) => k.payload.support !== FLOOR))
    throw Error('This fixture supports only its single fixed studio mark.');
  const heading: AuthorTrack = {
    id: 'heading',
    actor: DANCER,
    channel: 'heading',
    keys: resolved.map((k) => ({
      id: k.id,
      seconds: k.seconds,
      ease: k.ease,
      value: k.payload.heading,
      source: JSON.stringify(k.origin),
    })),
  };
  const independent: AuthorTrack[] = [
    track('lift', DANCER, 'freeFootLift', [
      [0, 0],
      [0.2, 0],
      [0.3, 0.12],
      [0.9, 0.12],
      [1.04, 0],
      [duration, 0],
    ]),
    track('arm', DANCER, 'armLift', [
      [0, 0],
      [0.18, 0.1],
      [0.8, 0.19],
      [1.13, 0.04],
      [duration, 0],
    ]),
    track('ribbon', RIBBON, 'ribbonAngle', [
      [0, 0],
      [0.11, 0.35],
      [0.61, 1.1],
      [1.17, -0.25],
      [duration, 0],
    ]),
    track('grip', RIBBON, 'gripOffset', [
      [0, 0],
      [0.45, 0],
      [0.73, slip ? 0.09 : 0],
      [0.87, 0],
      [duration, 0],
    ]),
  ];
  const tracks = assembleTracks(
    [heading, ...independent],
    [
      { actor: DANCER, channel: 'heading' },
      { actor: DANCER, channel: 'freeFootLift' },
      { actor: DANCER, channel: 'armLift' },
      { actor: RIBBON, channel: 'ribbonAngle' },
      { actor: RIBBON, channel: 'gripOffset' },
    ],
    { maxSeconds: duration, maxKeys: 20 }
  );
  return {
    tracks,
    resolved,
    authored,
    direct,
    choices: choices.map((c) => ({ id: c.action.id, status: c.status, before: c.before, after: c.after })),
    chosen: chosen.action.id,
    budget: budget.counts(),
    duration,
  };
}
