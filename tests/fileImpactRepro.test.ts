import { expect, test } from 'vitest';
import { ModelMoves } from '../src/scenes/stage/modelMove';
test('authored whoosh survives actual model hit dispatch', () => {
  const events: unknown[][] = [];
  const state = {
    o: { move: { group: 'strike', rules: { power: 1 } }, onImpact: (...args: unknown[]) => events.push(args) },
    scene: { file: { sound: 'whoosh' } },
    hips: { b: 1 },
    origin: 0,
    dir: 1,
    metre: 40,
    floor: 100,
    freeze: 0,
  };
  Reflect.apply(Reflect.get(ModelMoves.prototype, 'hit'), {}, [state]);
  expect(events[0]).toEqual(['hit', true, 40, 52, 'whoosh']);
});

import { fireImpact, impactAudio } from '../src/scenes/stage/impactCue';
import type { Outcome } from '../src/scenes/stage/types';

test.each<Outcome>(['land', 'dodge', 'block'])(
  'authored %s cue fires once, never deals damage on a whiff',
  (outcome) => {
    const clock = { landed: false, clip: 19, impact: 20 };
    const land: unknown[] = [],
      whiff: unknown[] = [];
    const tick = () =>
      fireImpact(
        clock,
        outcome,
        'rope',
        (cue) => land.push(cue),
        (cue) => whiff.push(cue)
      );
    tick();
    expect(land).toEqual([]);
    expect(whiff).toEqual([]);
    clock.clip = 20;
    tick();
    tick();
    clock.clip = 30;
    tick();
    expect(land).toEqual(outcome === 'land' ? ['rope'] : []);
    expect(whiff).toEqual(outcome === 'land' ? [] : ['rope']);
  }
);
test.each(['hit', 'slam', 'whoosh', 'rope'] as const)('authored %s reaches existing sound assets', (cue) => {
  const audio = impactAudio(cue, 'sfx_slam');
  const expected = {
    hit: { key: 'sfx_hit' },
    slam: { key: 'sfx_slam' },
    whoosh: { key: 'sfx_timing_miss' },
    rope: { key: 'sfx_hit', options: { volume: 0.55, rate: 0.8 } },
  };
  expect(audio).toEqual(expected[cue]);
});
test('null impact/legacy outcomes retain existing category sound', () => {
  expect(impactAudio(undefined, 'sfx_slam')).toEqual({ key: 'sfx_slam' });
  expect(impactAudio(undefined, 'sfx_timing_miss')).toEqual({ key: 'sfx_timing_miss' });
});

test.each<Outcome>(['land', 'dodge', 'block'])('model stage plays the authored %s cue only once', (outcome) => {
  const impacts: unknown[][] = [],
    whiffs: unknown[][] = [];
  const state = {
    o: {
      outcome,
      move: { group: 'strike', rules: { power: 1 } },
      onImpact: (...args: unknown[]) => impacts.push(args),
      onWhiff: (...args: unknown[]) => whiffs.push(args),
    },
    scene: { length: 500, file: { sound: 'whoosh', impact: 20 } },
    hips: { b: 1 },
    origin: 0,
    dir: 1,
    metre: 40,
    floor: 100,
    freeze: 0,
    impact: 20,
    clip: 0,
    landed: false,
    blocked: 0,
  };
  const stage = {
    now: state,
    held: null,
    approach: () => false,
    show: () => {},
    hit: Reflect.get(ModelMoves.prototype, 'hit'),
  };
  const update = (dt: number) =>
    Reflect.apply(Reflect.get(ModelMoves.prototype, 'update'), stage, [dt, { focus: () => {} }]);
  update(19);
  expect(impacts).toEqual([]);
  expect(whiffs).toEqual([]);
  update(1);
  update(1);
  update(1);
  expect(impacts).toEqual(outcome === 'land' ? [['hit', true, 40, 52, 'whoosh']] : []);
  expect(whiffs).toEqual(outcome === 'land' ? [] : [['whoosh']]);
});
