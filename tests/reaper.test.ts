import { describe, expect, it } from 'vitest';
import { REAPER, raiseReaper, summonsReaper, type ReaperBout } from '../src/scenes/battle/reaper';
import { BIG_HIT_POWER } from '../src/scenes/battle/tuning';
import type { CombatUnit } from '../src/scenes/battle/types';

const man = (x: number, styles: string[] = ['Supernatural']) =>
  ({
    styles,
    signatureName: 'Grave Driver',
    visibleHeight: 100,
    homeX: x,
    sprite: { x, y: 300, depth: 10 },
  }) as unknown as CombatUnit;

function stage() {
  const shown: number[] = [];
  const timers: { at: number; run: () => void }[] = [];
  const made = { x: 0, flip: false, gone: false };
  const sprite: Record<string, (...args: never[]) => unknown> = {
    setOrigin: () => sprite,
    setScale: () => sprite,
    setDepth: () => sprite,
    setFlipX: ((flip: boolean) => {
      made.flip = flip;
      return sprite;
    }) as never,
    setFrame: ((frame: number) => shown.push(frame)) as never,
    destroy: () => (made.gone = true),
  };
  const bout = {
    add: {
      sprite: (x: number) => {
        made.x = x;
        return sprite;
      },
    },
    scale: { width: 390 },
    time: { delayedCall: (at: number, run: () => void) => timers.push({ at, run }) },
  } as unknown as ReaperBout;
  const run = () => {
    for (const t of timers.splice(0).sort((a, b) => a.at - b.at)) t.run();
  };
  return { bout, shown, made, run };
}

describe('the reaper', () => {
  it('comes for a Supernatural man on his signature or a big move only', () => {
    expect(summonsReaper(man(100), 'Grave Driver', 1)).toBe(true);
    expect(summonsReaper(man(100), 'Slam', BIG_HIT_POWER)).toBe(true);
    expect(summonsReaper(man(100), 'Slam', 1)).toBe(false);
    expect(summonsReaper(man(100, ['Showman']), 'Grave Driver', 3)).toBe(false);
  });

  it('stands behind his man, swings when the move hits and leaves', () => {
    const { bout, shown, made, run } = stage();
    const strike = raiseReaper(bout, man(200), man(100));
    expect(made.x).toBeGreaterThan(200);
    expect(made.flip).toBe(true);
    run();
    expect(shown).toEqual([REAPER.HALF, REAPER.UP]);
    strike();
    strike();
    run();
    expect(shown.slice(2)).toEqual([REAPER.SWING, REAPER.FOLLOW, REAPER.LAUGH, REAPER.LAUGH, REAPER.FADE, REAPER.PUFF]);
    expect(made.gone).toBe(true);
  });

  it('does not go back to rising when the hit comes first', () => {
    const { bout, shown, run } = stage();
    raiseReaper(bout, man(100), man(200))();
    run();
    expect(shown).not.toContain(REAPER.UP);
  });

  it('stays on the screen beside a man at the edge', () => {
    const { bout, made } = stage();
    raiseReaper(bout, man(10), man(200));
    expect(made.x).toBe(40);
  });
});
