/** Pose corrections in authored units. Each preview is derived from the gesture's original Move. */
import { locked } from './editorEdit';
import type { Man } from '../../src/data/moveFile/body';
import type { Move, Pose, Result } from '../../src/data/moveFile/move';
import { manFor } from '../../src/data/moveFile/plants';
import type { Role, Size } from '../../src/data/moveFile/sample';
import type { Vec } from '../../src/data/moveFile/vec';

export type PointHandle = 'hips' | 'leftHand' | 'rightHand' | 'leftFoot' | 'rightFoot';
export type EditScope = {
  result: Result['id'];
  pose: string;
  who: Role;
  sizes: [Size, Size];
  pairingOnly: boolean;
};
export type PointSelection = EditScope & { handle: PointHandle };
export type BlendRange = { before: number; after: number };
export type TurnChannel =
  'facing' | 'pitch' | 'roll' | 'chest.bend' | 'chest.side' | 'chest.twist' | 'head.nod' | 'head.turn';

const ROLES: Role[] = ['attacker', 'defender'];
const LIMBS = ['leftHand', 'rightHand', 'leftFoot', 'rightFoot'] as const;

function resultOf(move: Move, s: EditScope): Result {
  const result = move.results.find((r) => r.id === s.result);
  if (!result || !result.poses.some((p) => p.id === s.pose)) throw new Error('Select a key pose first.');
  return result;
}

function manAt(move: Move, result: Result, pose: Pose, s: EditScope, who = s.who): Man {
  return s.pairingOnly ? manFor(move, result, pose, who, ...s.sizes) : pose[who];
}

function putMan(move: Move, result: Result, pose: Pose, s: EditScope, man: Man): void {
  if (!s.pairingOnly) {
    pose[s.who] = man;
    return;
  }
  const [attackerSize, defenderSize] = s.sizes;
  const i = move.sizeOverrides.findIndex(
    (o) =>
      o.result === result.id &&
      o.pose === pose.id &&
      o.who === s.who &&
      o.attackerSize === attackerSize &&
      o.defenderSize === defenderSize
  );
  const entry = { result: result.id, pose: pose.id, who: s.who, attackerSize, defenderSize, man };
  if (i < 0) move.sizeOverrides.push(entry);
  else move.sizeOverrides[i] = entry;
}

function anchorSignature(man: Man): string {
  return JSON.stringify([
    man.hips.from,
    ...LIMBS.map((name) => {
      const limb = man[name];
      const t = limb.target;
      if (locked(man, name)) return ['locked', name, t];
      return ['free', name, t.kind, t.kind === 'space' ? t.from : null, 'slides' in limb ? limb.slides : limb.shape];
    }),
  ]);
}

function contactsAt(result: Result, i: number): string {
  const order = (id: string) => result.poses.findIndex((p) => p.id === id);
  return JSON.stringify(
    [...result.contacts, ...result.props]
      .filter((span) => order(span.fromPose) <= i && order(span.toPose) >= i)
      .map((span) => span.id)
  );
}

function masked(move: Move, pose: Pose, s: EditScope): boolean {
  return (
    !s.pairingOnly &&
    move.sizeOverrides.some(
      (o) =>
        o.result === s.result &&
        o.pose === pose.id &&
        o.who === s.who &&
        o.attackerSize === s.sizes[0] &&
        o.defenderSize === s.sizes[1]
    )
  );
}

/** A whole gesture's snapshot. Boundary key is unchanged; time falloff is linear on each side. */
export function blendWeights(original: Move, s: EditScope, range: BlendRange): Map<string, number> {
  if (![range.before, range.after].every((r) => Number.isFinite(r) && r >= 0)) throw new Error('Invalid blend range.');
  const result = resultOf(original, s);
  const poses = result.poses;
  const i = poses.findIndex((p) => p.id === s.pose);
  const centre = poses[i];
  const weights = new Map([[centre.id, 1]]);
  if (masked(original, centre, s)) return weights;
  const signature = (p: Pose, index: number) =>
    JSON.stringify([
      ...ROLES.map((who) => anchorSignature(manAt(original, result, p, s, who))),
      contactsAt(result, index),
    ]);
  const sig = signature(centre, i);
  const barrier = (p: Pose, index: number) =>
    p.id === result.heldPose ||
    p.id === result.heldLoopFrom ||
    p.id === result.impact?.pose ||
    masked(original, p, s) ||
    signature(p, index) !== sig;
  // An edit at a named boundary belongs to that key, not both sides of it.
  if (centre.id === result.heldPose || centre.id === result.heldLoopFrom || centre.id === result.impact?.pose)
    return weights;
  for (const dir of [-1, 1]) {
    const span = dir < 0 ? range.before : range.after;
    if (span <= 0) continue;
    let limit = span;
    const candidates: Pose[] = [];
    for (let j = i + dir; j >= 0 && j < poses.length; j += dir) {
      const p = poses[j];
      const distance = Math.abs(p.seconds - centre.seconds);
      if (distance >= span - 1e-9) break;
      if (barrier(p, j)) {
        limit = distance;
        break;
      }
      candidates.push(p);
    }
    for (const p of candidates) {
      const w = 1 - Math.abs(p.seconds - centre.seconds) / limit;
      if (w > 1e-9) weights.set(p.id, w);
    }
  }
  return weights;
}

function pointOf(man: Man, h: PointHandle): Man['hips'] | undefined {
  if (h === 'hips') return man.hips;
  const t = man[h].target;
  return t.kind === 'space' ? t : undefined;
}

function offsetPoint(point: Man['hips'], delta: Vec, w: number): Man['hips'] {
  return {
    from: point.from,
    forward: point.forward + delta[0] * w,
    up: Math.max(0, point.up + delta[1] * w),
    right: point.right + delta[2] * w,
  };
}

/** Apply only the displacement of a real single-key drag to neighbouring compatible free targets. */
export function blendPointEdit(original: Move, selectedEdit: Move, s: PointSelection, range: BlendRange): Move {
  if (original === selectedEdit) return original;
  const source = resultOf(original, s);
  const changed = resultOf(selectedEdit, s);
  const centre = source.poses.find((p) => p.id === s.pose);
  const edited = changed.poses.find((p) => p.id === s.pose);
  if (!centre || !edited) throw new Error('Select a key pose first.');
  const from = manAt(original, source, centre, s);
  const to = manAt(selectedEdit, changed, edited, s);
  const a = pointOf(from, s.handle);
  const b = pointOf(to, s.handle);
  // A release, grip, or plant operation is an explicit single-key operation, not a softened slide.
  if (locked(from, s.handle) || locked(to, s.handle) || !a || !b || a.from !== b.from) return selectedEdit;
  const delta: Vec = [b.forward - a.forward, b.up - a.up, b.right - a.right];
  const weights = blendWeights(original, s, range);
  if (weights.size === 1) return selectedEdit;
  const out = structuredClone(selectedEdit);
  const result = resultOf(out, s);
  for (const p of result.poses) {
    const w = weights.get(p.id);
    if (p.id === s.pose || !w) continue;
    const before = source.poses.find((old) => old.id === p.id);
    if (!before) continue;
    const man = structuredClone(manAt(original, source, before, s));
    const spot = pointOf(man, s.handle);
    if (!spot || locked(man, s.handle) || spot.from !== a.from) continue;
    const point = offsetPoint(spot, delta, w);
    // A free foot must not become an accidental plant while blending.
    if (s.handle.endsWith('Foot') && point.up <= 0) continue;
    if (s.handle === 'hips') man.hips = point;
    else man[s.handle].target = { kind: 'space', ...point };
    putMan(out, result, p, s, man);
  }
  out.status = 'draft';
  return out;
}

export function turnValue(man: Man, channel: TurnChannel): number {
  switch (channel) {
    case 'chest.bend':
      return man.chest.bend;
    case 'chest.side':
      return man.chest.side;
    case 'chest.twist':
      return man.chest.twist;
    case 'head.nod':
      return man.head.nod;
    case 'head.turn':
      return man.head.turn;
    default:
      return man[channel];
  }
}

function setTurn(man: Man, channel: TurnChannel, value: number): void {
  if (!Number.isFinite(value) || value < -1080 || value > 1080)
    throw new Error('Turn must stay between -1080° and 1080°.');
  switch (channel) {
    case 'chest.bend':
      man.chest.bend = value;
      break;
    case 'chest.side':
      man.chest.side = value;
      break;
    case 'chest.twist':
      man.chest.twist = value;
      break;
    case 'head.nod':
      man.head.nod = value;
      break;
    case 'head.turn':
      man.head.turn = value;
      break;
    default:
      man[channel] = value;
  }
}

/** Signed degree delta, not a quaternion shortest-path turn: 360 degrees is still a full turn. */
export function turnEdit(original: Move, s: EditScope, channel: TurnChannel, degrees: number, range: BlendRange): Move {
  if (!Number.isFinite(degrees)) throw new Error('Invalid turn.');
  if (degrees === 0) return original;
  const weights = blendWeights(original, s, range);
  const out = structuredClone(original);
  const source = resultOf(original, s);
  const result = resultOf(out, s);
  for (const p of result.poses) {
    const w = weights.get(p.id);
    if (!w) continue;
    const before = source.poses.find((old) => old.id === p.id);
    if (!before) continue;
    const man = structuredClone(manAt(original, source, before, s));
    setTurn(man, channel, turnValue(man, channel) + degrees * w);
    putMan(out, result, p, s, man);
  }
  out.status = 'draft';
  return out;
}

/** Edit a local direction or another pose channel while preserving the original contact barriers. */
export function editMan(
  original: Move,
  s: EditScope,
  range: BlendRange,
  apply: (man: Man, weight: number) => void
): Move {
  const weights = blendWeights(original, s, range);
  const out = structuredClone(original),
    source = resultOf(original, s),
    result = resultOf(out, s);
  for (const pose of result.poses) {
    const w = weights.get(pose.id),
      before = source.poses.find((p) => p.id === pose.id);
    if (!w || !before) continue;
    const man = structuredClone(manAt(original, source, before, s));
    apply(man, w);
    putMan(out, result, pose, s, man);
  }
  out.status = 'draft';
  return out;
}
