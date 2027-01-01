import { expect, it } from 'vitest';
import {
  advanceDrill,
  tapDrill,
  newDrillRun,
  drillLegTime,
  drillReward,
  DRILL_REBOUNDS,
  DRILL_LATE_MS,
} from '../src/systems/gymDrills';

it('grades each actual rebound time, rejects repeat taps, and advances next leg once', () => {
  let run = newDrillRun();
  for (let i = 0; i < DRILL_REBOUNDS; i++) {
    const time = drillLegTime(i);
    run = advanceDrill(run, time);
    run = tapDrill(run);
    expect(run.attempt).toBe('perfect');
    expect(tapDrill(run)).toBe(run);
    run = advanceDrill(run, DRILL_LATE_MS);
    expect(run.grades).toHaveLength(i + 1);
  }
  expect(drillReward(run.grades)).toEqual({ perfects: 6, goods: 0, misses: 0, score: 12, xp: 14, stamina: 6 });
  expect(advanceDrill(run, 10000)).toBe(run);
  expect(tapDrill(run)).toBe(run);
});
it('a mash at the start is locked as missed, a timed late press can be good, and no press is a miss', () => {
  let run = tapDrill(newDrillRun());
  expect(run.attempt).toBe('miss');
  run = advanceDrill(run, drillLegTime(0));
  expect(tapDrill(run).attempt).toBe('miss');
  run = advanceDrill(run, DRILL_LATE_MS);
  run = tapDrill(advanceDrill(run, drillLegTime(1) + 120));
  expect(run.attempt).toBe('good');
  run = advanceDrill(run, 60);
  run = advanceDrill(run, drillLegTime(2) + DRILL_LATE_MS);
  expect(run.grades).toEqual(['miss', 'good', 'miss']);
  expect(drillReward(run.grades)).toBeUndefined();
  expect(drillReward(Array(6).fill('miss'))).toEqual({ perfects: 0, goods: 0, misses: 6, score: 0, xp: 2, stamina: 0 });
});
