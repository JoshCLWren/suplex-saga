import { bodySeparation, type Capsule } from '../../src/data/moveFile/clipping';
import type { Move } from '../../src/data/moveFile/move';
import { dragPoint, selectionAt, type Selection } from './editorEdit';

export type CapsulesAt = (candidate: Move) => readonly Capsule[];

/** Nudge one horizontally overlapping pose in the same scope as the hip drag. */
export function separatedPose(
  move: Move,
  selected: Selection,
  heights: readonly [number, number],
  capsulesAt: CapsulesAt
): Move {
  const spread = (heights[0] + heights[1]) / 2;
  if (move.status !== 'draft' || !Number.isFinite(spread) || spread <= 0) return move;
  const selection: Selection = { ...selected, who: 'defender', handle: 'hips' };
  // A pairing override can hide the base hips in the current preview.
  if (
    !selection.pairingOnly &&
    move.sizeOverrides.some(
      (override) =>
        override.result === selection.result &&
        override.pose === selection.pose &&
        override.who === 'defender' &&
        override.attackerSize === selection.sizes[0] &&
        override.defenderSize === selection.sizes[1]
    )
  )
    return move;
  const { man } = selectionAt(move, selection);
  const shapes = capsulesAt(move);
  const attackerHips = shapes.find((shape) => shape.who === 'attacker' && shape.part === 'hips');
  const defenderHips = shapes.find((shape) => shape.who === 'defender' && shape.part === 'hips');
  // A meaningful height difference usually means a carry, lift or grounded opponent.
  if (
    attackerHips &&
    defenderHips &&
    Math.abs(attackerHips.start[1] / heights[0] - defenderHips.start[1] / heights[1]) > 0.2
  )
    return move;
  const separation = bodySeparation(shapes);
  if (!separation) return move;
  return dragPoint(
    move,
    selection,
    [man.hips.forward * spread + separation.delta[0], man.hips.up, man.hips.right * spread + separation.delta[2]],
    { spread, height: 1, corner: 0 },
    false
  );
}
