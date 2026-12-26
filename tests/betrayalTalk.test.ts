import { beforeEach, describe, expect, it } from 'vitest';
import { createDefaultSave, gameState } from '../src/systems/gameState';
import { WRESTLER_TEMPLATES } from '../src/data/roster';
import { betrayalNotes } from '../src/systems/betrayalStakes';
import { releaseWrestlerFromJail } from '../src/systems/worldSimulation';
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

/** A man nobody else has signed, so recruiting him never depends on the random draft. */
function freeAgent(taken: string[]): string {
  return Object.keys(WRESTLER_TEMPLATES).find(
    (id) =>
      !taken.includes(id) &&
      !gameState.data.rosterIds.includes(id) &&
      !gameState.data.rivalStables.some((s) => s.memberIds.includes(id))
  )!;
}

function turns(reason: string): void {
  gameState.data.pendingDoubleCrossId = TURNCOAT;
  gameState.data.pendingBetrayalReason = reason;
}

function note(label: string): string {
  return betrayalNotes(gameState.data, TURNCOAT).find((n) => n.label === label)!.text;
}

function loseTheGrudgeMatch(): void {
  const match = gameState.createDoubleCrossMatch(TURNCOAT)!;
  expect(match).not.toBeNull();
  gameState.applyMatchDefeat(match);
}

describe('the turncoat talk screen', () => {
  beforeEach(() => {
    memStore.clear();
    gameState.data = createDefaultSave('rocco', 'IRON VANGUARD');
    gameState.data.cash = 1000;
    join(TURNCOAT, 30);
  });

  it('names the promise that was broken', () => {
    const mate = freeAgent([TURNCOAT]);
    join(mate, 90);
    gameState.data.wrestlers[TURNCOAT].promises.push({
      id: 'p1',
      type: 'win_match_type',
      requesterId: TURNCOAT,
      requiredMatchType: 'steel_cage',
      reason: 'He wants a cage.',
      criteriaText: 'Win a Steel Cage match within 3 bouts.',
      matchesLeft: 1,
      failureConsequence: 'He turns on you.',
    } as WrestlerPromise);
    const match = gameState.createDoubleCrossMatch(mate)!;
    gameState.applyMatchDefeat({ ...match, isDoubleCross: false, turncoatId: undefined });

    expect(gameState.data.pendingDoubleCrossId).toBe(TURNCOAT);
    const why = note('Broken promise');
    expect(why).toContain(name(TURNCOAT));
    expect(why).toContain('Win a Steel Cage match within 3 bouts.');
  });

  it('says no promise was broken when loyalty simply ran out', () => {
    turns('Low loyalty boiled over after the loss!');
    expect(note('No promise broken')).toBe('Low loyalty boiled over after the loss!');
  });

  it('lists everyone who walks if you lose, including one the loss itself pushes out', () => {
    const wavering = freeAgent([TURNCOAT]);
    join(wavering, 50);
    const loyal = freeAgent([TURNCOAT, wavering]);
    join(loyal, 100);
    // Two matches left now, so only the grudge match itself puts him on his last chance
    gameState.data.wrestlers[wavering].promises.push({
      id: 'p2',
      type: 'recover_title',
      requesterId: wavering,
      reason: 'He wants gold.',
      criteriaText: 'Win a title match.',
      matchesLeft: 2,
      failureConsequence: 'He turns on you.',
    } as WrestlerPromise);
    turns('Low loyalty boiled over after the loss!');
    const before = JSON.stringify(gameState.data);

    const said = note('If you lose');
    expect(JSON.stringify(gameState.data)).toBe(before);
    expect(said).toContain(name(TURNCOAT));
    expect(said).toContain(name(wavering));
    expect(said).toContain(`You keep ${name('rocco')} and ${name(loyal)}.`);

    loseTheGrudgeMatch();
    expect(gameState.data.rosterIds).toEqual(['rocco', loyal]);
  });

  it('counts the loyalty the loss itself costs', () => {
    const shaky = freeAgent([TURNCOAT]);
    join(shaky, 45);
    turns('Low loyalty boiled over after the loss!');

    const said = note('If you lose');
    expect(said).toContain(name(shaky));
    expect(said).toContain(`You keep ${name('rocco')}.`);

    loseTheGrudgeMatch();
    expect(gameState.data.rosterIds).toEqual(['rocco']);
  });

  it('names the free agent a lone turncoat signs up', () => {
    turns('Low loyalty boiled over after the loss!');
    const said = note('If you lose');

    loseTheGrudgeMatch();
    const started = gameState.data.rivalStables[gameState.data.rivalStables.length - 1];
    expect(started.memberIds[0]).toBe(TURNCOAT);
    expect(said).toContain(`with ${name(started.memberIds[1])}.`);
  });

  it('says where he goes if you win', () => {
    turns('Low loyalty boiled over after the loss!');
    const said = note('If you win');

    const match = gameState.createDoubleCrossMatch(TURNCOAT)!;
    gameState.applyMatchVictory(match, { totalTurns: 4, totalMoves: 6, crowdHype: 50, remainingHpRatio: 0.9 });
    expect(gameState.data.rosterIds).toEqual(['rocco']);
    const signedBy = gameState.data.rivalStables.find((s) => s.memberIds.includes(TURNCOAT));
    expect(said).toContain(signedBy ? signedBy.name : 'free agent');
  });
});
