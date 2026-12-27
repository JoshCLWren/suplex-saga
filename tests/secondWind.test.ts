import { describe, expect, it, vi } from 'vitest';
import { everyoneHasGone } from '../src/scenes/battle/turns';

vi.mock('phaser', () => ({ default: {} }));
vi.mock('../src/systems/audio', () => ({ sound: { playSfx: () => {} } }));

const man = (name: string, sta: number, more: object = {}) => ({
  name,
  sta,
  maxSta: 100,
  ko: false,
  activeSlot: 0,
  ...more,
});

const bout = (players: object[], rivals: object[]) => ({
  players,
  rivals,
  match: {},
  exchange: 0,
  logText: '',
  checkBattleEnd: () => false,
  emitSnapshot: vi.fn(),
  startTurns: vi.fn(),
  time: { delayedCall: vi.fn() },
});

// Old retest 7 (#152): exhaust two wrestlers on one exchange and see who gets a second wind.
describe('second wind', () => {
  it('goes to every spent man in the ring, on both sides at once', () => {
    const [ace, bull] = [man('Ace', 0), man('Bull', 12)];
    const fresh = man('Cole', 13);
    const b = bout([ace, fresh], [bull]);
    everyoneHasGone(b as never);
    expect([ace.sta, bull.sta, fresh.sta]).toEqual([26, 38, 13]);
    expect(b.logText).toBe('Ace and Bull get a second wind!');
  });

  it('skips a man who is out, and a partner waiting on the apron', () => {
    const out = man('Dax', 0, { ko: true });
    const waiting = man('Eli', 0, { activeSlot: -1 });
    const b = bout([out, waiting], []);
    everyoneHasGone(b as never);
    expect([out.sta, waiting.sta]).toEqual([0, 0]);
    expect(b.logText).toBe('');
    expect(b.startTurns).toHaveBeenCalled();
  });
});
