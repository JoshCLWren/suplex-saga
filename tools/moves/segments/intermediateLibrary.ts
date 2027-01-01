import type { Move, Result } from '../../../src/data/moveFile/move';
import type { Role } from '../../../src/data/moveFile/sample';
import { oneIntermediate, type IntermediateAction, type JoinDecision } from '../../choreography/intermediateActions';
import { planTransition } from './transitions';
import type { Intermediate, SegmentSelection, TransitionRequest } from './transitionTypes';

type Action = IntermediateAction<SegmentSelection, Role, Intermediate>;
interface Source {
  move: string;
  kind: Intermediate;
  id: string;
  from: string;
  to: string;
  role: Role;
}
const selections: readonly Source[] = [
  { move: 'heavy_forearm', kind: 'step', id: 'forearm_step', from: 'start', to: 'plant', role: 'attacker' },
  {
    move: 'blaze_powerbomb',
    kind: 'step',
    id: 'powerbomb_recovery_step',
    from: 'settle',
    to: 'step',
    role: 'attacker',
  },
  { move: 'headbutt', kind: 'step', id: 'headbutt_approach_step', from: 'step_in', to: 'reach', role: 'attacker' },
  { move: 'body_kick', kind: 'turn', id: 'kick_recovery_pivot', from: 'retract', to: 'guard', role: 'attacker' },
  { move: 'elbow_drop', kind: 'get_up', id: 'elbow_drop_rise', from: 'tuck_step', to: 'finish', role: 'attacker' },
  { move: 'midnight_sleeper', kind: 'release', id: 'sleeper_release', from: 'fade', to: 'slump', role: 'attacker' },
  { move: 'headbutt', kind: 'regrip', id: 'headbutt_grip', from: 'reach', to: 'load', role: 'attacker' },
  { move: 'knife_edge_chop', kind: 'settle', id: 'chop_settle', from: 'step_back', to: 'finish', role: 'attacker' },
];
function protectedEvents(m: Move, r: Result, keys: readonly string[]) {
  const start = r.poses.findIndex((p) => p.id === keys[0]),
    end = start + keys.length - 1;
  const touches = (from: string, to: string) =>
    r.poses.findIndex((p) => p.id === from) <= end && r.poses.findIndex((p) => p.id === to) >= start;
  const events: string[] = [];
  for (const key of [r.impact?.pose, r.heldLoopFrom, r.heldPose])
    if (key && keys.includes(key)) events.push('event:' + key);
  // Include spans that fully envelop a slice, not just named edges in it. Never discard existing grips/support.
  for (const c of r.contacts) if (touches(c.fromPose, c.toPose)) events.push('contact:' + c.id);
  for (const p of r.props) if (touches(p.fromPose, p.toPose)) events.push('prop:' + p.id);
  for (const s of m.sizeOverrides)
    if (s.result === r.id && keys.includes(s.pose)) events.push('override:' + s.pose + ':' + s.who);
  return events;
}
/** Named source ranges are references, not a separate hand-kept library of body data. Missing ranges are disclosed. */
export function intermediateLibrary(moves: readonly Move[]) {
  const actions: Action[] = [],
    unavailable: string[] = [];
  for (const s of selections) {
    const m = moves.find((m) => m.id === s.move),
      r = m?.results.find((r) => r.id === 'hit');
    const from = r?.poses.findIndex((p) => p.id === s.from) ?? -1,
      to = r?.poses.findIndex((p) => p.id === s.to) ?? -1;
    if (!m || !r || r.headTracks?.length || m.status !== 'ready' || from < 0 || to <= from) {
      unavailable.push(s.id);
      continue;
    }
    const keys = r.poses.slice(from, to + 1);
    actions.push({
      id: s.id,
      kind: s.kind,
      roles: [s.role],
      clip: { move: m, result: 'hit', segment: s.id, from: s.from, to: s.to },
      source: 'moves/' + s.move + '.json#hit/' + s.from + '..' + s.to,
      seconds: keys[keys.length - 1].seconds - keys[0].seconds,
      protectedEvents: protectedEvents(
        m,
        r,
        keys.map((p) => p.id)
      ),
    });
  }
  return { actions, unavailable };
}
export function suggestWrestlingIntermediate(request: TransitionRequest, actions: readonly Action[]) {
  const blocked = planTransition(request);
  if (blocked.kind !== 'needs_intermediate') return { original: blocked, suggestions: [] };
  const join = (exit: SegmentSelection, entry: SegmentSelection): JoinDecision => {
    // Independently aligning each seam can move the same middle action twice; first slice only uses a declared shared frame.
    if (request.frame !== 'shared')
      return { status: 'unknown', reason: 'Place all three segments in one shared frame first.' };
    const enteringDestination = entry === request.entry;
    if (enteringDestination && request.entryStance && Object.keys(request.entryStance).length) {
      const source = exit.move.results.find((r) => r.id === exit.result);
      if (source?.poses.at(-1)?.id !== exit.to)
        return {
          status: 'unknown',
          reason: 'Intermediate ends inside a source outcome; required final stance is not established.',
        };
    }
    const plan = planTransition({
      exit,
      entry,
      geometry: request.geometry,
      frame: 'shared',
      bridgeSeconds: request.bridgeSeconds,
      ...(enteringDestination && { entryStance: request.entryStance }),
    });
    if (plan.kind === 'needs_intermediate') return { status: 'blocked', reason: plan.code + ': ' + plan.reason };
    if (plan.velocity === 'missing-neighbour')
      return { status: 'unknown', reason: 'Missing endpoint velocity evidence.' };
    return { status: 'candidate', reason: plan.kind + '; actual assembled-model geometry unchecked' };
  };
  return {
    original: blocked,
    suggestions: oneIntermediate(
      actions,
      { kind: blocked.intermediate, role: blocked.role },
      request.exit,
      request.entry,
      join
    ),
  };
}
