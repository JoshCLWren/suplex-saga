/** The match uses the same deterministic sampler and poser as the editor, for the chosen result. */
import type { Move, Result } from '../../../data/moveFile/move';
import { momentAt, lengthOf } from '../../../data/moveFile/sample';
import { isBrawl } from '../../../systems/matchRules';
import { poseSequence, type Men, type PoseContext } from './pose';
import { measuredSize } from './modelFit';
import { turn } from '../../../data/moveFile/vec';
import type { ObservePlant } from './limbs';
import type { Skeleton } from './skeleton';

/** Which supported rest pose best represents the torso actually drawn. Sideways/seated defaults to face up. */
function restingFace(man: Skeleton): 'up' | 'down' {
  return turn(man.turned('spine_03'), [1, 0, 0])[1] < -0.5 ? 'down' : 'up';
}

export interface FileCombatState {
  attackerOutCold?: boolean;
  defenderOutCold?: boolean;
  defenderKnockout?: boolean;
}

/** Ordinary wrestling damage and elimination are not unconsciousness; brawls actually end on a knockdown. */
export function willKnockOutAtImpact(
  match: Parameters<typeof isBrawl>[0],
  hp: number,
  damage: number,
  keepsHold: boolean
) {
  return isBrawl(match) && hp <= damage && !keepsHold;
}

export function fileCombatContext(result: Result, state: FileCombatState = {}): PoseContext {
  const outColdAt: NonNullable<PoseContext['outColdAt']> = {};
  if (state.attackerOutCold) outColdAt.attacker = 0;
  if (state.defenderOutCold) outColdAt.defender = 0;
  else if (state.defenderKnockout && result.id === 'hit')
    outColdAt.defender = result.poses.find((p) => p.id === result.impact?.pose)?.seconds ?? lengthOf(result);
  return { outColdAt };
}

export function filePlayback(
  men: Men,
  file: Move,
  result: Result,
  state?: FileCombatState,
  observePlant?: ObservePlant
) {
  const [a, d] = [measuredSize(men.attacker), measuredSize(men.defender)];
  const time = (id?: string | null) => result.poses.find((p) => p.id === id)?.seconds;
  const impact = time(result.impact?.pose);
  const held = time(result.heldPose);
  const heldLoopFrom = time(result.heldLoopFrom);
  const length = lengthOf(result);
  const sample = (seconds: number) => momentAt(file, result, seconds, a, d);
  const draw = poseSequence(men, sample, file.category, impact, fileCombatContext(result, state), observePlant);
  let last = -1;
  return {
    length: length * 1000,
    impact: impact === undefined ? undefined : impact * 1000,
    held: held === undefined ? undefined : held * 1000,
    heldLoopFrom: heldLoopFrom === undefined ? undefined : heldLoopFrom * 1000,
    sound: result.impact?.sound,
    attackerEnds: result.attackerEnds,
    defenderEnds: result.defenderEnds,
    /** The authored horizontal yaw is independent of pitch/roll (lying poses still have a heading). */
    facings(ms: number) {
      const { from, to, share } = sample(Math.max(0, Math.min(ms / 1000, length)));
      return {
        a: from.attacker.facing + (to.attacker.facing - from.attacker.facing) * share,
        b: from.defender.facing + (to.defender.facing - from.defender.facing) * share,
      };
    },
    /** Read only the last drawn pose, including exact size overrides and unconscious context. */
    lieFaces() {
      return {
        attacker: restingFace(men.attacker),
        defender: restingFace(men.defender),
      };
    },
    draw(ms: number) {
      const seconds = Math.max(0, Math.min(ms / 1000, length));
      if (seconds !== last) {
        draw(seconds);
        last = seconds;
      }
      return { a: men.attacker.at('pelvis'), b: men.defender.at('pelvis') };
    },
  };
}
