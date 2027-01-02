import { beforeEach, expect, test, vi } from 'vitest';
vi.mock('phaser', () => ({ default: {} }));
vi.mock('../src/systems/audio', () => ({ sound: { playSfx: vi.fn() } }));
vi.mock('../src/scenes/battle/effects', () => ({ showFloatingText: vi.fn() }));
vi.mock('../src/systems/characterRenderer', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/systems/characterRenderer')>()),
  whenWrestlerTexturesReady: vi.fn(),
}));
const gs = vi.hoisted(() => {
  const data = {
    gym: true,
    cash: 150,
    wins: 1,
    faceMeter: 0,
    heelMeter: 0,
    popularity: 20,
    ruleBreakerXp: 0,
    ruleBreakerLevel: 0,
  };
  return {
    data,
    getMoralityInfo: () => ({ face: data.faceMeter, heel: data.heelMeter }),
    adjustMorality: vi.fn((delta: number) => {
      if (delta > 0) data.faceMeter += delta;
      else data.heelMeter -= delta;
    }),
    recordCheatSuccess: vi.fn(() => {
      data.heelMeter += 6;
      data.popularity -= 6;
      data.ruleBreakerXp += 1;
      return { leveledUp: false, newLevel: 0, popLost: 6 };
    }),
    checkPopularityTitleShots: vi.fn(),
    saveNow: vi.fn(async () => {}),
  };
});
vi.mock('../src/systems/gameState', () => ({ gameState: gs }));
import {
  openPostMatchPhase,
  handlePostMatchChoice,
  postMatchMenu,
  postMatchResult,
} from '../src/scenes/battle/postMatchPhase';
import { matchFiles } from '../src/data/moveFile/catalogue';
import type { BattleUISnapshot } from '../src/scenes/battle/types';
import type { PlayOptions } from '../src/scenes/stage/types';
import stomp from '../moves/stomp.json';
import elbowDrop from '../moves/elbow_drop.json';
import legDrop from '../moves/leg_drop.json';

const result: NonNullable<BattleUISnapshot['result']> = {
  victory: true,
  cashEarned: 120,
  xpEarned: 24,
  levelUps: [],
  isChampionship: false,
  isGauntlet: false,
  finishText: 'A real pin',
};
function fixture() {
  const hero = {
    uid: 'hero',
    team: 'player',
    spatialContinuity: true,
    sprite: { x: 200, y: 300 },
    stance: 'up',
    ko: false,
    sta: 80,
    maxSta: 80,
    momentum: 30,
  };
  const loser = {
    uid: 'loser',
    team: 'rival',
    spatialContinuity: true,
    sprite: { x: 250, y: 300 },
    stance: 'down',
    ko: true,
    hp: 0,
    maxHp: 100,
    sta: 0,
    maxSta: 80,
  };
  const bout = {
    match: { format: '1v1' },
    matchToken: {},
    phase: 'victory',
    scene: { isActive: () => true },
    players: [hero],
    rivals: [loser],
    lastFall: { winner: hero, loser },
    outside: new Set(),
    hasRopes: () => true,
    activeUnitUid: 'hero',
    logText: '',
    stage: {
      prepare: vi.fn(async () => true),
      play: vi.fn(async (o: PlayOptions) => {
        o.onImpact('hit', true, 250, 300);
        return true;
      }),
    },
    emitSnapshot: vi.fn(),
  };
  const celebrate = vi.fn(async () => {});
  return { hero, loser, bout, celebrate, open: () => openPostMatchPhase(bout as never, result, 'VICTORY', celebrate) };
}
beforeEach(() => {
  for (const move of [stomp, elbowDrop, legDrop]) expect(matchFiles.put(move).ok).toBe(true);
  Object.assign(gs.data, {
    gym: true,
    cash: 150,
    wins: 1,
    faceMeter: 0,
    heelMeter: 0,
    popularity: 20,
    ruleBreakerXp: 0,
    ruleBreakerLevel: 0,
  });
  vi.clearAllMocks();
});
test('original purse/win are final; duplicate stomp taps and duplicate native impact charge conduct once', async () => {
  const f = fixture();
  let release!: () => void;
  const tail = new Promise<void>((resolve) => {
    release = resolve;
  });
  f.bout.stage.play.mockImplementation(async (o) => {
    o.onImpact('hit', true, 250, 300);
    o.onImpact('hit', false, 250, 300);
    await tail;
    return true;
  });
  expect(f.open()).toBe(true);
  expect(postMatchMenu(f.bout)?.map((x) => x.key)).toEqual([
    'post_match:celebrate',
    'post_match:leave',
    'post_match:stomp',
    'post_match:elbow_drop',
    'post_match:leg_drop',
  ]);
  expect(postMatchResult(f.bout)).toEqual(result);
  handlePostMatchChoice(f.bout, 'post_match:stomp');
  handlePostMatchChoice(f.bout, 'post_match:stomp');
  await vi.waitFor(() => expect(gs.recordCheatSuccess).toHaveBeenCalledOnce());
  expect(f.bout.stage.play).toHaveBeenCalledOnce();
  expect(f.hero.sta).toBe(76);
  expect(gs.data).toMatchObject({ wins: 1, cash: 150, ruleBreakerXp: 1, heelMeter: 6, popularity: 14 });
  expect(f.loser).toMatchObject({ ko: true, hp: 0, stance: 'down' });
  expect(f.bout.phase).toBe('ending');
  release();
  await vi.waitFor(() => expect(f.bout.phase).toBe('post_match'));
  expect(postMatchResult(f.bout)).toMatchObject({
    ...result,
    postMatchMoment: { kind: 'humiliation', moralityDelta: -6, popDelta: -6, ruleBreakerLevel: 0, postBellAttacks: 1 },
  });
  handlePostMatchChoice(f.bout, 'post_match:leg_drop');
  await vi.waitFor(() => expect(f.bout.phase).toBe('post_match'));
  expect(f.hero.sta).toBe(66);
  expect(f.hero.momentum).toBe(25);
  expect(gs.recordCheatSuccess).toHaveBeenCalledTimes(2);
  expect(f.bout.stage.play).toHaveBeenCalledTimes(2);
  expect(gs.data).toMatchObject({ wins: 1, cash: 150, ruleBreakerXp: 2, heelMeter: 12, popularity: 8 });
  expect(postMatchResult(f.bout)).toMatchObject({
    ...result,
    postMatchMoment: { postBellAttacks: 2, heelDelta: 12, popDelta: -12 },
  });
  handlePostMatchChoice(f.bout, 'post_match:leave');
  await vi.waitFor(() => expect(f.bout.phase).toBe('victory'));
  handlePostMatchChoice(f.bout, 'post_match:stomp');
  expect(gs.recordCheatSuccess).toHaveBeenCalledTimes(2);
  expect(f.open()).toBe(false);
});

test.each(['prepare', 'play'] as const)(
  'refused native %s leaves optional decision accessible with no conduct or stamina charge',
  async (failure) => {
    const f = fixture();
    if (failure === 'prepare') f.bout.stage.prepare.mockResolvedValue(false);
    else f.bout.stage.play.mockResolvedValue(false);
    f.open();
    handlePostMatchChoice(f.bout, 'post_match:stomp');
    await vi.waitFor(() =>
      expect(postMatchMenu(f.bout)?.find((x) => x.key === 'post_match:stomp')?.locked).toContain('Not enough room')
    );
    expect(f.hero.sta).toBe(80);
    expect(gs.recordCheatSuccess).not.toHaveBeenCalled();
    expect(gs.data).toMatchObject({ cash: 150, wins: 1, popularity: 20 });
    handlePostMatchChoice(f.bout, 'post_match:leave');
    await vi.waitFor(() => expect(f.bout.phase).toBe('victory'));
    expect(postMatchResult(f.bout)).toEqual(result);
  }
);

test('a selected victory salute grants only its existing conduct reward; leaving a new booking adds nothing', async () => {
  const f = fixture();
  f.open();
  handlePostMatchChoice(f.bout, 'post_match:celebrate');
  await vi.waitFor(() => expect(f.bout.phase).toBe('victory'));
  expect(f.celebrate).toHaveBeenCalledOnce();
  expect(gs.data).toMatchObject({ cash: 150, wins: 1, faceMeter: 2, popularity: 24, ruleBreakerXp: 0 });
  expect(postMatchResult(f.bout)?.postMatchMoment).toMatchObject({
    kind: 'celebration',
    moralityDelta: 2,
    popDelta: 4,
  });
  f.bout.matchToken = {};
  expect(postMatchResult(f.bout)).toBeUndefined();
  expect(f.open()).toBe(true);
  handlePostMatchChoice(f.bout, 'post_match:leave');
  expect(f.bout.phase).toBe('victory');
  expect(gs.data).toMatchObject({ cash: 150, wins: 1, faceMeter: 2, popularity: 24, ruleBreakerXp: 0 });
});

test('old pending approach cannot strike a newly booked match; unsupported positions cannot offer a fake attack', async () => {
  const f = fixture();
  let allow!: (ok: boolean) => void;
  f.bout.stage.prepare.mockImplementation(
    () =>
      new Promise((resolve) => {
        allow = resolve;
      })
  );
  f.open();
  handlePostMatchChoice(f.bout, 'post_match:stomp');
  f.bout.matchToken = {};
  allow(true);
  await Promise.resolve();
  await Promise.resolve();
  expect(f.bout.stage.play).not.toHaveBeenCalled();
  expect(gs.recordCheatSuccess).not.toHaveBeenCalled();
  const g = fixture();
  g.loser.stance = 'up';
  g.open();
  expect(postMatchMenu(g.bout)?.find((x) => x.key === 'post_match:stomp')?.locked).toContain('grounded');
});

test('coach practice never owns a post-match career conduct choice', () => {
  const f = fixture();
  Object.assign(f.bout.match, { practice: { challengeId: 'jab', interval: 1 } });
  expect(f.open()).toBe(false);
  expect(postMatchMenu(f.bout)).toBeUndefined();
});

test('actual remaining tank alone limits repeated post-bell strikes and leave remains available', async () => {
  const f = fixture();
  f.hero.sta = 4;
  f.open();
  expect(postMatchMenu(f.bout)?.find((x) => x.key === 'post_match:elbow_drop')?.locked).toContain('stamina');
  handlePostMatchChoice(f.bout, 'post_match:elbow_drop');
  expect(f.bout.stage.play).not.toHaveBeenCalled();
  handlePostMatchChoice(f.bout, 'post_match:stomp');
  await vi.waitFor(() => expect(f.bout.phase).toBe('post_match'));
  expect(f.hero.sta).toBe(0);
  expect(
    postMatchMenu(f.bout)
      ?.filter((x) => x.tone === 'dirty')
      .every((x) => x.locked)
  ).toBe(true);
  handlePostMatchChoice(f.bout, 'post_match:stomp');
  expect(f.bout.stage.play).toHaveBeenCalledOnce();
  handlePostMatchChoice(f.bout, 'post_match:leave');
  expect(f.bout.phase).toBe('victory');
  expect(postMatchResult(f.bout)?.postMatchMoment?.postBellAttacks).toBe(1);
});

test('celebrating after an illegal attack adds one salute but never hides or erases the attack conduct', async () => {
  const f = fixture();
  f.open();
  handlePostMatchChoice(f.bout, 'post_match:stomp');
  await vi.waitFor(() => expect(f.bout.phase).toBe('post_match'));
  handlePostMatchChoice(f.bout, 'post_match:celebrate');
  await vi.waitFor(() => expect(f.bout.phase).toBe('victory'));
  expect(postMatchResult(f.bout)?.postMatchMoment).toMatchObject({
    postBellAttacks: 1,
    heelDelta: 6,
    faceDelta: 2,
    popDelta: -2,
  });
  expect(f.celebrate).toHaveBeenCalledOnce();
  handlePostMatchChoice(f.bout, 'post_match:celebrate');
  expect(f.celebrate).toHaveBeenCalledOnce();
  expect(gs.data).toMatchObject({ wins: 1, cash: 150, ruleBreakerXp: 1, heelMeter: 6, faceMeter: 2 });
});
