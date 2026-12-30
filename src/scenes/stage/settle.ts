// The clips do not always end where the rules leave the men. This says who has to be seen falling or
// getting up before the two go back to their own pictures, so nobody is flat or upright from nowhere.
import type { MoveSpec } from '../../data/moves';
import { POSE } from '../../systems/paperDoll';
import type { Outcome } from './types';

/** Hips lower than this, in metres, and he is on the mat. */
const ON_THE_MAT = 0.45;
export const SETTLE_MS = 420;

export interface Settle {
  attacker?: 'fall' | 'rise';
  target?: 'fall';
}

export function settleFor(
  group: MoveSpec['group'],
  leaves: MoveSpec['rules']['leaves'],
  outcome: Outcome,
  hips: { a: number; b: number }
): Settle {
  const out: Settle = {};
  const crashes = outcome === 'dodge' && (group === 'running' || group === 'diving');
  if (crashes && hips.a >= ON_THE_MAT) out.attacker = 'fall';
  else if (!crashes && hips.a < ON_THE_MAT) out.attacker = 'rise';
  if (outcome === 'land' && leaves === 'down' && hips.b >= ON_THE_MAT) out.target = 'fall';
  return out;
}

/** The rules drop him and the clip already has: he must not be seen on his feet in between. */
export function staysDown(leaves: MoveSpec['rules']['leaves'], outcome: Outcome, hips: { b: number }): boolean {
  return outcome === 'land' && leaves === 'down' && hips.b < ON_THE_MAT;
}

/** His picture part of the way through. A man who crashes goes on his face. */
export function settleFrame(kind: 'fall' | 'rise', share: number, faceDown: boolean): number {
  if (kind === 'rise') return share < 0.7 ? POSE.SIT : POSE.STAND;
  return share < 0.45 ? POSE.HURT : faceDown ? POSE.FACE_DOWN : POSE.FLAT;
}
