import { practiceDefinition } from '../../systems/practice/booking';
import { practiceDetails } from './practiceBout';
import { knownMoves } from './unitRules';
import { circleMenuOption } from './circleOptions';
import { whyNotMove } from './boutRules';
import type { BattleScene } from '../BattleScene';
import type { CombatUnit, MenuEntry } from './types';
type PracticeMenuBout = Pick<
  BattleScene,
  'hasRopes' | 'match' | 'matchToken' | 'players' | 'rivals' | 'stage' | 'hold'
>;

/** The coach sets a narrow drill; normal legal rules still gate every actual action and cost. */
export function practiceMenu(bout: PracticeMenuBout, u: CombatUnit, target: CombatUnit): MenuEntry[] {
  const challenge = practiceDefinition(bout.match.practice?.challengeId ?? '');
  if (!challenge) return [];
  const progress = practiceDetails(bout);
  const phase = challenge.phases[(progress?.phase ?? 1) - 1];
  const moves = knownMoves(u);
  const entries = challenge.allowedMoves.flatMap((id) => {
    const move = moves.find((m) => m.id === id);
    if (!move) return [];
    const { stamina, momentum } = move.rules;
    const suggested = (progress?.suggestions ?? phase.suggest).includes(id);
    return [
      {
        key: 'move:' + id,
        label: move.name,
        sub: stamina + ' stamina' + (momentum ? ' + ' + momentum + ' mom' : ''),
        locked: whyNotMove(bout, u, target, move) ?? undefined,
        tone: suggested ? ('hot' as const) : ('plain' as const),
      },
    ];
  });
  const circle = circleMenuOption(
    bout,
    u,
    target,
    'front',
    moves.filter((m) => challenge.allowedMoves.includes(m.id))
  );
  // The student can recover stamina; the coach never attacks during guided practice.
  return [
    ...entries.filter((e) => !e.locked && e.tone === 'hot'),
    ...(circle ? [circle] : []),
    ...entries.filter((e) => e.locked || e.tone !== 'hot'),
    { key: 'rest', label: 'Catch your breath', sub: 'Recover stamina', tone: 'plain' },
  ];
}
