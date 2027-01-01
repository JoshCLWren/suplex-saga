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
