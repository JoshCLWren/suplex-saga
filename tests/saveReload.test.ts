import { beforeEach, describe, expect, it, vi } from 'vitest';

/** What the browser keeps between visits. Survives the module reset that stands in for a reload. */
const store = new Map<string, string>();
const localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => store.set(k, v),
  removeItem: (k: string) => store.delete(k),
  clear: () => store.clear(),
};
Object.assign(globalThis, { localStorage, window: { localStorage } });

// Load the game once before any test. A file's first load compiles every module, which on a busy
// machine takes most of a test's 5 seconds; here it is not on any test's clock. loadGame() still
// starts each game fresh.
await import('../src/systems/gameState');
await import('../src/data/roster');
await import('../src/systems/championships');

const SAVE_KEY = 'suplex_saga_save_v2';

/** A new page: every module, and the wrestler templates the game edits in place, starts over. */
async function loadGame() {
  vi.resetModules();
  const { gameState } = await import('../src/systems/gameState');
  const roster = await import('../src/data/roster');
  const championships = await import('../src/systems/championships');
  return { gameState, roster, championships };
}

const asSaved = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

async function midCareer() {
  const { gameState, roster, championships } = await loadGame();

  // The new-game screen writes the player's wrestler over a template before starting.
  const hero = roster.shuffleWrestlerTemplate('rocco', 'Powerhouse');
  hero.name = 'Test Hero';
  hero.appearance = { ...hero.appearance, primaryColor: '#123456' };
  hero.accentColor = '#123456';
  roster.WRESTLER_TEMPLATES.rocco = hero;
  await gameState.startDraftedGame('rocco', 'SAVE TESTERS');

  const data = gameState.data;
  const [rival] = data.rivalStables;
  const mate = data.dojoScoutIds[0];
  data.rosterIds.push(mate);
  data.dojoScoutIds = data.dojoScoutIds.slice(1);
  data.wrestlers[mate].stableId = 'player';

  data.cash = 777;
  data.wins = 9;
  data.losses = 3;
  data.popularity = 48;
  data.totalWorldMatches = 14;
  data.currentRoom = 'arena';
  data.playerPos = { x: 210, y: 333 };
  data.completedMatches = ['match_one', 'match_two'];

  gameState.addPromiseToWrestler(mate, {
    type: 'revenge',
    targetStableId: rival.id,
    targetStableName: rival.name,
    targetWrestlerId: rival.memberIds[0],
    targetWrestlerName: roster.WRESTLER_TEMPLATES[rival.memberIds[0]].name,
    reason: 'He cost me a match.',
    criteriaText: 'Beat him.',
    matchesLeft: 2,
    failureConsequence: 'He turns on you.',
  });

  data.pendingDoubleCrossId = mate;
  data.pendingBetrayalReason = 'broken promise';
  data.wrestlers[mate].loyalty = 12;

  championships.awardChampionship(data, 'singles', ['rocco'], data.stableName, 'Arena', 'Beat the champion');

  data.wrestlers.rocco.neckInjury = true;
  data.wrestlers[mate].injuries = ['sore_shoulder'];

  gameState.saveCustomAppearance(mate, { ...roster.WRESTLER_TEMPLATES[mate].appearance, primaryColor: '#abcdef' });
  await gameState.saveNow();

  return { before: asSaved(data), mate, hero: asSaved(hero) };
}

describe('a mid-career save survives a reload', () => {
  beforeEach(() => store.clear());

  it('brings back everything that was saved', async () => {
    const { before } = await midCareer();
    const { gameState } = await loadGame();

    expect(await gameState.hydrate()).toBe(true);
    expect(asSaved(gameState.data)).toEqual(before);
  });

  it('brings back the wrestler, the promise, the betrayal, the title and the injury', async () => {
    const { mate, hero } = await midCareer();
    const { gameState, roster, championships } = await loadGame();
    await gameState.hydrate();
    const data = gameState.data;

    expect(roster.WRESTLER_TEMPLATES.rocco.name).toBe('Test Hero');
    expect(roster.WRESTLER_TEMPLATES.rocco.appearance).toEqual(hero.appearance);
    expect(roster.WRESTLER_TEMPLATES[mate].appearance.primaryColor).toBe('#abcdef');
    expect(data.wrestlers[mate].promises.map((p) => p.type)).toContain('revenge');
    expect(data.pendingDoubleCrossId).toBe(mate);
    expect(data.pendingBetrayalReason).toBe('broken promise');
    expect(championships.isWrestlerBeltHolder(data, 'rocco')).toBe(true);
    expect(data.championships.singles.holderIds).toEqual(['rocco']);
    expect(data.titles.singles).toBe(true);
    expect(data.wrestlers.rocco.neckInjury).toBe(true);
    expect(data.wrestlers[mate].injuries).toEqual(['sore_shoulder']);
  });

  it('survives a second reload unchanged', async () => {
    await midCareer();
    const first = await loadGame();
    await first.gameState.hydrate();
    await first.gameState.saveNow();
    const saved = store.get(SAVE_KEY);

    const second = await loadGame();
    await second.gameState.hydrate();
    await second.gameState.saveNow();
    expect(store.get(SAVE_KEY)).toBe(saved);
  });
});

describe('an old save without the newer fields', () => {
  /**
   * The shape of the first save format: no created hero, belts, relationships or guard, and wrestlers that
   * kept no record, popularity, alignment, injuries or promises of their own.
   */
  const oldWrestler = (id: string, level: number) => ({
    id,
    level,
    xp: 12,
    hp: 90,
    maxHp: 120,
    sta: 60,
    maxSta: 80,
    strike: 20,
    grapple: 22,
    def: 14,
    spd: 13,
    bonusStrike: 1,
    bonusGrapple: 0,
    bonusSta: 0,
    bonusHp: 5,
    neckInjury: id === 'kaito',
    loyalty: 70,
  });
  const oldSave = {
    schemaVersion: 3,
    stableName: 'OLD GUARD',
    rosterIds: ['troy', 'kaito'],
    wrestlers: { troy: oldWrestler('troy', 4), kaito: oldWrestler('kaito', 2) },
    cash: 250,
    wins: 4,
    losses: 1,
    popularity: 37,
    faceMeter: 25,
    heelMeter: 8,
    ruleBreakerXp: 30,
    ruleBreakerLevel: 1,
    titles: { singles: true, tag: false, trios: false },
    inJail: true,
    jailSentence: { wrestlerId: 'troy', remainingSeconds: 90, totalSeconds: 180, offenseNumber: 1 },
  };

  beforeEach(() => store.clear());

  async function loadOldSave() {
    store.set(SAVE_KEY, JSON.stringify(oldSave));
    const game = await loadGame();
    expect(await game.gameState.hydrate()).toBe(true);
    return game;
  }

  it('keeps its own progress and gets working defaults for the rest', async () => {
    const { gameState, championships } = await loadOldSave();
    const data = gameState.data;

    expect(data).toMatchObject({ stableName: 'OLD GUARD', cash: 250, wins: 4, losses: 1, popularity: 37 });
    expect(data.draftCompleted).toBe(true);
    expect(data.hero).toBeNull();
    expect(data.guard).toEqual({ signed: false, insulted: false });
    expect(data.relationships).toEqual({});
    expect(data.wrestlers.troy).toMatchObject({
      level: 4,
      xp: 12,
      maxHp: 120,
      stableId: 'player',
      injuries: [],
      promises: [],
    });
    expect(data.wrestlers.kaito).toMatchObject({ level: 2, neckInjury: true, stableId: 'player' });
    expect(championships.isWrestlerBeltHolder(data, 'troy')).toBe(true);
    expect(data.championships.singles.holderIds).toEqual(['troy']);
  });

  it('gives your wrestler the record, standing and jail time the save kept for you', async () => {
    const { gameState } = await loadOldSave();

    expect(gameState.data.wrestlers.troy).toMatchObject({
      wins: 4,
      losses: 1,
      popularity: 37,
      faceMeter: 25,
      heelMeter: 8,
      ruleBreakerXp: 30,
      ruleBreakerLevel: 1,
      criminalRecord: { inJail: true, sentence: oldSave.jailSentence },
      currentLocation: 'jail',
    });
    // Your stablemate does not inherit any of it.
    expect(gameState.data.wrestlers.kaito).toMatchObject({ wins: 0, losses: 0, popularity: 10, faceMeter: 0 });
    expect(gameState.isWrestlerJailed('kaito')).toBe(false);
  });

  it('never jails or scouts your own men, whoever the fresh lists pick', async () => {
    const { gameState } = await loadOldSave();
    // The lists an old save lacks are drawn at random, so one load would prove little.
    for (let i = 0; i < 300; i++) {
      await gameState.hydrate();
      for (const id of oldSave.rosterIds) {
        expect(gameState.data.jailedWrestlerIds).not.toContain(id);
        expect(gameState.data.dojoScoutIds).not.toContain(id);
      }
    }
  });
});

describe('the new gym-only career', () => {
  beforeEach(() => store.clear());

  it('records ordered results and keeps the next gym opponent bookable while preserving held Esteban', async () => {
    const { gameState, roster } = await loadGame();
    const hero = roster.WRESTLER_TEMPLATES.rocco;
    hero.appearance.model = 'kojiro-sakamoto';
    await gameState.startGymCareer(hero.id, 'Repeated Gym');
    const { gymLadder } = await import('../src/systems/gymLadder');
    const rival = gameState.data.rivalStables.find((r) => r.id === gymLadder(gameState.data).next?.stable)!;
    const id = rival.memberIds[0];
    const initialRivals = structuredClone(gameState.data.rivalStables.map((s) => s.memberIds));
    const heldId = initialRivals
      .flat()
      .find((id) => roster.WRESTLER_TEMPLATES[id].appearance.model === 'esteban-cienfuegos');
    if (!heldId) throw Error('Missing held opponent record');
    gameState.data.wrestlers[heldId].wins = 7;
    const initialCash = gameState.data.cash;
    const book = () => {
      const next = gymLadder(gameState.data).next!;
      const match = gameState.createMatchAgainstWrestler(next.id, next.stable, { forcedFormat: '1v1' });
      if (!match) throw Error('Curated opponent could not be booked');
      return match;
    };
    const priorLosses = gameState.data.wrestlers[id].losses;
    const match = book();
    const reward = gameState.applyMatchVictory(match, {
      totalTurns: 4,
      totalMoves: 3,
      crowdHype: 25,
      remainingHpRatio: 0.7,
    });
    expect(reward.cashEarned).toBeGreaterThan(0);
    expect(gameState.data.cash).toBeGreaterThan(initialCash);
    expect(gameState.data.wrestlers[id].losses).toBe(priorLosses + 1);
    expect(gameState.data.wins).toBe(1);
    const second = gymLadder(gameState.data).next!;
    const priorWins = gameState.data.wrestlers[second.id].wins;
    gameState.applyMatchDefeat(book());
    expect(gameState.data.wrestlers[second.id].wins).toBe(priorWins + 1);
    expect(gameState.data.losses).toBe(1);
    expect(gameState.data.rivalStables.map((s) => s.memberIds)).toEqual(initialRivals);
    expect(gameState.data.jailedWrestlerIds).toEqual([]);
    await gameState.saveNow();
    const next = await loadGame();
    expect(await next.gameState.hydrateGym()).toBe(true);
    expect(next.gameState.data.wins).toBe(1);
    expect(next.gameState.data.losses).toBe(1);
    expect(next.gameState.data.rivalStables.map((s) => s.memberIds)).toEqual(initialRivals);
    expect(next.gameState.data.wrestlers[heldId].wins).toBe(7);
    const { isGymBookableModel } = await import('../src/data/firstGym');
    const { gymLadder: loadedLadder } = await import('../src/systems/gymLadder');
    expect(loadedLadder(next.gameState.data).next?.id).toBe(second.id);
    for (const stable of next.gameState.data.rivalStables) {
      const opponent = stable.memberIds[0];
      expect(next.gameState.isWrestlerJailed(opponent)).toBe(false);
      const booking = next.gameState.createMatchAgainstWrestler(opponent, stable.id, { forcedFormat: '1v1' });
      if (!isGymBookableModel(next.roster.WRESTLER_TEMPLATES[opponent].appearance.model)) {
        expect(booking).toBeNull();
        expect(next.gameState.lastBookingError).toContain('not yet ready');
      } else if (opponent === second.id) expect(booking?.rivals[0].id).toBe(opponent);
      else expect(booking).toBeNull();
    }
  });

  it('persists gym champion completion across reload and a failed rematch, without awarding a new belt', async () => {
    const { gameState, roster } = await loadGame();
    const hero = roster.WRESTLER_TEMPLATES.rocco;
    hero.appearance.model = 'kojiro-sakamoto';
    await gameState.startGymCareer(hero.id, 'Gym Completion');
    const { gymLadder } = await import('../src/systems/gymLadder');
    const metrics = { totalTurns: 4, totalMoves: 3, crowdHype: 25, remainingHpRatio: 0.7 };
    let receipts = 0;
    const count = gymLadder(gameState.data).challengers.length;
    for (let i = 0; i < count; i++) {
      const challenger = gymLadder(gameState.data).next!;
      const match = gameState.createMatchAgainstWrestler(challenger.id, challenger.stable, { forcedFormat: '1v1' });
      if (!match) throw Error('Missing legal challenger');
      if (gameState.applyMatchVictory(match, metrics).gymChapterCompleted) receipts += 1;
    }
    expect(receipts).toBe(1);
    const final = gymLadder(gameState.data).champion!;
    expect(gameState.getTitleHolder('singles').holderIds).toEqual([]);
    await gameState.saveNow();
    const reloaded = await loadGame();
    expect(await reloaded.gameState.hydrateGym()).toBe(true);
    const { gymLadder: hydratedLadder } = await import('../src/systems/gymLadder');
    expect(hydratedLadder(reloaded.gameState.data).complete).toBe(true);
    expect(hydratedLadder(reloaded.gameState.data).next?.id).toBe(final.id);
    expect(reloaded.gameState.getNextObjectiveText()).toContain('Chapter 1 complete');
    const rematch = reloaded.gameState.createMatchAgainstWrestler(final.id, final.stable, { forcedFormat: '1v1' });
    if (!rematch) throw Error('Champion rematch cannot be booked');
    reloaded.gameState.applyMatchDefeat(rematch);
    expect(hydratedLadder(reloaded.gameState.data).complete).toBe(true);
    await reloaded.gameState.saveNow();
    const finalReload = await loadGame();
    expect(await finalReload.gameState.hydrateGym()).toBe(true);
    const { gymLadder: finalLadder } = await import('../src/systems/gymLadder');
    expect(finalLadder(finalReload.gameState.data).complete).toBe(true);
    expect(finalLadder(finalReload.gameState.data).next?.id).toBe(final.id);
  });

  it('keeps the old world save untouched and reloads only the curated source-quality identities and earned progress', async () => {
    store.set(SAVE_KEY, '{"oldWorld":"untouched"}');
    const first = await loadGame();
    expect(await first.gameState.hydrateGym()).toBe(false);
    const hero = first.roster.WRESTLER_TEMPLATES.rocco;
    hero.name = 'Gym Hero';
    hero.appearance.model = 'kojiro-sakamoto';
    await first.gameState.startGymCareer(hero.id, 'Gym Test');
    first.gameState.data.wins = 2;
    first.gameState.data.cash = 360;
    await first.gameState.saveNow();
    expect(store.get(SAVE_KEY)).toBe('{"oldWorld":"untouched"}');
    const second = await loadGame();
    expect(await second.gameState.hydrateGym()).toBe(true);
    expect(second.gameState.data.cast).toEqual([
      'kojiro-sakamoto',
      'tane-whakatau',
      'esteban-cienfuegos',
      'lazaro-echevarria',
      'donato-trevino',
      'darnell-broadus',
      'gareth-pembridge',
      'somsak-phumiphat',
      'kerem-ozturk',
      'preecha-rattanakul',
      'haoran-deng',
    ]);
    expect(second.gameState.data.wins).toBe(2);
    expect(second.gameState.data.cash).toBe(360);
    expect(Object.keys(second.gameState.data.wrestlers)).toHaveLength(11);
    expect(second.roster.WRESTLER_TEMPLATES.rocco.appearance.model).toBe('kojiro-sakamoto');
    expect(second.roster.WRESTLER_TEMPLATES.rocco.name).toBe('Kojiro Sakamoto');
    expect(second.gameState.data.hero?.styles).toEqual(['Strong Style', 'Showman']);
    expect(store.get(SAVE_KEY)).toBe('{"oldWorld":"untouched"}');
  });
});
