import { describe, expect, it } from 'vitest';
import { gameState } from '../src/systems/gameState';
import { computeSpotterBreakdown } from '../src/systems/trainingSystem';
import { getPairKey } from '../src/systems/relationships';
import { renderSpotterSelectorHtml } from '../src/ui/wrestlerInspector';

describe('who spots you', () => {
  it('shows every free stablemate the score they would give on that drill', () => {
    gameState.data.cash = 9999;
    gameState.recruitWrestler('bruno');
    // The new game is random: make Bruno a willing, healthy spotter at home so the test always checks a score.
    const bruno = gameState.data.wrestlers.bruno;
    bruno.loyalty = 80;
    bruno.injuries = [];
    bruno.neckInjury = false;
    bruno.currentLocation = 'dojo';
    if (bruno.criminalRecord) bruno.criminalRecord.inJail = false;
    gameState.data.jailedRosterIds = (gameState.data.jailedRosterIds ?? []).filter((id) => id !== 'bruno');
    const trainee = gameState.data.rosterIds.find((id) => id !== 'bruno')!;
    const rel = gameState.data.relationships?.[getPairKey(trainee, 'bruno')];
    if (rel && rel.affinity < 0) rel.affinity = 0;
    for (const station of ['heavy_bag', 'squat_rack'] as const) {
      const { effectiveScore } = computeSpotterBreakdown(gameState.data, trainee, station, 'bruno');
      const button = renderSpotterSelectorHtml(trainee, station).match(/data-select-spotter="bruno"[^>]*>([^<]*)</);
      expect(button?.[1]).toMatch(new RegExp(` \\+${effectiveScore}$`));
    }
  });
});
