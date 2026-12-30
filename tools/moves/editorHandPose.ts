import type { Man } from '../../src/data/moveFile/body';
import type { Move } from '../../src/data/moveFile/move';
import { readEditableMove } from './editorDraftRead';
import { clearActorOverrides, selectionAt, type Selection } from './editorEdit';
export type PoseDetail =
  | { kind: 'head'; nod: number; turn: number }
  | { kind: 'hand'; hand: 'leftHand' | 'rightHand'; shape: Man['leftHand']['shape'] };
export function applyDetail(move: Move, s: Selection, edit: PoseDetail): Move {
  const next = structuredClone(move);
  const { result, pose, man } = selectionAt(next, s);
  const updated = structuredClone(man);
  if (edit.kind === 'head') updated.head = { nod: edit.nod, turn: edit.turn };
  else updated[edit.hand].shape = edit.shape;
  if (!s.pairingOnly) {
    pose[s.who] = updated;
    clearActorOverrides(next, result.id, pose.id, s.who);
  } else {
    const [attackerSize, defenderSize] = s.sizes;
    const i = next.sizeOverrides.findIndex(
      (o) =>
        o.result === result.id &&
        o.pose === pose.id &&
        o.who === s.who &&
        o.attackerSize === attackerSize &&
        o.defenderSize === defenderSize
    );
    const override = { result: result.id, pose: pose.id, who: s.who, attackerSize, defenderSize, man: updated };
    if (i < 0) next.sizeOverrides.push(override);
    else next.sizeOverrides[i] = override;
  }
  next.status = 'draft';
  const checked = readEditableMove(next);
  if (!checked.ok) throw new Error(checked.problems.join('\n'));
  return checked.move;
}
