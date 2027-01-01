import { practiceDefinition } from '../../systems/practice/booking';
import { practiceDetails } from './practiceBout';
import { knownMoves } from './unitRules';
import { whyNotMove } from './boutRules';
import type { BattleScene } from '../BattleScene';
import type { CombatUnit, MenuEntry } from './types';
type PracticeMenuBout = Pick<BattleScene, 'hasRopes' | 'match' | 'matchToken' | 'players' | 'rivals'>;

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
    const suggested = phase.suggest.includes(id);
    return [
      {
        key: 'move:' + id,
        label: move.name,
        sub:
          stamina +
          ' stamina' +
          (momentum ? ' + ' + momentum + ' momentum' : '') +
          (suggested ? ' · Coach suggests' : ''),
        locked: whyNotMove(bout, u, target, move) ?? undefined,
        tone: suggested ? ('hot' as const) : ('plain' as const),
      },
    ];
  });
  // Rest intentionally stays available even at full stamina: it is the established guard action.
  return [...entries, { key: 'rest', label: 'Cover up & rest', sub: 'Recover stamina · guard', tone: 'plain' }];
}
