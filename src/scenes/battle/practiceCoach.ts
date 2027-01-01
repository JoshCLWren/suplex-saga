import { coachAction } from '../../systems/practice/coachPolicy';
import { practiceDefinition } from '../../systems/practice/booking';
import { knownMoves } from './unitRules';
import { whyNotMove } from './boutRules';
import { rest } from './basicTurns';
import type { RivalAIBout } from './rivalAI';
import type { CombatUnit } from './types';

export function takeCoachTurn(bout: RivalAIBout, rival: CombatUnit): void {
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
  if (move) void bout.takeTurnWith(rival, target, move);
  else rest(bout, rival);
}
