import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { arenaArtFiles } from '../src/scenes/battle/arenaArt';
import { HALL_CROWD, crowdFrame, reactCrowd } from '../src/scenes/battle/hallCrowd';
test('desk checks: distinct burst lengths settle to silence; an empty gym registers no effect', () => {
  for (const cue of ['impact', 'taunt', 'finish'] as const) {
    expect(crowdFrame(cue, -1)).toBeNull();
    expect(crowdFrame(cue, 0)).toBe(0);
    expect(crowdFrame(cue, 290)).toBeGreaterThan(0);
    expect(crowdFrame(cue, 2000)).toBeNull();
  }
  expect(crowdFrame('impact', 800)).toBeNull();
  expect(crowdFrame('finish', 800)).not.toBeNull();
  expect(() => reactCrowd({}, 'finish')).not.toThrow();
  expect(arenaArtFiles({})).not.toContainEqual(HALL_CROWD);
  expect(arenaArtFiles({ roadDebut: true })).toContainEqual(HALL_CROWD);
  const image = readFileSync(HALL_CROWD.file);
  expect(image.toString('ascii', 8, 12)).toBe('WEBP');
  expect(HALL_CROWD.file).toContain(createHash('sha256').update(image).digest('hex').slice(0, 8));
});

test('sixteen unique spectators occupy two spaced, staggered rows rather than overlapping heads', async () => {
  const { HALL_FAN_SEATS } = await import('../tools/ring/hallSeating');
  expect(new Set(HALL_FAN_SEATS.map((s) => s[0])).size).toBe(16);
  expect(new Set(HALL_FAN_SEATS.map((s) => s[2]))).toEqual(new Set([0, 3]));
  for (const side of [-1, 1])
    for (const row of [0, 3]) {
      const xs = HALL_FAN_SEATS.filter((s) => Math.sign(s[1]) === side && s[2] === row)
        .map((s) => Math.abs(s[1]))
        .sort((a, b) => a - b);
      expect(xs).toHaveLength(4);
      expect(xs.slice(1).every((x, i) => x - xs[i] > 1)).toBe(true);
    }
});
