import { describe, expect, test } from 'vitest';
import type { MoveSpec } from '../src/data/moves';
import type { Mover, Victim } from '../src/systems/moveRules';
import { runningFollowUp, takeRivalRebound } from '../src/scenes/battle/rivalRebound';

const me: Mover = { sta: 32, maxSta: 80, momentum: 10, onTop: false, injury: null };
const them: Victim = { stance: 'up', hpRatio: 0.8, staRatio: 0.8 };
const run: MoveSpec = {
  id: 'fixture_run',
  name: 'Running attack',
  group: 'running',
  keys: [],
  rules: { stamina: 16, momentum: 16, foe: ['up'], power: 32, foeHealthMax: 100, myStaminaMin: 0, leaves: 'down' },
};
const jab: MoveSpec = { ...run, id: 'fixture_jab', group: 'strike', rules: { ...run.rules, power: 12, momentum: 0 } };

describe('rival rebound decision', () => {
  test('turns a cheaper immediate jab into a stronger momentum-gated follow-up', () => {
    expect(runningFollowUp([jab, run], jab, me, them, 12)).toBe(run);
    expect(me).toMatchObject({ sta: 32, momentum: 10 });
    expect(runningFollowUp([jab, run], { ...jab, rules: { ...jab.rules, power: 35 } }, me, them, 12)).toBeUndefined();
  });

  test('never runs to reach an already affordable, impossible, or injury-locked move', () => {
    expect(runningFollowUp([run], jab, { ...me, momentum: 16 }, them, 12)).toBeUndefined();
    expect(runningFollowUp([run], jab, { ...me, momentum: 5 }, them, 12)).toBeUndefined();
    expect(runningFollowUp([run], jab, me, { ...them, stance: 'down' }, 12)).toBeUndefined();
    expect(runningFollowUp([run], jab, { ...me, onTop: true }, them, 12)).toBeUndefined();
    const shoulderRisk: MoveSpec = { ...run, rules: { ...run.rules, momentum: 26 } };
    expect(
      runningFollowUp([shoulderRisk], jab, { ...me, momentum: 16, injury: 'sore_shoulder' }, them, 12)
    ).toBeUndefined();
  });

  test('same-turn run uses allowance plus actual tank without a second breather', () => {
    expect(runningFollowUp([run], jab, me, them, 12, 27)).toBeUndefined();
    expect(runningFollowUp([run], jab, me, them, 12, 28)).toBe(run);
    expect(runningFollowUp([run], jab, { ...me, sta: 27 }, them, 12, 28)).toBeUndefined();
  });

  test('requires both the distance price and next-turn stamina', () => {
    expect(runningFollowUp([run], jab, me, them, 33)).toBeUndefined();
    expect(runningFollowUp([run], jab, { ...me, sta: 20 }, them, 12)).toBeUndefined();
    expect(runningFollowUp([run], jab, { ...me, sta: 21 }, them, 12)).toBe(run);
  });
});

test('an interrupted or orphaned allowance is discarded before any rival branch', () => {
  const interrupted = {
    rivalRopeFollowUp: 'running_lariat',
    ropeRebound: { hp: 100 },
    hp: 99,
    stance: 'up' as const,
    down: false,
    ko: false,
  };
  expect(takeRivalRebound(interrupted)).toEqual({ id: 'running_lariat', allowance: undefined });
  expect(interrupted.ropeRebound).toBeUndefined();
  const orphaned = { ...interrupted, ropeRebound: { hp: 99 }, rivalRopeFollowUp: undefined };
  expect(takeRivalRebound(orphaned)).toEqual({ id: undefined, allowance: undefined });
  expect(orphaned.ropeRebound).toBeUndefined();
});
