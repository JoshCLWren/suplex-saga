import { describe, expect, it, vi } from 'vitest';
import { tapProp, type PropTapBout } from '../src/scenes/battle/propTap';

vi.mock('../src/systems/audio', () => ({ sound: { playSfx: vi.fn() } }));

const boutWith = (entries: Array<{ key: string; locked?: string }>, aimedAt: string | null = 'r_one') => {
  const doMenu = vi.fn();
  const bout = { aimedAt, floorProps: [], doMenu, getMenu: () => entries } as unknown as PropTapBout;
  return { bout, doMenu };
};

describe('tapping a prop on the floor', () => {
  it('throws food and uses anything else as the surroundings', () => {
    const { bout, doMenu } = boutWith([{ key: 'food' }, { key: 'area' }]);
    tapProp(bout, 'food_3');
    tapProp(bout, 'Trash Can');
    expect(doMenu.mock.calls).toEqual([
      ['food', 'r_one'],
      ['area', 'r_one'],
    ]);
  });

  it('does nothing when the move is locked, missing, or nobody is aimed at', () => {
    const locked = boutWith([{ key: 'area', locked: 'Not enough stamina' }]);
    tapProp(locked.bout, 'Trash Can');
    const missing = boutWith([]);
    tapProp(missing.bout, 'Trash Can');
    const nobody = boutWith([{ key: 'area' }], null);
    tapProp(nobody.bout, 'Trash Can');
    for (const { doMenu } of [locked, missing, nobody]) expect(doMenu).not.toHaveBeenCalled();
  });
});
