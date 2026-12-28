import { beforeEach, describe, expect, it, vi } from 'vitest';

/** What the browser keeps between visits. Survives the module reset that stands in for a reload. */
const store = new Map<string, string>();
const localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => store.set(k, v),
  removeItem: (k: string) => store.delete(k),
};
Object.assign(globalThis, { localStorage, window: { localStorage } });

// Load the game once before any test. A file's first load compiles every module, which on a busy
// machine takes most of a test's 5 seconds; here it is not on any test's clock. loadGame() still
// starts each game fresh.
await import('../src/systems/gameState');
await import('../src/systems/titleShot');

async function loadGame() {
  vi.resetModules();
  const { gameState } = await import('../src/systems/gameState');
  const { titleShotLines } = await import('../src/systems/titleShot');
  return { gameState, titleShotLines };
}

async function newCareer() {
  const game = await loadGame();
  await game.gameState.startDraftedGame('rocco', 'BELT TESTERS');
  return game;
}

/** The save is written without being awaited, so the page is given a moment before it closes. */
async function reload() {
  await new Promise((done) => setTimeout(done, 0));
  const game = await loadGame();
  expect(await game.gameState.hydrate()).toBe(true);
  return game;
}

beforeEach(() => store.clear());

describe('singles title shot', () => {
  it('says how far along both routes are', async () => {
    const { gameState, titleShotLines } = await newCareer();
    gameState.data.popularity = 20;
    gameState.data.cash = 110;
    expect(titleShotLines(gameState.data, 'singles')).toEqual([
      'Free shot at 35 popularity: you have 20, 15 to go.',
      'Or bribe the promoter $200: you have $110, $90 short.',
    ]);
  });

  it('says what books the shot when popularity is already enough, and a win then books it', async () => {
    const { gameState, titleShotLines } = await newCareer();
    gameState.data.popularity = 109;
    gameState.data.cash = 211;
    expect(titleShotLines(gameState.data, 'singles')).toEqual([
      'You have the popularity. Win a match to book the shot.',
      'Or bribe the promoter $200: you have $211.',
    ]);

    const match = gameState.createSteelCageMatch()!;
    gameState.applyMatchVictory(match, { totalTurns: 6, totalMoves: 6, crowdHype: 50, remainingHpRatio: 0.5 });
    expect(titleShotLines(gameState.data, 'singles')).toEqual(['Shot earned with popularity (35 reached).']);
  });

  it('unlocks with popularity and stays unlocked after a reload', async () => {
    const { gameState } = await newCareer();
    gameState.data.popularity = 34;
    expect(gameState.signForGuard()).toBe(true);
    expect(gameState.data.titleShots.singles).toBe(true);

    const after = await reload();
    expect(after.gameState.data.titleShots.singles).toBe(true);
    expect(after.titleShotLines(after.gameState.data, 'singles')).toEqual(['Shot earned with popularity (35 reached).']);
  });

  it('unlocks with a bribe and stays unlocked after a reload', async () => {
    const { gameState } = await newCareer();
    gameState.data.cash = 250;
    expect(gameState.bribePromoterForTitleShot('singles').ok).toBe(true);

    const after = await reload();
    expect(after.gameState.data.cash).toBe(50);
    expect(after.gameState.data.titleShots.singles).toBe(true);
    expect(after.titleShotLines(after.gameState.data, 'singles')).toEqual(['Shot bought from the promoter for $200.']);
    expect(after.gameState.createTitleMatch('singles')).not.toBeNull();
  });

  it('keeps the new champion after a reload', async () => {
    const { gameState } = await newCareer();
    gameState.data.cash = 250;
    gameState.bribePromoterForTitleShot('singles');
    const match = gameState.createTitleMatch('singles')!;
    gameState.applyMatchVictory(match, {
      totalTurns: 5,
      totalMoves: 5,
      crowdHype: 50,
      remainingHpRatio: 0.5,
      participatedIds: ['rocco'],
    });

    const after = await reload();
    expect(after.gameState.data.titles.singles).toBe(true);
    expect(after.gameState.getTitleHolder('singles').isPlayer).toBe(true);
    expect(after.gameState.getTitleHolder('singles').holderIds).toEqual(['rocco']);
    expect(after.gameState.data.titleShots.singles).toBe(false);
    expect(after.gameState.data.titleShotRoutes.singles).toBeUndefined();
  });
});
