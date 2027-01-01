import { movementFeedback } from '../../systems/practice/feedback';
import { gameState } from '../../systems/gameState';
import { practiceDefinition } from '../../systems/practice/booking';
import { startProgress, advance } from '../../systems/practice/progress';
import { awardPractice, practiceTicket, type PracticeTicket } from '../../systems/practice/reward';
import type { PracticeChallenge, PracticeEvent, PracticeProgress } from '../../systems/practice/challenge';
import type { CombatUnit, BattleUISnapshot } from './types';
import type { BattleScene } from '../BattleScene';

type PracticeState = {
  challenge: PracticeChallenge;
  progress: PracticeProgress;
  ticket?: PracticeTicket;
  settled: boolean;
  feedback?: string;
};
type PracticeBout = Pick<
  BattleScene,
  'match' | 'matchToken' | 'players' | 'rivals' | 'phase' | 'logText' | 'emitSnapshot' | 'activeUnitUid' | 'stage'
>;
type PracticeRead = Pick<PracticeBout, 'match' | 'matchToken' | 'players' | 'rivals'>;
const states = new WeakMap<object, PracticeState>();

function state(bout: PracticeRead): PracticeState | undefined {
  const marker = bout.match.practice;
  if (!marker) return;
  const previous = states.get(bout.matchToken);
  if (previous) return previous;
  const challenge = practiceDefinition(marker.challengeId);
  if (!challenge || !bout.players[0]) return;
  const ticket = practiceTicket(gameState, bout.players[0].templateId, challenge);
  const current = {
    challenge,
    progress: startProgress(challenge),
    ticket: ticket?.interval === marker.interval ? ticket : undefined,
    settled: false,
  };
  states.set(bout.matchToken, current);
  return current;
}

function health(bout: PracticeRead) {
  const [hero] = bout.players,
    [coach] = bout.rivals;
  return {
    heroHpRatio: Math.max(0, hero.hp / Math.max(1, hero.maxHp)),
    coachHpRatio: Math.max(0, coach.hp / Math.max(1, coach.maxHp)),
  };
}
function record(bout: PracticeRead, event: PracticeEvent): void {
  const current = state(bout);
  if (current && !current.settled) current.progress = advance(current.challenge, current.progress, event);
}

export function practiceMove(
  bout: PracticeRead,
  attacker: CombatUnit,
  target: CombatUnit,
  id: string,
  landed: boolean,
  beforeHp?: number
): void {
  if (!bout.match.practice || attacker.team !== 'player') return;
  const current = state(bout);
  if (!current || current.settled) return;
  const phaseBefore = current.progress.phaseIndex;
  record(
    bout,
    landed
      ? { type: 'landed', move: id, coachDown: target.stance === 'down', ...health(bout) }
      : { type: 'missed', move: id, ...health(bout) }
  );
  const damage = beforeHp === undefined ? undefined : Math.max(0, beforeHp - target.hp);
  current.feedback = movementFeedback(id, landed, damage, !current.feedback);
  if (current.progress.phaseIndex !== phaseBefore)
    current.feedback += ' ' + current.challenge.phases[current.progress.phaseIndex].coachSays;
}
export function practiceExchangeEnded(bout: PracticeRead, exchange: number): void {
  if (bout.match.practice) record(bout, { type: 'exchangeEnded', exchange, ...health(bout) });
}
export function practiceDetails(bout: PracticeRead): BattleUISnapshot['practice'] {
  const current = state(bout);
  if (!current) return;
  const phase = current.challenge.phases[current.progress.phaseIndex];
  return {
    challengeId: current.challenge.id,
    title: current.challenge.title,
    phase: current.progress.phaseIndex + 1,
    totalPhases: current.challenge.phases.length,
    coachSays: phase.coachSays,
    coachName: bout.rivals[0]?.name ?? 'Coach',
    feedback: current.feedback,
    suggestions: phase.suggest.filter(
      (id) => phase.objective.kind !== 'landDistinct' || !current.progress.distinct.includes(id)
    ),
    objective: phase.objective,
    count: current.progress.count,
    exchange: current.progress.exchange,
    exchangeCap: current.challenge.exchangeCap,
    outcome: current.progress.outcome,
  };
}

/** Practice does not enter the ordinary match winner, finish cinematic or career settlement at all. */
export function resolvePractice(bout: PracticeBout): boolean {
  const current = state(bout);
  if (current?.settled || bout.phase === 'victory' || bout.phase === 'defeat') return true;
  const hp = bout.players[0]?.hp ?? 0;
  const outcome =
    !current || !current.ticket
      ? 'timeout'
      : hp <= 0
        ? 'defeat'
        : current.progress.outcome === 'active' && (bout.rivals[0]?.hp ?? 1) <= 0
          ? 'timeout'
          : current.progress.outcome;
  if (outcome === 'active') return false;
  if (current) {
    current.settled = true;
    current.progress = { ...current.progress, outcome };
  }
  const reward =
    outcome === 'success' && current?.ticket ? awardPractice(gameState, current.ticket, current.progress) : undefined;
  bout.phase = outcome === 'success' ? 'victory' : 'defeat';
  bout.activeUnitUid = null;
  bout.stage.focus(null);
  bout.logText =
    outcome === 'success'
      ? 'Good work. That completes your drill!'
      : outcome === 'defeat'
        ? 'Take a breath. Try the drill again when you are ready.'
        : 'That is enough for now. We did not finish the technique; try this drill again.';
  bout.emitSnapshot({
    victory: outcome === 'success',
    cashEarned: 0,
    xpEarned: reward?.xp ?? 0,
    levelUps: [],
    isChampionship: false,
    isGauntlet: false,
    finishText: bout.logText,
    practiceReward: reward ? { xp: reward.xp, stamina: reward.stamina } : undefined,
  });
  return true;
}
