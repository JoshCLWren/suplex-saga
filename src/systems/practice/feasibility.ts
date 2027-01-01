import type { Move } from '../../data/moveFile/move';
import { resultOf } from '../../data/moveFile/catalogue';
import type { PracticeChallenge } from './challenge';

type ReadCatalogue = { get(id: string): Move | undefined };
const positiveInteger = (n: number) => Number.isInteger(n) && n > 0;
const fraction = (n: number) => Number.isFinite(n) && n > 0 && n < 1;
const unique = (ids: readonly string[]) => new Set(ids).size === ids.length;

/** Verify authored catalogue, objective references and actual move endpoints before offering a challenge. */
export function practiceProblems(challenge: PracticeChallenge, catalogue: ReadCatalogue): string[] {
  const problems: string[] = [];
  const issue = (s: string) => problems.push(s);
  if (!challenge.id || !challenge.title || !positiveInteger(challenge.exchangeCap) || !challenge.phases.length)
    issue('Challenge identity, phases and positive exchange cap required');
  if (!challenge.allowedMoves.length || !unique(challenge.allowedMoves))
    issue('Allowed moves must be unique and nonempty');
  if (!challenge.coach.moves.length || !unique(challenge.coach.moves)) issue('Coach moves must be unique and nonempty');
  if (!unique(challenge.phases.map((p) => p.id))) issue('Phase IDs must be unique');
  const allowed = new Set(challenge.allowedMoves);
  const checkRefs = (ids: readonly string[], label: string) => {
    for (const id of ids) if (!allowed.has(id)) issue(label + ': ' + id + ' not in allowed moves');
  };
  checkRefs(challenge.coach.moves, 'coach');
  for (const id of allowed) {
    const file = catalogue.get(id);
    const hit = file && resultOf(file, 'land');
    if (!file || file.status !== 'ready' || !hit || !hit.poses.length) {
      issue(id + ': not a completed Ready move');
      continue;
    }
    if (
      !['strike', 'grapple'].includes(file.category) ||
      !file.rules.foe.includes('standing') ||
      hit.attackerEnds !== 'standing'
    )
      issue(id + ': unsupported in introductory practice');
  }
  for (const phase of challenge.phases) {
    if (!phase.id || !phase.coachSays) issue('Phase identity and coach instruction required');
    if (
      phase.phaseExchangeCap !== undefined &&
      (!positiveInteger(phase.phaseExchangeCap) || phase.phaseExchangeCap > challenge.exchangeCap)
    )
      issue(phase.id + ': invalid exchange cap');
    checkRefs(phase.suggest, phase.id + ' suggestions');
    const o = phase.objective;
    switch (o.kind) {
      case 'landDistinct':
        checkRefs(o.moves, phase.id);
        if (!unique(o.moves) || !positiveInteger(o.count) || o.count > o.moves.length)
          issue(phase.id + ': impossible distinct count');
        break;
      case 'land':
        checkRefs([o.move], phase.id);
        if (!positiveInteger(o.count)) issue(phase.id + ': invalid land count');
        break;
      case 'knockDown':
        checkRefs(o.by, phase.id);
        if (!positiveInteger(o.count) || !o.by.length) issue(phase.id + ': invalid knockdown count');
        for (const id of o.by) {
          const file = catalogue.get(id);
          if (!file || resultOf(file, 'land')?.defenderEnds !== 'down')
            issue(phase.id + ': ' + id + ' does not end with the receiver down');
        }
        break;
      case 'dealDamage':
        if (!fraction(o.coachHpRatioAtMost)) issue(phase.id + ': invalid health goal');
        break;
      case 'surviveExchanges':
        if (
          !positiveInteger(o.exchanges) ||
          o.exchanges > (phase.phaseExchangeCap ?? challenge.exchangeCap) ||
          !fraction(o.heroHpRatioAtLeast)
        )
          issue(phase.id + ': invalid survival goal');
        break;
    }
  }
  return problems;
}
