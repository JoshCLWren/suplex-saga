import type { Man } from '../../src/data/moveFile/body';
import { readMove } from '../../src/data/moveFile/check';
import type { Move, Pose, Result } from '../../src/data/moveFile/move';
import { manFor } from '../../src/data/moveFile/plants';
import type { Role, Size } from '../../src/data/moveFile/sample';
import type { Vec } from '../../src/data/moveFile/vec';

export const HANDLES = ['hips', 'leftHand', 'rightHand', 'leftFoot', 'rightFoot'] as const;
export type Handle = (typeof HANDLES)[number];
export interface Selection {
  result: Result['id'];
  pose: string;
  who: Role;
  handle: Handle;
  sizes: [Size, Size];
  pairingOnly: boolean;
}
export type Scale = { spread: number; height: number; corner: number };

export function locked(man: Man, handle: Handle): boolean {
  if (handle === 'hips') return false;
  const limb = man[handle];
  const target = limb.target;
  return (
    ('shape' in limb && limb.shape === 'grip') ||
    target.kind === 'ring' ||
    target.kind === 'body' ||
    ('slides' in limb && target.kind === 'space' && target.up === 0 && limb.slides === 'no')
  );
}

export function selectionAt(move: Move, selected: Selection): { result: Result; pose: Pose; man: Man } {
  const result = move.results.find((r) => r.id === selected.result);
  const pose = result?.poses.find((p) => p.id === selected.pose);
  if (!result || !pose) throw new Error('Select a key pose first');
  const man = selected.pairingOnly ? manFor(move, result, pose, selected.who, ...selected.sizes) : pose[selected.who];
  return { result, pose, man };
}

/** A common edit applies to every pairing, so the actor's overrides at that key must not shadow it. */
export function clearActorOverrides(move: Move, resultId: string, poseId: string, who: Role): void {
  move.sizeOverrides = move.sizeOverrides.filter((o) => !(o.result === resultId && o.pose === poseId && o.who === who));
}

export function authoredPoint(world: Vec, from: Man['hips']['from'], scale: Scale): Man['hips'] {
  return {
    from,
    forward: (world[0] - (from === 'corner' ? scale.corner : 0)) / scale.spread,
    up: Math.max(0, world[1] / (from === 'corner' ? 1 : scale.height)),
    right: world[2] / scale.spread,
  };
}

/** Every drag starts from its original document. Never move another limb's anchor. */
export function dragPoint(original: Move, selected: Selection, world: Vec, scale: Scale, release: boolean): Move {
  const moved = structuredClone(original);
  const { result, pose, man } = selectionAt(moved, selected);
  if (locked(man, selected.handle) && !release) return original;
  const next = structuredClone(man);
  const name = selected.handle;
  if (name === 'hips') {
    next.hips = authoredPoint(world, next.hips.from, scale);
  } else {
    const limb = next[name];
    const from = limb.target.kind === 'space' ? limb.target.from : 'start';
    const point = authoredPoint(world, from, scale);
    if (release && 'slides' in limb) point.up = Math.max(0.06, point.up);
    limb.target = { kind: 'space', ...point };
    if ('shape' in limb && release) limb.shape = 'open';
  }
  if (!selected.pairingOnly) {
    pose[selected.who] = next;
    clearActorOverrides(moved, result.id, pose.id, selected.who);
  } else {
    const [attackerSize, defenderSize] = selected.sizes;
    const index = moved.sizeOverrides.findIndex(
      (o) =>
        o.result === result.id &&
        o.pose === pose.id &&
        o.who === selected.who &&
        o.attackerSize === attackerSize &&
        o.defenderSize === defenderSize
    );
    const entry = {
      result: result.id,
      pose: pose.id,
      who: selected.who,
      attackerSize,
      defenderSize,
      man: next,
    };
    if (index < 0) moved.sizeOverrides.push(entry);
    else moved.sizeOverrides[index] = entry;
  }
  moved.status = 'draft';
  return moved;
}

export function exportMove(move: Move): string {
  const read = readMove(move);
  if (!read.ok) throw new Error(read.problems.join('\n'));
  return JSON.stringify(read.move, null, 2) + '\n';
}
