import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDefaultSave, gameState } from '../src/systems/gameState';
import { arenaLineup } from '../src/systems/storyRivals';
import { getRelationshipReadonly } from '../src/systems/relationships';
import { imprisonWrestler, releaseWrestlerFromJail } from '../src/systems/worldSimulation';
import type { MatchDef } from '../src/types';

const memStore = new Map<string, string>();
const mockStorage = {
  getItem: (k: string) => memStore.get(k) ?? null,
  setItem: (k: string, v: string) => memStore.set(k, v),
  removeItem: (k: string) => memStore.delete(k),
  clear: () => memStore.clear(),
};
(globalThis as any).localStorage = mockStorage;
(globalThis as any).window = { localStorage: mockStorage };

const PARTNER = 'troy';
const METRICS = { totalTurns: 4, totalMoves: 6, crowdHype: 50, remainingHpRatio: 0.9, participatedIds: ['rocco'] };

function free(id: string): void {
  if (gameState.isWrestlerJailed(id)) releaseWrestlerFromJail(gameState.data, id, 'dojo');
}

/** A man from the last stable: the arena only had room for five leaders, so he was the hardest to find. */
function lastStableTarget() {
  const stable = [...gameState.data.rivalStables].reverse().find((s) => s.memberIds[0] !== PARTNER)!;
  const targetId = stable.memberIds[0];
  free(targetId);
  return { stable, targetId };
}

function recruitOnRevenge() {
  const { stable, targetId } = lastStableTarget();
  free(PARTNER);
  const ok = gameState.recruitWrestlerWithCondition(PARTNER, {
    initialLoyalty: 60,
    revengePact: {
      targetStableId: stable.id,
      targetStableName: stable.name,
      targetWrestlerId: targetId,
      targetWrestlerName: targetId,
      matchesLeft: 3,
    },
  });
  expect(ok).toBe(true);
  return { stable, targetId };
}

/** Win a singles match against anyone but the man you swore to beat. */
function winElsewhere(targetId: string): void {
  const stable = gameState.data.rivalStables.find((s) =>
    s.memberIds.some((id) => id !== targetId && !gameState.isWrestlerJailed(id))
  )!;
  const id = stable.memberIds.find((x) => x !== targetId && !gameState.isWrestlerJailed(x))!;
  const match = gameState.createMatchAgainstWrestler(id, stable.id, { forcedFormat: '1v1' })!;
  expect(match).not.toBeNull();
  gameState.applyMatchVictory(match, METRICS);
}

function breakThePact(targetId: string): MatchDef {
  winElsewhere(targetId);
  winElsewhere(targetId);
  expect(gameState.data.pendingDoubleCrossId).toBeNull();
  winElsewhere(targetId);
  expect(gameState.data.pendingDoubleCrossId).toBe(PARTNER);
  expect(gameState.data.pendingBetrayalReason).toContain('You broke your promise');
  expect(gameState.canTriggerPendingDoubleCross()).toBe(true);
  return gameState.createDoubleCrossMatch(PARTNER)!;
}

function stableOf(id: string): string | null {
  return gameState.data.rivalStables.find((s) => s.memberIds.includes(id))?.id ?? null;
}

function arenaIds(): string[] {
  const lineup = arenaLineup(gameState.data, new Set(gameState.data.rosterIds), (id) => gameState.isWrestlerJailed(id));
  expect(lineup.length).toBeLessThanOrEqual(5);
  expect(new Set(lineup.map((e) => e.wrestlerId)).size).toBe(lineup.length);
  return lineup.map((e) => e.wrestlerId);
}

function meetAgain(): void {
  free(PARTNER);
  expect(arenaIds()).toContain(PARTNER);
  const rematch = gameState.createMatchAgainstWrestler(PARTNER, stableOf(PARTNER), { forcedFormat: '1v1' })!;
  expect(rematch).not.toBeNull();
  expect(rematch.rivals.map((r) => r.id)).toContain(PARTNER);
}

describe('career path: recruit on a revenge promise, break it, be betrayed, meet him again', () => {
  beforeEach(() => {
    memStore.clear();
    gameState.data = createDefaultSave('rocco', 'IRON VANGUARD');
    gameState.data.draftCompleted = true;
    gameState.data.cash = 1000;
    free('rocco');
  });

  it.each(['bail', 'riot'])('keeps the clock running and leaves a jailed rival bookable after %s', (route) => {
    // Do not let a random off-screen booking arrest him again before we get to the arena.
    using _simulation = vi.spyOn(gameState, 'simulateOverworldRivalClash').mockReturnValue('');
    const { targetId } = recruitOnRevenge();
    const d = gameState.data;
    const team = stableOf(targetId);
    const partner = d.wrestlers[PARTNER];
    const others = Object.keys(d.wrestlers).filter((id) => !d.rosterIds.includes(id) && id !== targetId);
    for (const id of others.slice(0, 4)) imprisonWrestler(d, id, 'Brawl');
    imprisonWrestler(d, targetId, 'Brawl');
    expect(gameState.visitableInmateIds().indexOf(targetId)).toBeGreaterThanOrEqual(3);
    expect(gameState.createMatchAgainstWrestler(targetId, team)).toBeNull();
    const visit = gameState.buildRoomEncounter(targetId, null, 'jail', { isJailed: true });
    expect(visit.isLockedStablemate).toBe(false);
    if (route === 'bail') {
      winElsewhere(targetId);
      d.maxRosterSize = d.rosterIds.length;
      const cost = visit.bailCost!;
      d.cash = cost - 1;
      expect(gameState.payBailOnly(targetId).ok).toBe(false);
      expect(gameState.isWrestlerJailed(targetId)).toBe(true);
      d.cash = cost;
      expect(gameState.payBailOnly(targetId).ok).toBe(true);
      expect(d.cash).toBe(0);
      expect(gameState.payBailOnly(targetId).ok).toBe(false);
    } else {
      gameState.applyMatchVictory(gameState.createJailbreakRiot(targetId, visit.isLockedStablemate), METRICS);
    }
    expect(partner.revengePact?.matchesLeft).toBe(2);
    expect(gameState.isWrestlerJailed(targetId)).toBe(false);
    expect(d.rosterIds).not.toContain(targetId);
    expect(stableOf(targetId)).toBe(team);
    expect(arenaIds()).toContain(targetId);
    const match = gameState.createMatchAgainstWrestler(targetId, team, { forcedFormat: '1v1' })!;
    expect(match.rivals.map((r) => r.id)).toEqual([targetId]);
    gameState.applyMatchVictory(match, METRICS);
    expect(partner.revengePact).toBeNull();
    expect(partner.promises.some((p) => p.type === 'revenge')).toBe(false);
    expect(d.pendingDoubleCrossId).toBeNull();
  });

  it('leaves jailed rivals and men already on the map out of fallback slots', () => {
    const d = gameState.data;
    const ids = d.rivalStables.flatMap((s) => s.memberIds);
    expect(arenaLineup(d, new Set(ids.slice(1)), (id) => id === ids[0])).toEqual([]);
  });

  it('puts the man you swore to beat where you can find him', () => {
    const { targetId } = recruitOnRevenge();
    expect(arenaIds()).toContain(targetId);
  });

  it('losing the grudge match: he forms a new stable and you can still find and fight him', () => {
    const { targetId } = recruitOnRevenge();
    const stablesBefore = gameState.data.rivalStables.length;

    const defeat = gameState.applyMatchDefeat(breakThePact(targetId));

    expect(defeat.newRivalStableName).toBeTruthy();
    expect(gameState.data.rosterIds).not.toContain(PARTNER);
    expect(gameState.data.pendingDoubleCrossId).toBeNull();
    expect(gameState.getRankings().length).toBeGreaterThan(stablesBefore);
    expect(getRelationshipReadonly(gameState.data, 'rocco', PARTNER)?.betrayals).toBeGreaterThan(0);
    meetAgain();
  });

  it('winning the grudge match: he leaves and you can still find and fight him', () => {
    const { targetId } = recruitOnRevenge();

    gameState.applyMatchVictory(breakThePact(targetId), METRICS);

    expect(gameState.data.rosterIds).not.toContain(PARTNER);
    expect(gameState.data.pendingDoubleCrossId).toBeNull();
    meetAgain();
  });

  it('finds him again even as a free agent', () => {
    const { targetId } = recruitOnRevenge();
    const match = breakThePact(targetId);
    // Every stable full, so nobody signs him
    for (const s of gameState.data.rivalStables) while (s.memberIds.length < 4) s.memberIds.push(s.memberIds[0]);

    gameState.applyMatchVictory(match, METRICS);

    expect(stableOf(PARTNER)).toBeNull();
    meetAgain();
  });

  it('keeping the promise: beating the named man ends the countdown with no betrayal', () => {
    const { stable, targetId } = recruitOnRevenge();
    winElsewhere(targetId);
    const match = gameState.createMatchAgainstWrestler(targetId, stable.id, { forcedFormat: '1v1' })!;
    gameState.applyMatchVictory(match, METRICS);

    expect(gameState.getWrestler(PARTNER)!.promises).toHaveLength(0);
    winElsewhere(targetId);
    winElsewhere(targetId);
    expect(gameState.data.pendingDoubleCrossId).toBeNull();
    expect(gameState.data.rosterIds).toContain(PARTNER);
  });

  it('the man you swore to beat never offers to join you instead', () => {
    const { targetId } = recruitOnRevenge();
    for (let i = 0; i < 60; i++) {
      expect(gameState.buildRovingAltercation(targetId, stableOf(targetId)).kind).toBe('brawl');
    }
  });
});
