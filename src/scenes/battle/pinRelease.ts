import type { CombatUnit } from './types';
import { walk, type TimingBout } from './timing';
import type { PosingBout } from './posing';

interface Root {
  x: number;
  height: number;
}

/** Step off the horizontal extent of a lying body. Prefer the side already occupied
 * by the cover, but turn toward open mat if the ropes leave too little room. */
export function pinReleaseX(a: Root, b: Root, ring: readonly [number, number]): number {
  const margin = a.height * 0.28;
  const left = Math.min((ring[0] + ring[1]) / 2, ring[0] + margin);
  const right = Math.max((ring[0] + ring[1]) / 2, ring[1] - margin);
  const reach = b.height * 0.55 + margin;
  const leftRoom = b.x - left;
  const rightRoom = right - b.x;
  const preferred = a.x < b.x ? -1 : 1;
  const room = preferred < 0 ? leftRoom : rightRoom;
  const side = room >= reach ? preferred : leftRoom > rightRoom ? -1 : 1;
  return Math.max(left, Math.min(right, b.x + side * reach));
}

/** Nonterminal ordinary covers used to separate implicitly when both men went
 * home. Walk only the standing coverer, before changing the receiver's stance. */
export async function stepOffCover(
  bout: TimingBout & PosingBout,
  attacker: CombatUnit,
  target: CombatUnit
): Promise<void> {
  if (!attacker.spatialContinuity || !target.spatialContinuity || !attacker.sprite || !target.sprite) return;
  const a = attacker.sprite;
  const b = target.sprite;
  const span = bout.stage.ring.interiorAt?.(b.y) ?? [bout.ringBox.left, bout.ringBox.right];
  const x = pinReleaseX({ x: a.x, height: attacker.visibleHeight }, { x: b.x, height: target.visibleHeight }, span);
  await walk(bout, attacker, x, b.y, 420);
  a.setFlipX(a.x > b.x);
}

/** After a visible kickout, preserve mat positions but turn the now-free wrestlers toward each other.
 * Called after the coverer has stepped clear so an edge-side reversal is respected. */
export function faceReleasedPair(attacker: CombatUnit, target: CombatUnit): void {
  const a = attacker.sprite;
  const b = target.sprite;
  if (!attacker.spatialContinuity || !target.spatialContinuity || !a || !b || a.x === b.x) return;
  a.setFlipX(a.x > b.x);
  b.setFlipX(b.x > a.x);
}
