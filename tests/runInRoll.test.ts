import { afterEach, describe, expect, it, vi } from 'vitest';

const calls: string[] = [];
vi.mock('../src/scenes/battle/runIn', () => ({
  triggerCompetingStableAmbush: () => calls.push('ambush'),
  triggerFriendlyRunIn: () => (calls.push('friend'), true),
}));
vi.mock('../src/scenes/battle/falls', () => ({ addCrowdHype: () => {} }));
vi.mock('../src/systems/audio', () => ({ sound: { playSfx: () => {} } }));
vi.mock('../src/systems/gameState', () => ({
  gameState: {
    data: { champion: false, rivalStables: [], relationships: {}, rosterIds: [], wrestlers: {} },
    isWrestlerJailed: () => false,
    consumeProtectionCharge: () => false,
  },
}));
vi.mock('../src/systems/hospital', () => ({ inHospital: () => false }));
vi.mock('../src/systems/worldSimulation', () => ({
  pickCompetingAmbushCandidate: () => ({ stableId: 's', stableName: 'S', wrestlerId: 'w' }),
}));
const found = vi.hoisted(() => ({ list: [] as unknown[], opponents: undefined as unknown }));
vi.mock('../src/systems/friendlyRunIn', () => ({
  friends: (...args: unknown[]) => ((found.opponents = args[3]), found.list),
}));

import { runInNow } from '../src/scenes/battle/runInRoll';
import { gameState } from '../src/systems/gameState';

const fight = () => ({
  match: {},
  ambushTriggered: false,
  outside: new Set(),
  exchange: 5,
  players: [],
  rivals: [],
});

afterEach(() => {
  vi.restoreAllMocks();
  calls.length = 0;
  found.list = [];
});

describe('who runs in (#173)', () => {
  it('an ambush, when its roll comes up', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const bout = fight();
    expect(runInNow(bout as never)).toBe(true);
    expect(calls).toEqual(['ambush']);
    expect(bout.ambushTriggered).toBe(true);
  });

  it('a friend, when no ambush comes and one is willing', () => {
    vi.spyOn(Math, 'random').mockReturnValueOnce(0.99).mockReturnValue(0);
    found.list = [{ stableId: 's', wrestlerId: 'w' }];
    const bout = fight();
    expect(runInNow(bout as never)).toBe(true);
    expect(calls).toEqual(['friend']);
    // his stable comes to make its pitch later
    expect((gameState.data as { pitch?: unknown }).pitch).toEqual({ stableId: 's', wrestlerId: 'w' });
    expect(runInNow(bout as never)).toBe(false);
  });

  it('nobody, with no willing friend', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    expect(runInNow(fight() as never)).toBe(false);
    expect(calls).toEqual([]);
  });

  it('looks for bad blood only with men he can reach', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const man = (templateId: string, over: object = {}) => ({
      templateId,
      ko: false,
      down: false,
      onApron: false,
      activeSlot: 0,
      ...over,
    });
    const rivals = [man('up'), man('down', { down: true }), man('apron', { onApron: true }), man('out', { ko: true })];
    runInNow({ ...fight(), rivals } as never);
    expect(found.opponents).toEqual(['up']);
  });
});
