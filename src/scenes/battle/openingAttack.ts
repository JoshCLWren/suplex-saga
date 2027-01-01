// One selected ordinary, authored strike before the bell; existing referee policy applies.
import { readyOpeningStrikes } from './openingStrikeOptions';
import { matchFiles } from '../../data/moveFile/catalogue';
import type { MenuEntry } from './types';
import { gameState } from '../../systems/gameState';
import { isNoDqMatch, isBrawl } from '../../systems/matchRules';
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

const rejectedOpeningStrikes = new WeakMap<object, Set<string>>();

function openingAttackOffers(bout: OpeningAttackBout) {
  if (
    !gameState.data.gym ||
    bout.match?.practice ||
    bout.match?.format !== '1v1' ||
    isNoDqMatch(bout.match) ||
    !bout.hasRopes() ||
    bout.players.length !== 1 ||
    bout.rivals.length !== 1
  )
    return [];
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
    return [];
  return readyOpeningStrikes(knownMoves(attacker), matchFiles, (move) => whyNotMove(bout, attacker, target, move))
    .filter((move) => !rejectedOpeningStrikes.get(bout.matchToken)?.has(move.id))
    .map((move) => ({ attacker, target, move }));
}

export function openingAttackOffer(bout: OpeningAttackBout, id = 'quick_jabs') {
  return openingAttackOffers(bout).find((offer) => offer.move.id === id);
}

export function openingAttackChoices(bout: OpeningAttackBout | undefined): MenuEntry[] {
  if (bout?.phase !== 'intro') return [];
  return openingAttackOffers(bout).map(({ move }) => ({
    key: 'attack:' + move.id,
    label: move.name,
    sub: move.rules.stamina + ' stamina · DQ risk',
    tone: 'dirty',
  }));
}

export async function performOpeningAttack(bout: OpeningAttackBout, id = 'quick_jabs'): Promise<boolean> {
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
  const offer = openingAttackOffer(bout, id);
  if (!offer) return refuse();
  const { attacker, target, move } = offer;
  const caught = refCatches(bout);
  const played = await bout.performMove(attacker, target, move);
  if (!current()) return false;
  if (played === 'no-room') {
    const rejected = rejectedOpeningStrikes.get(token) ?? new Set<string>();
    rejected.add(move.id);
    rejectedOpeningStrikes.set(token, rejected);
    return refuse();
  }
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
export type OpeningChoice = OpeningAcknowledgment | 'attack' | `attack:${string}`;
export function startOpeningChoice(bout: BattleScene, choice?: OpeningChoice): void {
  if (bout.phase !== 'intro') return;
  if (bout.match.practice && choice !== undefined) return;
  clearActionNotice(bout);
  if (choice === undefined || choice === 'respect' || choice === 'decline') return startMatch(bout, choice);
  const id = choice === 'attack' ? 'quick_jabs' : choice.slice('attack:'.length);
  if (openingAttackOffer(bout, id)) ringBellWhenReady(bout, () => performOpeningAttack(bout, id));
}
// Gym singles and coach practice have meaningful opening choices. Do not let
// a hidden countdown resolve them while the player is reading or paging.
export function autoBell(bout: BattleScene): void {
  if (
    bout.match.practice ||
    (gameState.data.gym && bout.match.format === '1v1' && !isBrawl(bout.match) && !bout.match.isGauntlet)
  )
    return;
  bout.time.delayedCall(3200, () => bout.ringBell());
}
