import { independentHeadMessage, requireSharedPoseClock } from '../../../src/data/moveFile/headTracks';
/** Conservative author-time seam planner. It never changes the move catalogue or claims physical validity. */
import type { Pose, Result } from '../../../src/data/moveFile/move';
import { pose as poseSchema } from '../../../src/data/moveFile/move';
import { manFor } from '../../../src/data/moveFile/plants';
import { matches } from '../../../src/data/moveFile/schema';
import type { Role } from '../../../src/data/moveFile/sample';
import { length } from '../../../src/data/moveFile/vec';
import { manBetween } from '../editorMix';
import { boundary, protectedKeys } from './contracts';
import { anchorChange, matchingContacts, unsupportedArticulation } from './transitionAnchors';
import { reason, poseDistance, velocityCheck } from './transitionMotion';
import { alignPose, fitFrame, identity, isIdentity, ringBound, roles, same } from './transitionFrame';
import type {
  SegmentSelection,
  SeamLocation,
  TransitionBlock,
  TransitionCandidate,
  TransitionGeometry,
  TransitionPlan,
  TransitionRequest,
} from './transitionTypes';
type Reason = Omit<TransitionBlock, 'kind' | 'exit' | 'entry' | 'disposition'>;

function select(s: SegmentSelection, g: TransitionGeometry, side: 'exit' | 'entry') {
  const result = s.move.results.find((r) => r.id === s.result);
  if (!result) throw Error('Unknown result ' + s.result);
  requireSharedPoseClock(result);
  const from = result.poses.findIndex((p) => p.id === s.from),
    to = result.poses.findIndex((p) => p.id === s.to);
  if (from < 0 || to < from) throw Error('Invalid contiguous segment ' + s.segment);
  const resolved: Result = {
    ...result,
    poses: result.poses.map((p) => ({
      ...p,
      attacker: manFor(s.move, result, p, 'attacker', g.sizes.attacker, g.sizes.defender),
      defender: manFor(s.move, result, p, 'defender', g.sizes.attacker, g.sizes.defender),
    })),
  };
  const keys = resolved.poses.slice(from, to + 1);
  const key = side === 'exit' ? keys[keys.length - 1] : keys[0];
  const location: SeamLocation = {
    move: s.move.id,
    result: s.result,
    segment: s.segment,
    key: key.id,
    seconds: key.seconds,
  };
  return {
    keys,
    key,
    location,
    boundary: boundary(resolved, key.id),
    protected: protectedKeys(result, [key], s.move),
    allProtected: protectedKeys(result, keys, s.move),
    contacts: result.contacts,
    props: result.props,
  };
}
const validGeometry = (g: TransitionGeometry) =>
  !!g.attackerModel &&
  !!g.defenderModel &&
  [g.height.attacker, g.height.defender, g.spread].every((v) => Number.isFinite(v) && v > 0) &&
  Number.isFinite(g.corner);
export function planTransition(request: TransitionRequest): TransitionPlan {
  const { geometry: g } = request;
  const fallback = (s: SegmentSelection, key: string): SeamLocation => ({
    move: s.move.id,
    result: s.result,
    segment: s.segment,
    key,
    seconds: 0,
  });
  let exit = fallback(request.exit, request.exit.to),
    entry = fallback(request.entry, request.entry.from);
  const block = (r: Reason): TransitionBlock => ({
    kind: 'needs_intermediate',
    disposition: [
      'invalid-geometry',
      'invalid-selection',
      'invalid-transformed-keys',
      'invalid-bridge-keys',
      'bridge-duration',
      'event-cardinality',
    ].includes(r.code)
      ? 'incompatible'
      : ['align', 'author'].includes(r.intermediate) || r.code === 'unknown-bridge-velocity'
        ? 'unknown'
        : 'helper',
    ...r,
    exit,
    entry,
  });
  if (!validGeometry(g))
    return block(
      reason(
        'align',
        'invalid-geometry',
        'Provide both actual model IDs, positive poser size ratios and common stage geometry.'
      )
    );
  if ([request.exit, request.entry].some((s) => s.move.results.find((r) => r.id === s.result)?.headTracks?.length))
    return block(reason('author', 'unsupported-independent-tracks', independentHeadMessage));
  let a: ReturnType<typeof select>, b: ReturnType<typeof select>;
  try {
    a = select(request.exit, g, 'exit');
    b = select(request.entry, g, 'entry');
    exit = a.location;
    entry = b.location;
  } catch (e) {
    return block(reason('author', 'invalid-selection', String(e)));
  }
  if (request.frame === 'unknown')
    return block(reason('align', 'unknown-frame', 'Resolve the same casting, axes, origin and stage before joining.'));
  if (a.boundary.ending && request.entryStance) {
    for (const [i, who] of roles.entries()) {
      const stance = request.entryStance[who];
      if (stance !== undefined && stance !== a.boundary.ending[i])
        return block(
          reason(
            a.boundary.ending[i] === 'down'
              ? 'get_up'
              : stance === 'down'
                ? 'author'
                : a.boundary.ending[i] === 'on_top_rope' || stance === 'on_top_rope'
                  ? 'step'
                  : 'turn',
            'stance-mismatch',
            'Outgoing ' +
              a.boundary.ending[i] +
              ' cannot directly satisfy incoming ' +
              stance +
              '. Author the necessary rise, fall, climb or turn.',
            who
          )
        );
    }
  }
  if (a.boundary.held || b.boundary.held || a.boundary.loopStart || b.boundary.loopStart)
    return block(
      reason(
        'release',
        'held-boundary',
        'A held/loop key is protected. An authored continuation must preserve or explicitly release that control point.'
      )
    );
  if (a.boundary.impact || b.boundary.impact)
    return block(
      reason(
        'author',
        'impact-boundary',
        'An impact key is protected. Do not coalesce or insert an automatic bridge at the gameplay event.'
      )
    );
  const protectedSource = { exit: a.allProtected, entry: b.allProtected };
  if (
    (a.allProtected.impact && b.allProtected.impact) ||
    (a.allProtected.held && b.allProtected.held) ||
    (a.allProtected.loopStart && b.allProtected.loopStart)
  )
    return block(
      reason(
        'author',
        'event-cardinality',
        'The existing outcome permits one impact, hold and loop-start. Both selected segments contain a protected event of the same kind; choose an explicit nonduplicating segment.'
      )
    );
  if (a.allProtected.overrides.length || b.allProtected.overrides.length)
    return block(
      reason(
        'author',
        'casting-override',
        'Selected segment has authored size-specific overrides. Preserve them explicitly; do not flatten a single casting into a general reusable segment.'
      )
    );
  if (a.allProtected.propEdges.length || b.allProtected.propEdges.length)
    return block(
      reason(
        'author',
        'prop-events',
        'Selected segment contains protected prop keys. Author them explicitly before generating a generic seam.'
      )
    );
  const contacts = matchingContacts(a.boundary, b.boundary);
  if (!Array.isArray(contacts)) return block(contacts);
  let alignment = identity;
  if (request.frame === 'align-start') {
    const fit = fitFrame(a.key, b.key, g);
    if (!fit)
      return block(
        reason('align', 'undefined-alignment', 'The pair baseline is too short for a reliable common yaw fit.')
      );
    if (Math.abs(fit.yaw) > 15 || length(fit.translation) > 0.45)
      return block(
        reason(
          'align',
          'alignment-limit',
          'Rigid fit exceeds 15° yaw or 45cm translation; place an explicit common frame or authored movement.'
        )
      );
    alignment = fit;
    if (
      !isIdentity(alignment) &&
      (b.keys.some(ringBound) ||
        ringBound(a.key) ||
        b.contacts.some((c) => c.against.kind === 'ring') ||
        b.props.length ||
        b.allProtected.overrides.length)
    )
      return block(
        reason(
          'align',
          'anchored-alignment',
          'Incoming ring/corner/prop/size-override data cannot be moved by a generic rigid rebase.'
        )
      );
  }
  const alignedEntry = b.keys.map((p) => alignPose(p, alignment, g)),
    target = alignedEntry[0];
  if (alignedEntry.some((p) => !matches(poseSchema, p)))
    return block(
      reason(
        'align',
        'invalid-transformed-keys',
        'The common transform moves a pose outside existing move-file bounds.'
      )
    );
  const anchor = anchorChange(a.key, target, g);
  if (anchor) return block(anchor);
  const equal = roles.every((who) => same(a.key[who], target[who]));
  const velocity = velocityCheck(a.keys, alignedEntry, g, !equal);
  if (typeof velocity !== 'string') return block(velocity);
  const base = {
    exit,
    entry,
    alignment,
    alignedEntry,
    contacts,
    velocity,
    geometry: 'unchecked',
    context: structuredClone(g),
    exitPose: structuredClone(a.key),
    exitKeys: structuredClone(a.keys),
    protected: structuredClone(protectedSource),
  } satisfies Omit<TransitionCandidate, 'kind'>;
  if (equal) {
    // Only an unprotected duplicate seam posture can be coalesced. Preserve all explicit metadata elsewhere.
    const keyProtected = (s: typeof a) =>
      s.protected.contactEdges.length || s.protected.propEdges.length || s.protected.overrides.length;
    if (keyProtected(a) || keyProtected(b))
      return block(
        reason(
          'author',
          'protected-seam',
          'Equal pose alone is insufficient: contact/prop edges or casting overrides use this key. Author explicit metadata-preserving continuation.'
        )
      );
    return { ...base, kind: 'direct', coalesce: { entryKey: target.id, exitKey: a.key.id } };
  }
  const unsupported = unsupportedArticulation(a.key, target);
  if (unsupported) return block(unsupported);
  if (target.ease === 'snap')
    return block(
      reason(
        'settle',
        'snap-entry',
        'The existing incoming key uses snap interpolation. Author the intentional transition.'
      )
    );
  const duration = request.bridgeSeconds ?? 0.3;
  if (!Number.isFinite(duration) || duration < 0.16 || duration > 0.45)
    return block(reason('author', 'bridge-duration', 'Generated bridge must be between 160 and 450ms.'));
  const far = poseDistance(a.key, target, g, duration);
  if (far) return block(far);
  // Three explicit samples use the existing editor blend at a smoothstep progression. Existing key easing/timing stays authored.
  const keys = [0.25, 0.5, 0.75].map((t, i) => {
    const share = t * t * (3 - 2 * t),
      mix = (who: Role) =>
        manBetween(a.key[who], target[who], share, { corner: g.corner, spread: g.spread, height: g.height[who] });
    const pose: Pose = {
      id: 'transition_' + (i + 1),
      seconds: duration * t,
      ease: 'steady',
      attacker: mix('attacker'),
      defender: mix('defender'),
    };
    return pose;
  });
  if (keys.some((p) => !matches(poseSchema, p)))
    return block(reason('author', 'invalid-bridge-keys', 'The generated bridge exceeds move-file pose limits.'));
  return { ...base, kind: 'bridge', duration, keys };
}
