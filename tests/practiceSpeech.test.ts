import { expect, test } from 'vitest';
import { practiceCoachLine, practiceMenuDialogue } from '../src/ui/screens/practiceHud';
import type { BattleUISnapshot } from '../src/scenes/battle/types';

const practice = {
  challengeId: 'strikes',
  title: 'Practice',
  phase: 0,
  totalPhases: 3,
  coachName: 'Esteban Cienfuegos',
  coachSays: 'Show me three different strikes.',
  suggestions: ['quick_jabs'],
  count: 0,
  exchange: 0,
  exchangeCap: 10,
  outcome: 'active',
  objective: { kind: 'land', moveIds: ['quick_jabs'], count: 1 },
} as unknown as NonNullable<BattleUISnapshot['practice']>;

test('actual booked coach portrait attributes speech without changing instruction and recommendation', () => {
  const html = practiceMenuDialogue(
    practice,
    [{ key: 'move:quick_jabs', label: 'Quick Jab', sub: '4 stamina', tone: 'hot' }],
    'esteban-cienfuegos'
  );
  expect(html).toContain('class="practice-coach-words"><strong>Coach Esteban:</strong>');
  expect(html).toContain('Show me three different strikes. Try Quick Jab next.');
  expect(html).toContain('esteban-cienfuegos.3a55ed84.webp');
  expect(html).toContain('alt=""');
});
test('missing portrait safely retains attributed text; escaped feedback and legal fallback remain intact', () => {
  const html = practiceMenuDialogue(
    { ...practice, feedback: 'Blocked <try again>' },
    [{ key: 'circle:left', label: 'Circle behind', sub: '8 stamina' }],
    'not-a-source-model'
  );
  expect(html).toContain('Blocked &lt;try again&gt; Try Circle behind to set up the next technique.');
  expect(html).not.toContain('<img');
  expect(practiceCoachLine({ ...practice, coachName: 'A & B' }, undefined, 'tane-whakatau')).toContain('tane-whakatau');
});
