// A single ordinary, authored strike before the bell; the existing referee policy applies.
import { gameState } from '../../systems/gameState';
import { isNoDqMatch } from '../../systems/matchRules';
import { knownMoves, bodyX } from './unitRules';
import { whyNotMove } from './boutRules';
import { matchStillCurrent, ringBellWhenReady, type BellBout } from './bell';
import { disqualify, refCatches, type CheatingBout } from './cheating';
import { rememberOpeningCheat } from './openingConduct';
import { showFloatingText } from './effects';
import { clearActionNotice, showActionNotice } from './actionFeedback';
import { startMatch, type OpeningAcknowledgment } from './openingAcknowledgment';
import type { BattleScene } from '../BattleScene';

type OpeningAttackBout = CheatingBout &
  Pick<BattleScene, 'players' | 'rivals' | 'totalOffensiveMoves' | 'matchToken'> &
  Pick<BellBout, 'scene' | 'matchStarting'>;

export function openingAttackOffer(bout: OpeningAttackBout) {
  if (
    !gameState.data.gym ||
    bout.match?.practice ||
    bout.match?.format !== '1v1' ||
    isNoDqMatch(bout.match) ||
    !bout.hasRopes() ||
    bout.players.length !== 1 ||
    bout.rivals.length !== 1
  )
    return;
  const [attacker] = bout.players;
  const [target] = bout.rivals;
  if (
    !attacker.spatialContinuity ||
    !target.spatialContinuity ||
    !attacker.sprite ||
    !target.sprite ||
    attacker.ko ||
    target.ko ||
    attacker.stance !== 'up' ||
    target.stance !== 'up'
  )
    return;
  const move = knownMoves(attacker).find((m) => m.id === 'quick_jabs');
  if (!move || whyNotMove(bout, attacker, target, move)) return;
  return { attacker, target, move };
}

export async function performOpeningAttack(bout: OpeningAttackBout): Promise<boolean> {
  const match = bout.match;
  const token = bout.matchToken;
  const current = () => matchStillCurrent(bout, match, token) && bout.phase === 'animating' && !bout.matchStarting;
  if (!current()) return false;
  const refuse = () => {
    if (current()) {
      bout.phase = 'intro';
      bout.logText = 'Cannot attack from here. Choose another opening action.';
      showActionNotice(bout, bout.logText);
      bout.emitSnapshot();
    }
    return false;
  };
  const offer = openingAttackOffer(bout);
  if (!offer) return refuse();
  const { attacker, target, move } = offer;
  const caught = refCatches(bout);
  const played = await bout.performMove(attacker, target, move);
  if (!current()) return false;
  if (played === 'no-room') return refuse();
  ++bout.totalOffensiveMoves;
  bout.cheatedInMatch = true;
  rememberOpeningCheat(token, caught ? 'caught' : 'escaped');
  if (caught) {
    await disqualify(bout, attacker, true);
    return true;
  }
  bout.logText = 'CHEAP SHOT! The referee missed it.';
  showFloatingText(bout, bodyX(attacker), attacker.homeY - attacker.visibleHeight, 'CHEAP SHOT!', '#ff8a47');
  bout.emitSnapshot();
  return true;
}

// All opening choices share one phase guard, including automatic bell and button dispatch.
export type OpeningChoice = OpeningAcknowledgment | 'attack';
export function startOpeningChoice(bout: BattleScene, choice?: OpeningChoice): void {
  if (bout.phase !== 'intro') return;
  clearActionNotice(bout);
  if (choice !== 'attack') return startMatch(bout, choice);
  if (openingAttackOffer(bout)) ringBellWhenReady(bout, () => performOpeningAttack(bout));
}
export function openingAttackLabel(bout: BattleScene | undefined): string | undefined {
  const offer = bout?.phase === 'intro' && openingAttackOffer(bout);
  return offer ? `${offer.move.name} · ${offer.move.rules.stamina} stamina · DQ risk` : undefined;
}

// Training permits the player to read the objective and explicitly start; ordinary bouts keep their old timer.
export function autoBell(bout: BattleScene): void {
  if (!bout.match.practice)
    bout.time.delayedCall(bout.match.format === '1v1' && gameState.data.gym ? 6500 : 3200, () => bout.ringBell());
}
