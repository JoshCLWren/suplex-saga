import { describe, expect, it, vi } from 'vitest';

const said: string[] = [];
vi.mock('../src/scenes/battle/effects', () => ({
  say: async (_bout: unknown, _u: unknown, words: string) => void said.push(words),
}));
vi.mock('../src/scenes/battle/timing', () => ({ tween: async () => {}, wait: async () => {} }));
vi.mock('../src/systems/audio', () => ({ sound: { playSfx: () => {} } }));
vi.mock('phaser', () => ({ default: {} }));

import { GRUMBLES, mopUp, openAisle, placeClerk, takeMess } from '../src/scenes/battle/clerk';
import { foodOnFloor } from '../src/scenes/battle/boutRules';

function sprite() {
  const s: Record<string, unknown> = { active: true, destroyed: false };
  for (const name of ['setOrigin', 'setDepth', 'setFlipX', 'setScale', 'setPosition', 'setFrame', 'setVisible']) {
    s[name] = () => s;
  }
  s.disableInteractive = () => s;
  s.destroy = () => (s.destroyed = true);
  return s;
}

function aisle(areaMatchType = 'supermarket_brawl') {
  const bout = {
    add: { sprite },
    match: { areaMatchType },
    ringBox: { left: 0, right: 400, top: 0, bottom: 300 },
    floorProps: [] as { name: string; sprite: ReturnType<typeof sprite> }[],
    splats: [] as ReturnType<typeof sprite>[],
  };
  openAisle(bout as never);
  placeClerk(bout as never, 150);
  return bout;
}

describe('the supermarket clerk (#221)', () => {
  it('mops one piece of spilled food each time, so there is less to slip on', async () => {
    const bout = aisle();
    expect(foodOnFloor(bout as never)).toBe(4);
    const first = bout.floorProps[0].sprite;
    await mopUp(bout as never);
    expect(foodOnFloor(bout as never)).toBe(3);
    expect(first.destroyed).toBe(true);
  });

  it('takes what was thrown before what was already spilled', () => {
    const bout = aisle();
    const thrown = sprite();
    bout.splats.push(thrown);
    expect(takeMess(bout as never)).toBe(thrown);
    expect(bout.splats).toHaveLength(0);
    expect(bout.floorProps).toHaveLength(4);
  });

  it('grumbles each of his lines in turn and stops when the floor is clean', async () => {
    said.length = 0;
    const bout = aisle();
    for (let i = 0; i < 6; i++) await mopUp(bout as never);
    expect(said).toEqual([...GRUMBLES, GRUMBLES[0]]);
    expect(foodOnFloor(bout as never)).toBe(0);
  });

  it('finishes the job in hand before he takes on another', async () => {
    const bout = aisle();
    const first = mopUp(bout as never);
    await mopUp(bout as never);
    await first;
    expect(bout.floorProps).toHaveLength(3);
  });

  it('works no other match', async () => {
    const bout = aisle();
    bout.match.areaMatchType = 'vault_heist';
    await mopUp(bout as never);
    expect(bout.floorProps).toHaveLength(4);
  });
});
