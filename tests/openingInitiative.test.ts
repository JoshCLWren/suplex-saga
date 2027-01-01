import { describe, expect, test } from 'vitest';
import { openingInitiative } from '../src/ui/screens/openingInitiative';
import { SPEED_JITTER } from '../src/scenes/battle/tuning';

describe('opening initiative explanation', () => {
  test('uses current combat speeds, not generic style or roster labels', () => {
    const result = openingInitiative({ name: 'Kojiro', spd: 19 }, { name: 'Tane', spd: 11 });
    expect(result.speeds).toContain('Kojiro: Speed 19');
    expect(result.speeds).toContain('Tane: Speed 11');
    expect(result.reason).toContain('Kojiro has the opening speed advantage');
    expect(openingInitiative({ name: 'Kojiro', spd: 11 }, { name: 'Tane', spd: 19 }).reason).toContain(
      'Tane has the opening speed advantage'
    );
  });
  test('does not promise faster wrestler first inside the existing random comparator spread', () => {
    const player = { name: 'Kojiro', spd: 15 };
    for (const spd of [15, 15 + SPEED_JITTER / 2, 15 - SPEED_JITTER / 2])
      expect(openingInitiative(player, { name: 'Tane', spd }).reason).toContain('either wrestler may open');
  });
});
