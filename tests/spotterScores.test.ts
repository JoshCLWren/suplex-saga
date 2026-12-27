import { describe, expect, it } from 'vitest';
import { gameState } from '../src/systems/gameState';
import { computeSpotterBreakdown } from '../src/systems/trainingSystem';
import { renderSpotterSelectorHtml } from '../src/ui/wrestlerInspector';

describe('who spots you', () => {
  it('shows every free stablemate the score they would give on that drill', () => {
    gameState.data.cash = 9999;
    gameState.recruitWrestler('bruno');
    const trainee = gameState.data.rosterIds.find((id) => id !== 'bruno')!;
    for (const station of ['heavy_bag', 'squat_rack'] as const) {
      const { effectiveScore } = computeSpotterBreakdown(gameState.data, trainee, station, 'bruno');
      const button = renderSpotterSelectorHtml(trainee, station).match(/data-select-spotter="bruno"[^>]*>([^<]*)</);
      expect(button?.[1]).toMatch(new RegExp(` \\+${effectiveScore}$`));
    }
  });
});
