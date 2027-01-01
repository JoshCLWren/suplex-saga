import { expect, test } from 'vitest';
import { drillRunner, DRILL_VIEW } from '../src/ui/screens/drillRunner';
import { newDrillRun, advanceDrill, drillLegTime, DRILL_LATE_MS, tapDrill } from '../src/systems/gymDrills';
import { REBOUND, ropeContactX, reboundLean } from '../src/scenes/battle/reboundRules';
import { POSE } from '../src/systems/paperDoll';

test('uses the physical contact clearance, planted support frame and continuous opposite run', () => {
  for (let leg = 0; leg < 5; leg++) {
    const previous = { elapsed: 0, grades: Array.from({ length: leg }, (): 'good' => 'good') };
    const toward = drillRunner(previous);
    const arriving = drillRunner(advanceDrill(previous, drillLegTime(leg)));
    expect(arriving.contacting).toBe(true);
    expect(arriving.facing).toBe(-toward.facing);
    expect(arriving.x).toBeCloseTo(ropeContactX(arriving.rope, arriving.facing, DRILL_VIEW.metre));
    expect(arriving.floor).toBe(toward.floor);
    expect(arriving.frame).toBe(POSE.IDLE);
    const lean = drillRunner(advanceDrill(previous, drillLegTime(leg) + DRILL_LATE_MS / 2));
    expect(lean.degrees).toBe(reboundLean(arriving.facing));
    expect(Math.abs(lean.degrees)).toBe(REBOUND.contactLeanDegrees);
    const next = drillRunner(advanceDrill(previous, drillLegTime(leg) + DRILL_LATE_MS));
    expect(next.x).toBeCloseTo(arriving.x);
    expect(next.facing).toBe(arriving.facing);
    expect(next.degrees).toBe(0);
  }
});
test('reduced motion holds a stable actor but retains the same timing cue and scoring', () => {
  const before = drillRunner(newDrillRun(), true);
  const run = advanceDrill(newDrillRun(), drillLegTime(0));
  const at = drillRunner(run, true);
  expect(at.x).toBe(before.x);
  expect(at.floor).toBe(before.floor);
  expect(at.degrees).toBe(0);
  expect(at.frame).toBe(POSE.IDLE);
  expect(at.ready).toBe(true);
  expect(tapDrill(run).attempt).toBe('perfect');
  expect(drillRunner(tapDrill(run), true).ready).toBe(false);
});
