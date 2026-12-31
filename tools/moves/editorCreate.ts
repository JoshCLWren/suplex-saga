import { requireSharedPoseClock } from '../../src/data/moveFile/headTracks';
/** Draft authoring uses the game schema. Never change an input, or advertise generated motion as ready. */
import type { Man } from '../../src/data/moveFile/body';
import { readMove } from '../../src/data/moveFile/check';
import type { Move, Pose, Result } from '../../src/data/moveFile/move';

export type Rules = Move['rules'];
export type Identity = Pick<Move, 'id' | 'name' | 'category' | 'rules'>;
export type DraftOutcome = 'miss' | 'blocked';
export const hitOf = (move: Move): Result => {
  const result = move.results.find((r) => r.id === 'hit');
  if (!result?.poses.length) throw new Error('Pick a source with a posed hit.');
  requireSharedPoseClock(result);
  return result;
};

export function checkedDraft(file: Move): Move {
  const read = readMove({ ...file, status: 'draft' });
  if (!read.ok) throw new Error(read.problems.join('\n'));
  if (!read.move.name.trim()) throw new Error('Give the new move a name.');
  return read.move;
}

export function copyDraft(source: Move, identity: Identity): Move {
  if (source.id === identity.id) throw new Error('Choose a different ID for the copy.');
  return checkedDraft(structuredClone({ ...source, ...identity }));
}

export interface Piece {
  source: Move;
  from: string;
  to: string;
}

export interface MomentChoice {
  piece: number;
  pose: string;
}

export const joinedId = (index: number, key: string) => 'p' + (index + 1) + '_' + key;

export interface Assembly {
  pieces: Piece[];
  joinSeconds: number;
  impact: MomentChoice;
  sound: NonNullable<Result['impact']>['sound'];
  held: MomentChoice | null;
  attackerEnds: Result['attackerEnds'];
  defenderEnds: Result['defenderEnds'];
}

export function rowsOf(piece: Piece): Pose[] {
  const keys = hitOf(piece.source).poses;
  const lo = keys.findIndex((k) => k.id === piece.from);
  const hi = keys.findIndex((k) => k.id === piece.to);
  if (lo < 0 || hi < lo) throw new Error('Choose a range in forward time.');
  return keys.slice(lo, hi + 1);
}

/** Smoothstep from the end of one clip to the start of the next over real time.
 * Never silently lift or unlock failed planted feet: report the check and let the author pick a compatible join. */
export function assembleDraft(identity: Identity, assembly: Assembly): Move {
  const { pieces, joinSeconds, impact, sound, held } = assembly;
  if (!pieces.length) throw new Error('Add a move piece or a library pose.');
  if (!Number.isFinite(joinSeconds) || joinSeconds <= 0) throw new Error('The join must take positive time.');
  const result: Result = {
    id: 'hit',
    impact: { pose: joinedId(impact.piece, impact.pose), sound },
    heldPose: held ? joinedId(held.piece, held.pose) : null,
    attackerEnds: assembly.attackerEnds,
    defenderEnds: assembly.defenderEnds,
    poses: [],
    contacts: [],
    props: [],
  };
  const sizeOverrides: Move['sizeOverrides'] = [];
  for (const [i, piece] of pieces.entries()) {
    const hit = hitOf(piece.source),
      rows = rowsOf(piece);
    const local = (s: string) => joinedId(i, s);
    const keys = hit.poses.map((p) => p.id);
    const left = keys.indexOf(rows[0].id),
      right = left + rows.length - 1;
    const contains = (s: string) => {
      const n = keys.indexOf(s);
      return n >= left && n <= right;
    };
    const time = i ? result.poses[result.poses.length - 1].seconds + joinSeconds : 0;
    for (const [j, key] of rows.entries()) {
      result.poses.push({
        ...structuredClone(key),
        id: local(key.id),
        seconds: Math.round((time + key.seconds - rows[0].seconds) * 1e6) / 1e6,
        ease: i > 0 && j === 0 ? 'smooth' : key.ease,
      });
    }
    const clipped = (span: { fromPose: string; toPose: string }) => {
      const a = Math.max(left, keys.indexOf(span.fromPose)),
        b = Math.min(right, keys.indexOf(span.toPose));
      return b < a ? null : { fromPose: local(keys[a]), toPose: local(keys[b]) };
    };
    for (const c of hit.contacts) {
      const range = clipped(c);
      if (range) result.contacts.push({ ...structuredClone(c), ...range, id: local(c.id) });
    }
    for (const p of hit.props) {
      const range = clipped(p);
      if (!range) continue;
      // An interior trim can cut between two authored weapon angles. Preserve the curve, not a default orientation.
      const angles = p.angles
        .map((a) => ({ ...a, time: hit.poses[keys.indexOf(a.id)].seconds }))
        .sort((a, b) => a.time - b.time);
      const at = (key: Pose) => {
        const lo = angles.filter((a) => a.time <= key.seconds).at(-1) ?? angles[0];
        const hi = angles.find((a) => a.time >= key.seconds) ?? angles.at(-1);
        if (!lo || !hi) return [];
        const t = hi.time > lo.time ? (key.seconds - lo.time) / (hi.time - lo.time) : 0;
        const lerp = (a: number, b: number) => a + (b - a) * t;
        return [
          {
            id: local(key.id),
            points: {
              forward: lerp(lo.points.forward, hi.points.forward),
              up: lerp(lo.points.up, hi.points.up),
              right: lerp(lo.points.right, hi.points.right),
            },
          },
        ];
      };
      result.props.push({
        ...structuredClone(p),
        ...range,
        id: local(p.id),
        angles: rows
          .filter(
            (k) =>
              contains(k.id) &&
              (local(k.id) === range.fromPose || local(k.id) === range.toPose || p.angles.some((a) => a.id === k.id))
          )
          .flatMap(at),
      });
    }
    for (const s of piece.source.sizeOverrides)
      if (s.result === 'hit' && contains(s.pose)) sizeOverrides.push({ ...structuredClone(s), pose: local(s.pose) });
  }
  return checkedDraft({ format: '1', status: 'draft', ...structuredClone(identity), results: [result], sizeOverrides });
}

function reaction(man: Man, who: 'attacker' | 'defender', id: DraftOutcome): Man {
  const next = structuredClone(man);
  // Release opponent grips without changing planted space, body or ring foot targets.
  for (const hand of [next.leftHand, next.rightHand]) {
    if (hand.target.kind === 'body' && hand.target.who !== who) {
      hand.target = { kind: 'relaxed' };
      hand.shape = 'open';
    }
  }
  if (who === 'defender') {
    if (id === 'miss') next.chest.side += next.chest.side > 0 ? -18 : 18;
    else
      for (const [name, side] of [
        ['leftHand', -1],
        ['rightHand', 1],
      ] as const) {
        next[name].shape = 'fist';
        next[name].target = {
          kind: 'body',
          who,
          part: 'chest',
          offset: { forward: 0.22, up: 0.13, right: side * 0.16 },
        };
      }
  }
  return next;
}

/** Use only the hit's starting formation. Damage, scored grips, impact audio, post-hit falls and holds are not misses.
 * A three-key editable seed, not an automatic finished performance. */
export function seedOutcome(source: Move, id: DraftOutcome): Move {
  if (source.results.some((r) => r.id === id)) throw new Error(id + ' already exists; no poses were overwritten.');
  const hit = hitOf(source),
    start = hit.poses[0],
    at = hit.poses.find((p) => p.id === hit.impact?.pose);
  const t = Math.max(0.12, Math.min(29, at?.seconds ?? 0.4));
  const key = id === 'miss' ? 'draft_evade' : 'draft_guard';
  const pose = (label: string, seconds: number, active: boolean): Pose => ({
    ...structuredClone(start),
    id: label,
    seconds,
    ease: 'smooth',
    attacker: active ? reaction(start.attacker, 'attacker', id) : structuredClone(start.attacker),
    defender: active ? reaction(start.defender, 'defender', id) : structuredClone(start.defender),
  });
  const result: Result = {
    id,
    impact: null,
    heldPose: null,
    contacts: [],
    props: [],
    poses: [pose('draft_start', 0, false), pose(key, t, true), pose('draft_reset', t + 0.3, false)],
    attackerEnds: source.category === 'diving' ? 'on_top_rope' : 'standing',
    defenderEnds: source.rules.foe[0],
  };
  const extra = source.sizeOverrides
    .filter((s) => s.result === 'hit' && s.pose === start.id)
    .flatMap((s) =>
      result.poses.map((p) => ({
        ...structuredClone(s),
        result: id,
        pose: p.id,
        man: p.id === key ? reaction(s.man, s.who, id) : structuredClone(s.man),
      }))
    );
  return checkedDraft({
    ...structuredClone(source),
    results: [...structuredClone(source.results), result],
    sizeOverrides: [...structuredClone(source.sizeOverrides), ...extra],
  });
}
