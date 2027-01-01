import { BattleGraphicsGate } from '../src/scenes/battle/graphicsGate';
import { expect, test, vi } from 'vitest';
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

import { modelFrameDelta, nextFileClipTime } from '../src/scenes/stage/frameClock';

test('ordinary model frames keep their real timing; slow frames catch up only within the bound', () => {
  expect(modelFrameDelta(16, 16)).toBe(16);
  expect(modelFrameDelta(16, 33)).toBe(16);
  expect(modelFrameDelta(16, 1000)).toBe(250);
  expect(modelFrameDelta(16, NaN)).toBe(16);
  expect(nextFileClipTime(0, 100, 16, [10, 20], 35, false)).toBe(16);
});

test.each<Outcome>(['land', 'dodge', 'block'])(
  'late %s frames render every authored key and exact impact before completing once',
  (outcome) => {
    const played: number[] = [];
    const landed: unknown[] = [],
      missed: unknown[] = [];
    const keys = [0, 100, 160, 320, 480];
    let clip = 0;
    const clock = { landed: false, clip: 0, impact: 210 };
    while (clip < 480) {
      clip = nextFileClipTime(clip, 480, 250, keys, 210, clock.landed);
      played.push(clip);
      clock.clip = clip;
      fireImpact(
        clock,
        outcome,
        'hit',
        () => landed.push(clip),
        () => missed.push(clip)
      );
    }
    expect(played).toEqual([100, 160, 210, 320, 480]);
    expect(landed).toEqual(outcome === 'land' ? [210] : []);
    expect(missed).toEqual(outcome === 'land' ? [] : [210]);
  }
);

test('actual late ModelMoves ticks display the named impact and finish a turn exactly once', () => {
  const drawn: number[] = [];
  const impactTimes: number[] = [];
  let finished = 0,
    resolved = 0;
  const run = {
    o: {
      outcome: 'land',
      move: { group: 'strike', rules: { power: 1 } },
      onImpact: () => impactTimes.push(run.clip),
    },
    scene: { length: 480, keys: [0, 100, 160, 320, 480], file: { sound: 'hit', impact: 210 } },
    hips: { b: 1 },
    origin: 0,
    dir: 1,
    metre: 40,
    floor: 100,
    freeze: 0,
    blocked: 0,
    clip: 0,
    impact: 210,
    landed: false,
    resolve: () => {
      resolved++;
    },
  };
  const stage = {
    now: run,
    held: null,
    approach: () => false,
    show: () => {
      drawn.push(run.clip);
    },
    finish: () => {
      finished++;
    },
    hit: Reflect.get(ModelMoves.prototype, 'hit'),
  };
  for (let i = 0; i < 20; i++)
    Reflect.apply(Reflect.get(ModelMoves.prototype, 'update'), stage, [250, { focus: () => {} }]);
  expect(drawn).toEqual([100, 160, 210, 320, 480]);
  expect(impactTimes).toEqual([210]);
  expect(finished).toBe(1);
  expect(resolved).toBe(1);
  expect(stage.now).toBeNull();
});

test('authored damage at final cue freezes briefly before resolving, without paying or drawing a second impact', () => {
  let wall = 100;
  const now = vi.spyOn(performance, 'now').mockImplementation(() => wall);
  const drawn: number[] = [];
  const paid: number[] = [];
  let finished = 0;
  const run = {
    o: {
      outcome: 'land',
      impactDamage: 40,
      move: { group: 'grapple', rules: { power: 1 } },
      onImpact: () => paid.push(run.clip),
    },
    scene: { length: 127, keys: [0, 127], file: { sound: 'slam', impact: 127 } },
    hips: { b: 1 },
    origin: 0,
    dir: 1,
    metre: 40,
    floor: 100,
    freeze: 0,
    blocked: 0,
    clip: 0,
    impact: 127,
    landed: false,
    resolve: () => {
      finished++;
    },
  };
  const stage = {
    now: run,
    held: null,
    approach: () => false,
    show: () => {
      drawn.push(run.clip);
    },
    finish: () => {},
    hit: Reflect.get(ModelMoves.prototype, 'hit'),
  };
  const update = (dt = 16) => {
    wall += 16;
    return Reflect.apply(Reflect.get(ModelMoves.prototype, 'update'), stage, [dt, { focus: () => {} }]);
  };
  for (let i = 0; i < 20 && !run.landed; i++) update();
  expect(paid).toEqual([127]);
  expect(drawn.at(-1)).toBe(127);
  expect(run.freeze).toBeGreaterThan(0);
  expect(finished).toBe(0);
  // Huge stale catch-up delta cannot consume a hold that was only displayed 16ms ago.
  const initialFreeze = run.freeze;
  update(250);
  expect(run.freeze).toBeCloseTo(initialFreeze - 16, 8);
  expect(finished).toBe(0);
  const gate = new BattleGraphicsGate(() => Reflect.apply(ModelMoves.prototype.resumeGraphics, stage, []));
  const bout = { phase: 'animating', time: { paused: false }, tweens: { paused: false }, emitSnapshot: vi.fn() };
  wall += 3500; // loss event can arrive long after the last displayed frame
  expect(gate.sync(bout, false)).toBe(false);
  wall += 1000;
  expect(gate.sync(bout, false)).toBe(false); // duplicate loss notification must not reset the pause origin
  wall += 2000;
  expect(gate.sync(bout, true)).toBe(true);
  expect(gate.sync(bout, true)).toBe(true); // do not credit the same pause twice
  wall += 1500; // driver restoration and repaint can also be slow
  Reflect.apply(ModelMoves.prototype.update, stage, [250, { focus: () => {} }]);
  expect(run.freeze).toBeCloseTo(initialFreeze - 16, 8);
  expect(finished).toBe(0);
  update(250);
  expect(run.freeze).toBeCloseTo(initialFreeze - 32, 8);
  for (let i = 0; i < 20 && stage.now; i++) update();
  expect(finished).toBe(1);
  expect(paid).toEqual([127]);
  expect(stage.now).toBeNull();
  now.mockRestore();
});
