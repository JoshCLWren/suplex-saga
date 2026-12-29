import { expect, test } from 'vitest';
import { frame, type Quat, turn, unit, type Vec } from '../src/data/moveFile/vec';

const turns: number[][] = [];
for (const x of [-1, 0, 1])
  for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) for (const w of [0, 1]) turns.push([x, y, z, w]);

test('forward, up and right come back as the same turn, half turns included', () => {
  for (const raw of turns.filter((t) => t.some(Boolean))) {
    const length = Math.hypot(...raw);
    const [x, y, z, w] = raw.map((n) => n / length);
    const q: Quat = [x, y, z, w];
    const back = frame(turn(q, [0, 1, 0]), turn(q, [0, 0, 1]));
    for (const axis of [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ] satisfies Vec[]) {
      turn(back, axis).forEach((n, i) => expect(n).toBeCloseTo(unit(turn(q, axis))[i], 6));
    }
  }
});
