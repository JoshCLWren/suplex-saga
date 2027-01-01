import type { PracticeChallenge, PracticeEvent, PracticeProgress } from './challenge';

export function startProgress(challenge: PracticeChallenge): PracticeProgress {
  return {
    challengeId: challenge.id,
    phaseIndex: 0,
    phaseStartedAt: 0,
    exchange: 0,
    distinct: [],
    count: 0,
    outcome: 'active',
  };
}
const ratio = (value: number) => Number.isFinite(value) && value >= 0 && value <= 1;

/** One completed gameplay event may satisfy at most one phase. Misses/invalid moves never count. */
export function advance(
  challenge: PracticeChallenge,
  progress: PracticeProgress,
  event: PracticeEvent
): PracticeProgress {
  if (
    progress.outcome !== 'active' ||
    progress.challengeId !== challenge.id ||
    !ratio(event.heroHpRatio) ||
    !ratio(event.coachHpRatio)
  )
    return progress;
  const phase = challenge.phases[progress.phaseIndex];
  if (!phase) return progress;
  if (event.type !== 'exchangeEnded' && !challenge.allowedMoves.includes(event.move)) return progress;
  if (event.type === 'exchangeEnded' && event.exchange !== progress.exchange + 1) return progress;
  const exchange = event.type === 'exchangeEnded' ? event.exchange : progress.exchange;
  if (event.heroHpRatio === 0) return { ...progress, exchange, outcome: 'defeat' };
  let next = { ...progress, exchange };
  const objective = phase.objective;
  let complete = false;
  if (event.type === 'landed') {
    switch (objective.kind) {
      case 'landDistinct':
        if (objective.moves.includes(event.move) && !next.distinct.includes(event.move))
          next = { ...next, distinct: [...next.distinct, event.move], count: next.count + 1 };
        complete = next.count >= objective.count;
        break;
      case 'land':
        if (event.move === objective.move) next = { ...next, count: next.count + 1 };
        complete = next.count >= objective.count;
        break;
      case 'knockDown':
        if (event.coachDown && objective.by.includes(event.move)) next = { ...next, count: next.count + 1 };
        complete = next.count >= objective.count;
        break;
      case 'dealDamage':
        complete = event.coachHpRatio <= objective.coachHpRatioAtMost;
        break;
    }
  } else if (event.type === 'exchangeEnded' && objective.kind === 'surviveExchanges') {
    next = { ...next, count: exchange - next.phaseStartedAt };
    complete = next.count >= objective.exchanges && event.heroHpRatio >= objective.heroHpRatioAtLeast;
  }
  if (complete) {
    if (next.phaseIndex + 1 === challenge.phases.length) return { ...next, outcome: 'success' };
    next = { ...next, phaseIndex: next.phaseIndex + 1, phaseStartedAt: exchange, count: 0, distinct: [] };
  }
  if (
    exchange >= challenge.exchangeCap ||
    (!complete && phase.phaseExchangeCap !== undefined && exchange - next.phaseStartedAt >= phase.phaseExchangeCap)
  )
    return { ...next, outcome: 'timeout' };
  return next;
}
