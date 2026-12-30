// Whether somebody runs in now, and on whose side: a rival stable's ambush, or a friend (#173).
import { sound } from '../../systems/audio';
import { friends } from '../../systems/friendlyRunIn';
import { gameState } from '../../systems/gameState';
import { inHospital } from '../../systems/hospital';
import { alliedWith, queuePitch } from '../../systems/stablePitch';
import { pickCompetingAmbushCandidate } from '../../systems/worldSimulation';
import { addCrowdHype } from './falls';
import { canBeHit } from './standing';
import { triggerCompetingStableAmbush, triggerFriendlyRunIn, type RunInBout } from './runIn';
import { AMBUSH_CHANCE, AMBUSH_FROM_EXCHANGE, FRIEND_CHANCE, HYPE } from './tuning';
import type { BattleScene } from '../BattleScene';

/** All this module may touch of the scene. */
export type RunInRollBout = Pick<BattleScene, 'ambushTriggered' | 'exchange' | 'match' | 'outside'> & RunInBout;

/** Rolled once both sides have had a go. True when the next turn now waits on what happens. */
export function runInNow(bout: RunInRollBout): boolean {
  if (
    gameState.data.gym ||
    bout.match.isGauntlet ||
    bout.match.isDoubleCross ||
    bout.ambushTriggered ||
    bout.outside.size > 0 ||
    bout.exchange < AMBUSH_FROM_EXCHANGE
  )
    return false;
  const inMatch = new Set<string>([...bout.players, ...bout.rivals].map((u) => u.templateId));
  const isAway = (id: string) => gameState.isWrestlerJailed(id) || inHospital(gameState.data, id);
  // much higher rate when Champion!
  const ambushChance = gameState.data.champion ? AMBUSH_CHANCE.champion : AMBUSH_CHANCE.other;
  if (Math.random() < ambushChance) return ambush(bout, inMatch, isAway);

  const { data } = gameState;
  const standing = bout.rivals.filter(canBeHit).map((u) => u.templateId);
  const found = friends(data, data.rivalStables, bout.match.rivalStableId, standing, inMatch, isAway);
  if (!found.length || Math.random() >= FRIEND_CHANCE) return false;
  const friend = found[Math.floor(Math.random() * found.length)];
  if (!triggerFriendlyRunIn(bout, friend)) return false;
  queuePitch(data, friend.stableId, friend.wrestlerId);
  // one run-in a match, whichever side it is for
  bout.ambushTriggered = true;
  return true;
}

function ambush(bout: RunInRollBout, inMatch: Set<string>, isAway: (id: string) => boolean): boolean {
  const candidate = pickCompetingAmbushCandidate(
    // a stable you shook hands with leaves your matches alone
    gameState.data.rivalStables.filter((s) => !alliedWith(gameState.data, s.id)),
    bout.match.rivalStableId,
    inMatch,
    isAway
  );
  bout.ambushTriggered = true;
  // Only spend a protection charge or run the ambush if an eligible ambusher actually exists!
  if (!candidate) return false;
  if (gameState.consumeProtectionCharge()) {
    // Hired Security/Bodyguards intercept and block the ambush!
    bout.phase = 'animating';
    sound.playSfx('sfx_crowd_pop', { volume: 0.7 });
    addCrowdHype(bout, HYPE.ambush);
    bout.logText = `SECURITY BLOCKED AMBUSH! Your hired bodyguards tossed ${candidate.stableName} out of the arena! (${gameState.data.protectionMatches} left)`;
    bout.emitSnapshot();
    bout.time.delayedCall(1100, () => bout.startTurns());
    return true;
  }
  triggerCompetingStableAmbush(bout, candidate);
  return true;
}
