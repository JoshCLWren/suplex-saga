import { gameState } from '../../systems/gameState';
import type { BattleScene } from '../BattleScene';
import type { CombatUnit } from './types';
import type { TurnsBout } from './turns';
import { availableStamina, beginStaminaTurn } from './turnStamina';
import { knownMoves } from './unitRules';
import { executeRivalTurn } from './rivalAI';

type TurnRoster = Pick<BattleScene, 'players' | 'rivals' | 'match' | 'outside' | 'hasRopes'>;

/** Practice retains its explicitly deterministic coach exchange cadence;
 * other match formats retain their established legacy turn behavior. */
export function refillDequeuedStamina(bout: TurnRoster, actor: CombatUnit): void {
  for (const u of [...bout.players, ...bout.rivals]) u.turnStamina = undefined;
  if (
    !gameState.data.gym ||
    !bout.match ||
    bout.match.practice ||
    bout.match.format !== '1v1' ||
    bout.match.isGauntlet ||
    bout.match.isSteelCage ||
    !actor.spatialContinuity ||
    bout.outside.size ||
    !bout.hasRopes()
  )
    return;
  const largest = Math.max(0, ...knownMoves(actor).map((m) => m.rules.stamina));
  beginStaminaTurn(actor, largest);
}

/** No turn queue, breather, down-chance, manager action, or exchange counter
 * advances here. Only already-paid ordinary actions may continue. */
export function resumePaidAction(bout: TurnsBout, actor: CombatUnit): void {
  if (bout.phase !== 'animating' || bout.activeUnitUid !== actor.uid) return;
  if (
    !actor.turnStamina ||
    bout.match.practice ||
    actor.ko ||
    actor.down ||
    actor.held ||
    actor.stance !== 'up' ||
    bout.hold ||
    bout.outside.size ||
    availableStamina(actor) <= 0
  )
    return bout.finishTurn(actor);
  if (bout.checkBattleEnd()) return;
  bout.stage.focus(null);
  bout.stage.refereeHome();
  const token = bout.matchToken;
  if (actor.team === 'player') {
    bout.phase = 'player_menu';
    bout.logText += ' Choose another move or end your turn.';
    bout.emitSnapshot();
  } else {
    bout.phase = 'animating';
    bout.emitSnapshot();
    bout.time.delayedCall(360, () => {
      if (bout.matchToken === token && bout.activeUnitUid === actor.uid && !actor.ko && bout.phase === 'animating')
        executeRivalTurn(bout, actor);
    });
  }
}
