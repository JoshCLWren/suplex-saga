import { expect, test, vi } from 'vitest';
import { requestsIndiePlaytest } from '../src/systems/devPlaytest';
import { prepareIndiePlaytest } from '../src/systems/devIndieFixture';
import { GameStateManager } from '../src/systems/gameState';
test('exact local dev request only', () => {
  expect(requestsIndiePlaytest(true, new URL('http://127.0.0.1:8000/?playtest=indie'))).toBe(true);
  expect(requestsIndiePlaytest(false, new URL('http://127.0.0.1:8000/?playtest=indie'))).toBe(false);
  expect(requestsIndiePlaytest(true, new URL('https://suplex-saga.vercel.app/?playtest=indie'))).toBe(false);
  expect(requestsIndiePlaytest(true, new URL('http://127.0.0.1:8000/'))).toBe(false);
});
test('fixed canonical fresh career goes straight to real indie singles', () => {
  const gs = new GameStateManager();
  vi.spyOn(gs, 'saveNow').mockResolvedValue();
  const match = prepareIndiePlaytest(gs);
  expect(match).toMatchObject({ roadDebut: true, venueName: 'Smoky Indie Hall', format: '1v1' });
  expect(match.rivals[0].name).toBe('Darnell Broadus');
  expect(gs.data.hero?.name).toBe('Kojiro Sakamoto');
  expect(gs.data.wins).toBe(0);
});
