import { describe, expect, it } from 'vitest';
import { MOVES } from '../src/data/moves';
import { impactOf } from '../src/systems/impact';

const power = (id: string) => MOVES.get(id)!.rules.power;

describe('a landed move looks as heavy as it is', () => {
  it('a powerbomb pauses, shakes and sparks more than a sidewalk slam, and a sidewalk slam more than jabs', () => {
    const jab = impactOf('hit', power('quick_jabs'));
    const slam = impactOf('slam', power('sidewalk_slam'));
    const bomb = impactOf('slam', power('meteor_powerbomb'));
    for (const k of ['freezeMs', 'shakeMs', 'shake', 'sparks'] as const) {
      expect(bomb[k]).toBeGreaterThan(slam[k]);
      expect(slam[k]).toBeGreaterThan(jab[k]);
    }
  });

  it('stays within a quick blink and a big but short pause', () => {
    for (const m of MOVES.values()) {
      for (const kind of ['hit', 'slam'] as const) {
        const i = impactOf(kind, m.rules.power);
        expect(i.freezeMs).toBeGreaterThanOrEqual(60);
        expect(i.freezeMs).toBeLessThanOrEqual(260);
      }
    }
  });
});
