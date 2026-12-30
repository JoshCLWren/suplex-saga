import { bodySeparation, type Capsule } from '../../src/data/moveFile/clipping';
import type { Man } from '../../src/data/moveFile/body';
import type { Move } from '../../src/data/moveFile/move';
import type { Size } from '../../src/data/moveFile/sample';

export type CapsulesAt = (candidate: Move) => readonly Capsule[];
export type CommitKind = 'pose' | 'timeline';

/** Only pose edits may nudge bodies; timeline, metadata and history commits keep the exact move. */
export function commitWithSeparation(next: Move, kind: CommitKind, separate: (move: Move) => Move): Move {
  return kind === 'pose' ? separate(next) : next;
}

/**
 * The key a pose commit should separate: the key the edit just inserted or changed (e.g. a quick
 * pose preset at a scrubbed time, rounded to milliseconds), otherwise the key at the playhead.
 */
export function separationTarget(
  move: Move,
  resultId: string,
  editedPoseId: string | undefined,
  playheadSeconds: number
): string | undefined {
  const result = move.results.find((r) => r.id === resultId);
  if (!result) return undefined;
  if (editedPoseId !== undefined) return result.poses.find((p) => p.id === editedPoseId)?.id;
  return result.poses.find((p) => Math.abs(p.seconds - playheadSeconds) < 1e-6)?.id;
}

function defenderMan(move: Move, resultId: string, poseId: string, sizes: readonly [Size, Size]): Man | undefined {
  const result = move.results.find((r) => r.id === resultId);
  const pose = result?.poses.find((p) => p.id === poseId);
  if (!pose) return undefined;
  const override = move.sizeOverrides.find(
    (o) =>
      o.result === resultId &&
      o.pose === poseId &&
      o.who === 'defender' &&
      o.attackerSize === sizes[0] &&
      o.defenderSize === sizes[1]
  );
  return override?.man ?? pose.defender;
}

/**
 * Nudge the defender's hips sideways at one key until the solid parts touch without sinking.
 * Authored hips are in spread units (world metres / spread), so the world delta is divided back.
 * Hands, feet and the attacker's authored pose are never touched: grips keep holding, planted
 * feet stay planted, and only whole-body sinking is undone. Returns the same move when the key
 * already separates cleanly.
 */
export function separatedPose(
  move: Move,
  resultId: string,
  poseId: string,
  sizes: readonly [Size, Size],
  spread: number,
  capsulesAt: CapsulesAt,
  pairingOnly = false
): Move {
  if (!Number.isFinite(spread) || spread <= 0) return move;
  let current = move;
  for (let attempt = 0; attempt < 3; attempt++) {
    const separation = bodySeparation(capsulesAt(current));
    if (!separation) return current;
    const next = structuredClone(current);
    const result = next.results.find((r) => r.id === resultId);
    const pose = result?.poses.find((p) => p.id === poseId);
    if (!result || !pose) return current;
    const forward = separation.delta[0] / spread;
    const right = separation.delta[2] / spread;
    if (pairingOnly) {
      const base = defenderMan(next, result.id, pose.id, sizes);
      if (!base) return current;
      const man = structuredClone(base);
      man.hips.forward += forward;
      man.hips.right += right;
      const [attackerSize, defenderSize] = sizes;
      const entry = {
        result: result.id,
        pose: pose.id,
        who: 'defender' as const,
        attackerSize,
        defenderSize,
        man,
      };
      const index = next.sizeOverrides.findIndex(
        (o) =>
          o.result === result.id &&
          o.pose === pose.id &&
          o.who === 'defender' &&
          o.attackerSize === attackerSize &&
          o.defenderSize === defenderSize
      );
      if (index < 0) next.sizeOverrides.push(entry);
      else next.sizeOverrides[index] = entry;
    } else {
      // An unchecked nudge applies to every pairing: keep the rig-adapted overrides and move
      // them by the same hips delta as the shared base, instead of dropping them.
      pose.defender.hips.forward += forward;
      pose.defender.hips.right += right;
      for (const o of next.sizeOverrides)
        if (o.result === result.id && o.pose === pose.id && o.who === 'defender') {
          o.man.hips.forward += forward;
          o.man.hips.right += right;
        }
    }
    current = next;
  }
  return current;
}
