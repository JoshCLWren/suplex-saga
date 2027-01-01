import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { gameState } from '../src/systems/gameState';
import { gymCareerProfile } from '../src/data/gymProfiles';
import { makeGymCareer, restoreGymCareer } from '../src/systems/state/firstGym';
import { gymLadder } from '../src/systems/gymLadder';
import { startMatch, type OpeningAcknowledgment } from '../src/scenes/battle/openingAcknowledgment';
import { awardOpeningRespect, takeOpeningRespect } from '../src/scenes/battle/openingConduct';
import { HANDSHAKE_FACE } from '../src/systems/state/postMatch';

const callbacks = vi.hoisted(() => {
  const holder: { play?: () => Promise<boolean> } = {};
  return holder;
});
vi.mock('../src/scenes/battle/bell', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/scenes/battle/bell')>()),
  ringBellWhenReady: (_bout: unknown, gesture?: () => Promise<boolean>) => {
    callbacks.play = gesture;
  },
}));

beforeEach(() => {
  callbacks.play = undefined;
  gameState.data = makeGymCareer(gymCareerProfile('kojiro-sakamoto'), 'Handshake test');
  gameState.screen = 'playing';
  vi.spyOn(gameState, 'saveNow').mockResolvedValue();
  vi.spyOn(Math, 'random').mockReturnValue(0.6);
});
afterEach(() => vi.restoreAllMocks());

function attempt(choice?: OpeningAcknowledgment, played = true) {
  const man = { sprite: {}, spatialContinuity: true };
  const bout = {
    match: {},
    matchToken: {},
    scene: { isActive: () => true },
    players: [man],
    rivals: [man],
    stage: { play: vi.fn().mockResolvedValue(played) },
  };
  Reflect.apply(startMatch, undefined, [bout, choice]);
  return bout;
}
function book() {
  const next = gymLadder(gameState.data).next;
  if (!next) throw Error('No challenger');
  const match = gameState.createMatchAgainstWrestler(next.id, next.stable, { forcedFormat: '1v1' });
  if (!match) throw Error('No match');
  return match;
}
const metrics = { totalTurns: 3, totalMoves: 2, crowdHype: 10, remainingHpRatio: 0.8 };

test.each(['victory', 'defeat'])(
  'completed handshake earns exactly the established Face gain on %s, never before settlement',
  async (outcome) => {
    const b = attempt('respect');
    const initialFace = gameState.getMoralityInfo().face;
    expect(await callbacks.play?.()).toBe(true);
    expect(gameState.getMoralityInfo().face).toBe(initialFace);
    expect(gameState.saveNow).not.toHaveBeenCalled();
    const match = book();
    if (outcome === 'victory') gameState.applyMatchVictory(match, metrics);
    else gameState.applyMatchDefeat(match);
    const { face, heel } = gameState.getMoralityInfo();
    const { cash, popularity } = gameState.data;
    expect(takeOpeningRespect(b.matchToken)).toBe(true);
    expect(awardOpeningRespect(gameState)).toBe(HANDSHAKE_FACE);
    expect(takeOpeningRespect(b.matchToken)).toBe(false);
    expect(gameState.getMoralityInfo()).toMatchObject({ face: face + HANDSHAKE_FACE, heel });
    expect(gameState.data).toMatchObject({ cash, popularity });
    const saved = structuredClone(gameState.data);
    expect(restoreGymCareer(saved)).toBe(true);
    expect(saved.faceMeter).toBe(face + HANDSHAKE_FACE);
  }
);

test.each([undefined, 'decline'] as const)('neutral opening %s grants no conduct credit', async (choice) => {
  const b = attempt(choice);
  await callbacks.play?.();
  expect(takeOpeningRespect(b.matchToken)).toBe(false);
  expect(gameState.getMoralityInfo()).toMatchObject({ face: 0, heel: 0 });
  expect(gameState.saveNow).not.toHaveBeenCalled();
});

test('failed animation, canceled scene, and new booking receive no credit', async () => {
  const failed = attempt('respect', false);
  expect(await callbacks.play?.()).toBe(false);
  expect(takeOpeningRespect(failed.matchToken)).toBe(false);
  const stale = attempt('respect');
  const old = stale.matchToken;
  const pending = callbacks.play?.();
  stale.matchToken = {};
  await pending;
  expect(takeOpeningRespect(old)).toBe(false);
  expect(takeOpeningRespect(stale.matchToken)).toBe(false);
  const abandoned = attempt('respect');
  await callbacks.play?.();
  const newBooking = attempt();
  expect(takeOpeningRespect(newBooking.matchToken)).toBe(false);
  expect(gameState.getMoralityInfo().face).toBe(0);
  expect(gameState.saveNow).not.toHaveBeenCalled();
  expect(abandoned.matchToken).not.toBe(newBooking.matchToken);
});

test('post-match celebration cannot repeat the credited handshake, but ordinary matches retain it', () => {
  expect(gameState.rollPostMatchMoment().title).toBe('RESPECTFUL HANDSHAKE!');
  expect(gameState.rollPostMatchMoment(true).title).not.toBe('RESPECTFUL HANDSHAKE!');
});

test('Face receipt uses capped actual gain rather than promising nonexistent points', () => {
  gameState.adjustMorality(99);
  expect(awardOpeningRespect(gameState)).toBe(1);
  expect(awardOpeningRespect(gameState)).toBe(0);
  expect(gameState.getMoralityInfo().face).toBe(100);
});
