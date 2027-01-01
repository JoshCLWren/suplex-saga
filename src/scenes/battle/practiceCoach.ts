import { coachAction } from '../../systems/practice/coachPolicy';
import { practiceDefinition } from '../../systems/practice/booking';
import { knownMoves } from './unitRules';
import { whyNotMove } from './boutRules';
import { circleOpponent, circlePlan } from './circleOpponent';
import { circleFollowUps } from './circleOptions';
import { rest } from './basicTurns';
import type { RivalAIBout } from './rivalAI';
import type { CombatUnit } from './types';

export function takeCoachTurn(bout: RivalAIBout, rival: CombatUnit, mayCircle = true): void {
  const challenge = practiceDefinition(bout.match.practice?.challengeId ?? '');
  const target = bout.players[0];
  if (!challenge || !target) return rest(bout, rival);
  const legal = knownMoves(rival).filter(
    (m) => challenge.allowedMoves.includes(m.id) && !whyNotMove(bout, rival, target, m)
  );
  const action = coachAction(challenge.coach, {
    down: rival.stance === 'down',
    legal: (id) => legal.some((m) => m.id === id),
    recent: bout.recentMoves.get(rival.uid) ?? [],
  });
  // A normal turn's recovery is already processed by advanceTurn, including its real stamina cost.
  const move = legal.find((m) => m.id === action);
  if (move) return void bout.takeTurnWith(rival, target, move);
  if (mayCircle && target.stance === 'back' && bout.hasRopes() && bout.stage?.ring) {
    const route = circlePlan(rival, target, 'front', bout.stage.ring);
    const scripted = knownMoves(rival).filter((m) => challenge.coach.moves.includes(m.id));
    if (route && circleFollowUps(rival, target, route, scripted).length) {
      const token = bout.matchToken;
      return void circleOpponent(bout, rival, target, 'front').then((outcome) => {
        if (bout.matchToken !== token || !bout.scene.isActive()) return;
        if (outcome === 'done') takeCoachTurn(bout, rival, false);
        else rest(bout, rival);
      });
    }
  }
  rest(bout, rival);
}
