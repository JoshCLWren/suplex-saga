import { describe, expect, it, vi } from 'vitest';
import { ALL_WRESTLER_LIST } from '../src/data/roster';
import { triggerFriendlyRunIn } from '../src/scenes/battle/runIn';

vi.mock('phaser', () => ({ default: {} }));
vi.mock('../src/systems/audio', () => ({ sound: { playSfx: () => {} } }));

const [friend, enemy, other] = ALL_WRESTLER_LIST.map((w) => w.id);
const man = (templateId: string, down: boolean) => ({ templateId, down, ko: false, onApron: false, activeSlot: 0 });

describe('a friend with bad blood (#173)', () => {
  it('stays away when his man cannot be hit, instead of hitting another', () => {
    const bout = { rivals: [man(enemy, true), man(other, false)], phase: 'idle' };
    expect(
      triggerFriendlyRunIn(bout as never, { stableId: 's', stableName: 'S', wrestlerId: friend, against: enemy })
    ).toBe(false);
    expect(bout.phase).toBe('idle');
  });
});
