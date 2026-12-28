import { beforeEach, describe, expect, it } from 'vitest';
import { createDefaultSave, gameState } from '../src/systems/gameState';
import { WRESTLER_TEMPLATES } from '../src/data/roster';
import { betrayalNotes } from '../src/systems/betrayalStakes';
import { releaseWrestlerFromJail } from '../src/systems/worldSimulation';
import { doubleCrossHtml, type DoubleCrossUI } from '../src/ui/screens/doubleCross';
import type { WrestlerPromise } from '../src/types';

const memStore = new Map<string, string>();
const mockStorage = {
  getItem: (k: string) => memStore.get(k) ?? null,
  setItem: (k: string, v: string) => memStore.set(k, v),
  removeItem: (k: string) => memStore.delete(k),
  clear: () => memStore.clear(),
};
(globalThis as any).localStorage = mockStorage;
(globalThis as any).window = { localStorage: mockStorage };

const TURNCOAT = 'troy';
const name = (id: string): string => WRESTLER_TEMPLATES[id].name;

function join(id: string, loyalty: number): void {
  if (gameState.isWrestlerJailed(id)) releaseWrestlerFromJail(gameState.data, id, 'dojo');
  expect(gameState.recruitWrestlerWithCondition(id, { initialLoyalty: loyalty })).toBe(true);
}

function freeAgent(taken: string[]): string {
  return Object.keys(WRESTLER_TEMPLATES).find(
    (id) =>
      !taken.includes(id) &&
      !gameState.data.rosterIds.includes(id) &&
      !gameState.data.rivalStables.some((s) => s.memberIds.includes(id))
  )!;
}

describe('walking away from a double-cross', () => {
  beforeEach(() => {
    memStore.clear();
    gameState.data = createDefaultSave('rocco', 'IRON VANGUARD');
    gameState.data.cash = 1000;
    join(TURNCOAT, 30);
  });

  it('offers a walk-away button beside the grudge match', () => {
    gameState.data.pendingDoubleCrossId = TURNCOAT;
    const html = doubleCrossHtml({} as DoubleCrossUI);
    expect(html).toContain('id="btn-accept-double-cross"');
    expect(html).toContain('id="btn-decline-double-cross"');
  });

  it('lets the turncoat and his followers leave, as the note says', () => {
    const wavering = freeAgent([TURNCOAT]);
    join(wavering, 50);
    const loyal = freeAgent([TURNCOAT, wavering]);
    join(loyal, 100);
    gameState.data.wrestlers[wavering].promises.push({
      id: 'p2',
      type: 'recover_title',
      requesterId: wavering,
      reason: 'He wants gold.',
      criteriaText: 'Win a title match.',
      matchesLeft: 2,
      failureConsequence: 'He turns on you.',
    } as WrestlerPromise);
    gameState.data.pendingDoubleCrossId = TURNCOAT;
    gameState.data.pendingBetrayalReason = 'Low loyalty boiled over after the loss!';
    const said = betrayalNotes(gameState.data, TURNCOAT).find((n) => n.label === 'If you lose')!.text;

    const msg = gameState.declineDoubleCross();

    expect(msg).toContain(name(TURNCOAT));
    expect(gameState.data.pendingDoubleCrossId).toBeNull();
    expect(gameState.data.rosterIds).toEqual(['rocco', loyal]);
    expect(said).toContain(name(TURNCOAT));
    expect(said).toContain(name(wavering));
    const started = gameState.data.rivalStables[gameState.data.rivalStables.length - 1];
    expect(started.memberIds).toContain(TURNCOAT);
    expect(gameState.data.recentNews[0]).toContain('WALKOUT');
  });

  it('does nothing when nobody has turned', () => {
    expect(gameState.declineDoubleCross()).toBeNull();
  });
});
