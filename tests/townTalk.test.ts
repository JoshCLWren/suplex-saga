import { describe, expect, it, vi } from 'vitest';
import { managerLine, staffLine } from '../src/systems/townTalk';
import { tapToTalk } from '../src/scenes/dojo/tapToTalk';
import { say } from '../src/scenes/dojo/encounters';
import { MANAGERS, STAFF } from '../src/data/roster';
import type { SaveData } from '../src/types';

vi.mock('phaser', () => ({
  default: {
    Geom: { Rectangle: Object.assign(class {}, { Contains: () => true }) },
    Math: { Distance: { Between: (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by) } },
  },
}));
vi.mock('../src/scenes/dojo/encounters', () => ({ say: vi.fn() }));
vi.mock('../src/systems/gameState', () => ({ gameState: { screen: 'playing' } }));

const save = (over: object = {}): SaveData =>
  ({
    rosterIds: ['a'],
    wrestlers: { a: { injuries: [], neckInjury: false } },
    jailedRosterIds: [],
    inJail: false,
    wantedLevel: 0,
    cash: 500,
    wins: 1,
    losses: 0,
    popularity: 10,
    ...over,
  }) as unknown as SaveData;

describe('shop workers and officers', () => {
  it('each have something of their own to say', () => {
    const lines = Object.values(STAFF).map((man) => staffLine(save(), man.id));
    expect(new Set(lines).size).toBe(lines.length);
    expect(lines).not.toContain('Afternoon.');
  });

  it('notice your money, your injuries and your jailed man', () => {
    expect(staffLine(save({ cash: 10 }), 'staff_banker')).toContain('thin');
    expect(staffLine(save({ wrestlers: { a: { injuries: ['bruised_ribs'] } } }), 'staff_grocer')).toContain(
      'banged up'
    );
    expect(staffLine(save({ jailedRosterIds: ['a'] }), 'staff_officer')).toContain('cell');
    expect(staffLine(save({ inJail: true }), 'staff_captain')).toContain('Comfortable');
  });
});

describe('your manager', () => {
  it('has something to say whoever he is', () => {
    for (const m of MANAGERS) expect(managerLine(save(), m.id).length).toBeGreaterThan(0);
  });

  it('goes by how things stand', () => {
    expect(managerLine(save({ cash: 10 }), 'eddie_vane')).toContain('light');
    expect(managerLine(save({ popularity: 80 }), 'glamour_gus')).toContain('name');
  });
});

describe('tapping him', () => {
  const tap = (over: object = {}) => {
    let press: (...args: unknown[]) => void = () => {};
    const who = { width: 384, height: 384, setInteractive: vi.fn(), on: vi.fn((_e, fn) => (press = fn)) };
    const scene = {
      modalOpen: false,
      people: 1,
      rovingWrestlers: [] as object[],
      cameras: { main: { getWorldPoint: () => ({ x: 100, y: 100 }) } },
      ...over,
    };
    tapToTalk(scene as never, who as never, () => 'Hello.');
    const event = { stopPropagation: vi.fn() };
    vi.mocked(say).mockClear();
    press({ x: 0, y: 0 }, 0, 0, event);
    return event;
  };

  it('makes him speak and keeps you where you are', () => {
    const event = tap();
    expect(say).toHaveBeenCalled();
    expect(event.stopPropagation).toHaveBeenCalled();
  });

  it('leaves the tap to a wrestler standing there, or to an open window', () => {
    for (const over of [{ rovingWrestlers: [{ sprite: { x: 100, y: 144 } }] }, { modalOpen: true }]) {
      const event = tap(over);
      expect(say).not.toHaveBeenCalled();
      expect(event.stopPropagation).not.toHaveBeenCalled();
    }
  });
});
