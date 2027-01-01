import { REF, REF_COUNT_ARC, REF_GAIT } from '../../data/refereeAsset';

const cycleMetres = REF_GAIT.advanceMetres.reduce((a, b) => a + b, 0);
export const REF_WALK_METRES_PER_SECOND = cycleMetres / (REF_GAIT.cycleMs / 1000);

/** Select a measured source sample by actual ground travel, not elapsed
 * frames. Each boundary compensates for the designated support ankle shift. */
export function refereeGaitFrame(distanceMetres: number): number {
  let remaining = Math.max(0, distanceMetres) % cycleMetres;
  for (const [i, distance] of REF_GAIT.advanceMetres.entries()) {
    if (remaining < distance) return REF_GAIT.frames[i];
    remaining -= distance;
  }
  return REF_GAIT.frames[0];
}

export type CountKey = { at: number; frame: number };
const arcMs = 240;

/** Reusable count-contact rhythm: open hand rises, winds up, sweeps and makes
 * contact at the caller's existing count cue. The actual pose is retargeted,
 * not the standing Knife-Edge Chop's chest-relative trajectory.
 * That clip's coil → sweep → impact keys (.320/.425/.480) put the last swing
 * acceleration in the final third; use its normalized sweep boundary here. */
const chopSweepShare = (0.425 - 0.32) / (0.48 - 0.32);
function swingKeyShare(index: number): number {
  const intervals = REF_COUNT_ARC.length + 1;
  const share = index / intervals;
  const sweep = 4 / intervals;
  return share <= sweep
    ? (share / sweep) * chopSweepShare
    : chopSweepShare + ((share - sweep) / (1 - sweep)) * (1 - chopSweepShare);
}
export function refereeCountKeys(windupMs: number, first: boolean): CountKey[] {
  const arc = Math.min(arcMs, windupMs / 2);
  // First pin approach ends grounded in CROUCH; later counts start at the
  // preceding mat-contact SLAP. The same reversible articulated arm arc
  // raises and lowers without consuming any extra count time.
  const result: CountKey[] = [{ at: 0, frame: first ? REF.CROUCH : REF.SLAP }];
  for (const [i, frame] of [...REF_COUNT_ARC].reverse().entries())
    result.push({ at: ((i + 1) * arc) / (REF_COUNT_ARC.length + 1), frame });
  result.push({ at: arc, frame: REF.HAND_UP });
  for (const [i, frame] of REF_COUNT_ARC.entries())
    result.push({ at: windupMs - arc + swingKeyShare(i + 1) * arc, frame });
  return result;
}
