import { requireSharedPoseClock } from '../../../src/data/moveFile/headTracks';
import { isDeepStrictEqual as equal } from 'node:util';
import type { NamedPose } from '../treeSpec';
import type { Move, Pose } from '../../../src/data/moveFile/move';

export type PairRole = 'attacker' | 'defender' | 'pair';
type SourcePose = { id: string; p: Pose };
const sameKey = (a: Pose, b: Pose) => a.id === b.id && a.seconds === b.seconds && a.ease === b.ease;
function sameRole(a: Pose, b: Pose, role: PairRole) {
  return (
    (role === 'defender' || equal(a.attacker, b.attacker)) && (role === 'attacker' || equal(a.defender, b.defender))
  );
}
/** A shared authoring trajectory, not a guarantee of world-space equality. Body-relative targets can follow a differing partner. */
export function sharedPrefixes(move: Move) {
  for (const result of move.results) requireSharedPoseClock(result);
  const hit = move.results.find((r) => r.id === 'hit');
  const rest = move.results.filter((r) => r.id !== 'hit');
  function prefix(role: PairRole) {
    const keys: string[] = [];
    if (!hit || !rest.length) return keys;
    for (const [i, p] of hit.poses.entries()) {
      if (!rest.every((r) => r.poses[i] && sameKey(p, r.poses[i]) && sameRole(p, r.poses[i], role))) break;
      keys.push(p.id);
    }
    return keys;
  }
  return { attacker: prefix('attacker'), defender: prefix('defender'), pair: prefix('pair') };
}
/** Bind the matching role only. Fully replace its partner so future edits to the hit reaction cannot leak into miss/block. */
export function inheritOneRole(id: string, p: Pose, source: SourcePose | undefined): NamedPose | undefined {
  if (!source || !sameKey(p, source.p)) return;
  const identicalAttacker = sameRole(p, source.p, 'attacker');
  const identicalDefender = sameRole(p, source.p, 'defender');
  if (identicalAttacker === identicalDefender) return;
  return identicalAttacker
    ? { kind: 'inherit', id, base: source.id, defender: p.defender }
    : { kind: 'inherit', id, base: source.id, attacker: p.attacker };
}
