import { describe, expect, it } from 'vitest';
import { MOVES } from '../src/data/moves';
import { heldAt } from '../src/data/moves/held';
import { sampleMove } from '../src/data/moves/format';

const RING = { nearRope: -2.3, farRope: 1.5, post: -2.45, postY: 0.62 };
const contactOf = (id: string) => MOVES.get(id)!.keys.find((k) => k.fx === 'hit' || k.fx === 'slam')!.t;

describe('a hold that stays on rests where it is fully on', () => {
  it('camel clutch rests with him sitting back pulling, not kneeling half-way', () => {
    const keys = MOVES.get('camel_clutch')!.keys;
    const frame = sampleMove(keys, heldAt(keys, contactOf('camel_clutch')), RING);
    expect(frame.a.p).toBe('sitpull');
    expect(frame.d.p).toBe('bellypulled');
  });

  it('every hold rests before its animation lets go', () => {
    for (const m of MOVES.values()) {
      if (m.group !== 'hold') continue;
      const at = heldAt(m.keys, contactOf(m.id));
      expect(at, m.id).toBeLessThan(m.keys[m.keys.length - 1].t);
      expect(sampleMove(m.keys, at, RING).a.p, m.id).not.toMatch(/^(walk|step|stand)/);
    }
  });
});
