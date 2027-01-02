import { readFileSync } from 'node:fs';
import { test, expect } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import { REACH_EPSILON, mix } from '../src/data/moveFile/vec';
import { physicalModel } from '../tools/moves/physicalModel';
import { polePath, POLE_CUTOFF } from '../tools/experiments/pole-probe/path';
import { trial } from '../tools/experiments/pole-probe/trial';

test('detects off-tick cancellation and requires an explicit half-turn choice', () => {
  const path = polePath([0, 1, 0], [1, 1, 0], [-2, 1, 0]);
  expect(path).toMatchObject({ kind: 'unknown', nearest: 1 / 3 });
  for (const sign of [-1, 1] as const) {
    const arc = polePath([0, 1, 0], [1, 0, 0], [-1, 0, 0], sign);
    if (arc.kind !== 'arc') throw Error('Expected arc');
    expect(arc.sample(0.5)[2]).toBeCloseTo(-sign);
    expect(() => arc.sample(NaN)).toThrow();
  }
  expect(polePath([0, 0, 0], [1, 0, 0], [0, 1, 0], 1).kind).toBe('unknown');
  expect(polePath([0, 1, 0], [0, 1, 0], [1, 0, 0], 1).kind).toBe('unknown');
  expect(polePath([0, 1, 0], [NaN, 0, 0], [1, 0, 0], 1).kind).toBe('unknown');
  const safe = polePath([0, 1, 0], [1, 0, 0], [1, 1, 1]);
  if (safe.kind !== 'linear') throw Error('Expected linear');
  expect(safe.sample(0.4)).toEqual(mix([1, 0, 0], [1, 1, 1], 0.4));
});

test('both cast roles preserve reach and ordinary playback on three source rigs', async () => {
  const file = readMove(JSON.parse(readFileSync('moves/iron_forearm.json', 'utf8')));
  if (!file.ok) throw Error(file.problems.join());
  const base = file.move.results.find((r) => r.id === 'hit')!.poses[0];
  const actors = await Promise.all(['kojiro-sakamoto', 'tane-whakatau', 'lazaro-echevarria'].map(physicalModel));
  for (const [i, actor] of actors.entries()) {
    const other = actors[(i + 1) % actors.length];
    for (const swapped of [false, true])
      for (const arm of [false, true])
        for (const kind of ['ordinary', 'opposed', 'parallel', 'near-straight'] as const) {
          const pair = swapped ? { attacker: other, defender: actor } : { attacker: actor, defender: other };
          const r = trial(pair, base, swapped ? 'defender' : 'attacker', swapped ? 'right' : 'left', arm, kind);
          expect(r.editorPivotDelta).toBeLessThan(REACH_EPSILON);
          expect(r.maxEndpointDelta).toBeLessThan(REACH_EPSILON);
          for (const row of [r.before, r.after]) {
            expect(row.reachWarnings).toBe(0);
            expect(row.maxTargetMotion).toBeLessThan(REACH_EPSILON);
          }
          if (kind === 'ordinary') {
            expect(r.mode).toBe('linear');
            expect(r.maxPivotDelta).toBe(0);
          } else {
            expect(r.mode).toBe('arc');
            expect(r.editorProjected).toBeLessThan(POLE_CUTOFF);
            if (kind === 'parallel') expect(r.editorLength).toBeCloseTo(1);
            expect(r.after.peak.metres).toBeLessThan(r.before.peak.metres);
            expect(r.after.maxDegrees).toBeCloseTo(180 / r.hz, 1);
          }
        }
  }
}, 120000);
