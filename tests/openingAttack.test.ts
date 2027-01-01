import { beforeEach, expect, test, vi } from 'vitest';
const h = vi.hoisted(() => ({
  gym: { gym: true },
  caught: false,
  known: true,
  blocked: false,
  dq: vi.fn(),
  notice: vi.fn(),
  success: vi.fn(),
  caughtDQ: vi.fn(),
}));
vi.mock('../src/systems/gameState', () => ({ gameState: { data: h.gym } }));
vi.mock('../src/systems/matchRules', () => ({ isNoDqMatch: () => false, isBrawl: () => false }));
vi.mock('../src/scenes/battle/unitRules', () => ({
  knownMoves: () =>
    h.known
      ? [
          { id: 'quick_jabs', name: 'Quick Jab', group: 'strike', rules: { stamina: 4 } },
          { id: 'knife_edge_chop', name: 'Knife-Edge Chop', group: 'strike', rules: { stamina: 5 } },
          { id: 'legacy', name: 'Legacy strike', group: 'strike', rules: { stamina: 4 } },
          { id: 'draft', name: 'Draft strike', group: 'strike', rules: { stamina: 4 } },
          { id: 'ground', name: 'Ground attack', group: 'ground', rules: { stamina: 4 } },
          { id: 'low_blow', name: 'Low Blow', group: 'strike', rules: { stamina: 4 } },
        ]
      : [],
  bodyX: () => 20,
}));
vi.mock('../src/data/moveFile/catalogue', () => ({
  matchFiles: {
    get: (id: string) => (id === 'legacy' ? undefined : { status: id === 'draft' ? 'draft' : 'ready' }),
  },
}));
vi.mock('../src/scenes/battle/boutRules', () => ({ whyNotMove: () => (h.blocked ? 'Needs stamina' : null) }));
vi.mock('../src/systems/characterRenderer', () => ({
  whenWrestlerTexturesReady: (_keys: unknown, ready: () => void) => {
    ready();
    return () => {};
  },
}));
vi.mock('../src/systems/audio', () => ({ sound: { playSfx: vi.fn() } }));
vi.mock('../src/scenes/battle/cheating', () => ({ refCatches: () => h.caught, disqualify: h.dq }));
vi.mock('../src/scenes/battle/effects', () => ({ showFloatingText: vi.fn() }));
vi.mock('../src/scenes/battle/actionFeedback', () => ({ showActionNotice: h.notice, clearActionNotice: vi.fn() }));
vi.mock('../src/scenes/battle/openingAcknowledgment', () => ({ startMatch: vi.fn() }));
import {
  openingAttackOffer,
  openingAttackChoices,
  performOpeningAttack,
  startOpeningChoice,
  autoBell,
} from '../src/scenes/battle/openingAttack';
import { settleOpeningCheat, rememberOpeningCheat } from '../src/scenes/battle/openingConduct';
type Bout = Parameters<typeof performOpeningAttack>[0];
const conduct = { recordCheatSuccess: h.success, recordCheatCaughtDQ: h.caughtDQ };
const player = () => ({ spatialContinuity: true, sprite: {}, ko: false, stance: 'up' });
function bout() {
  return {
    match: { format: '1v1' },
    matchToken: {},
    scene: { isActive: () => true },
    phase: 'animating',
    matchStarting: false,
    time: { delayedCall: vi.fn() },
    startTurns: vi.fn(),
    players: [player()],
    rivals: [player()],
    hasRopes: () => true,
    performMove: vi.fn(async (): Promise<boolean | 'no-room'> => true),
    totalOffensiveMoves: 0,
    cheatedInMatch: false,
    emitSnapshot: vi.fn(),
    logText: '',
  };
}
const offer = (b: ReturnType<typeof bout>, id?: string) => openingAttackOffer(b as unknown as Bout, id);
const execute = (b: ReturnType<typeof bout>, id?: string) => performOpeningAttack(b as unknown as Bout, id);
beforeEach(() => {
  vi.clearAllMocks();
  h.gym.gym = true;
  h.known = true;
  h.caught = false;
  h.blocked = false;
  h.dq.mockImplementation(async (b) => {
    b.phase = 'ending';
  });
});
test('one-on-one real native standing and legal ordinary strike required', () => {
  const b = bout();
  expect(offer(b)?.move.id).toBe('quick_jabs');
  expect(offer(b, 'knife_edge_chop')?.move.id).toBe('knife_edge_chop');
  expect(offer(b, 'legacy')).toBeUndefined();
  expect(offer(b, 'draft')).toBeUndefined();
  expect(offer(b, 'ground')).toBeUndefined();
  expect(offer(b, 'low_blow')).toBeUndefined();
  expect(offer(b, 'unknown')).toBeUndefined();
  b.phase = 'intro';
  const entries = openingAttackChoices(b as never);
  expect(entries.map((e) => e.key)).toEqual(['attack:quick_jabs', 'attack:knife_edge_chop']);
  expect(entries.every((e) => e.sub.includes('DQ risk'))).toBe(true);
  b.phase = 'animating';
  h.blocked = true;
  expect(offer(b)).toBeUndefined();
  h.blocked = false;
  b.rivals[0].stance = 'down';
  expect(offer(b)).toBeUndefined();
  b.rivals[0].stance = 'up';
  h.known = false;
  expect(offer(b)).toBeUndefined();
  h.known = true;
  h.gym.gym = false;
  expect(offer(b)).toBeUndefined();
});
test('unseen chosen chop uses normal executor; existing cheat policy settles once, never when abandoned', async () => {
  const b = bout();
  expect(await execute(b, 'knife_edge_chop')).toBe(true);
  expect(b.performMove).toHaveBeenCalledWith(
    b.players[0],
    b.rivals[0],
    expect.objectContaining({ id: 'knife_edge_chop' })
  );
  expect(b.cheatedInMatch).toBe(true);
  expect(b.totalOffensiveMoves).toBe(1);
  expect(h.success).not.toHaveBeenCalled();
  expect(settleOpeningCheat({}, conduct)).toBeUndefined();
  expect(settleOpeningCheat(b.matchToken, conduct)).toBe('escaped');
  rememberOpeningCheat(b.matchToken, 'escaped');
  expect(settleOpeningCheat(b.matchToken, conduct)).toBeUndefined();
  expect(h.success).toHaveBeenCalledTimes(1);
});
test('observed cheap shot invokes ordinary DQ without early conduct award', async () => {
  const b = bout();
  h.caught = true;
  expect(await execute(b)).toBe(true);
  expect(h.dq).toHaveBeenCalledWith(b, b.players[0], true);
  expect(b.phase).toBe('ending');
  expect(h.caughtDQ).not.toHaveBeenCalled();
  expect(settleOpeningCheat(b.matchToken, conduct)).toBe('caught');
  expect(settleOpeningCheat(b.matchToken, conduct)).toBeUndefined();
  expect(h.caughtDQ).toHaveBeenCalledTimes(1);
});
test('no-room refund leaves no DQ or conduct, reopen intro and show notice', async () => {
  const b = bout();
  h.caught = true;
  b.performMove.mockResolvedValue('no-room');
  expect(await execute(b)).toBe(false);
  expect(b.phase).toBe('intro');
  expect(b.totalOffensiveMoves).toBe(0);
  expect(h.notice).toHaveBeenCalled();
  expect(h.dq).not.toHaveBeenCalled();
  expect(settleOpeningCheat(b.matchToken, conduct)).toBeUndefined();
  expect(offer(b, 'quick_jabs')).toBeUndefined();
  expect(offer(b, 'knife_edge_chop')).toBeDefined();
});
test('coach practice cannot access ordinary pre-bell cheating', () => {
  const b = bout();
  b.phase = 'intro';
  Object.assign(b.match, { practice: { challengeId: 'jab' } });
  expect(openingAttackChoices(b as never)).toEqual([]);
  startOpeningChoice(b as never, 'attack:knife_edge_chop');
  expect(b.performMove).not.toHaveBeenCalled();
});
test('a stale booking or bell already starting cannot award conduct', async () => {
  const b = bout();
  const token = b.matchToken;
  b.performMove.mockImplementation(async () => {
    b.matchToken = {};
    return true;
  });
  expect(await execute(b)).toBe(false);
  expect(settleOpeningCheat(token, conduct)).toBeUndefined();
  expect(b.cheatedInMatch).toBe(false);
  b.matchStarting = true;
  expect(await execute(b)).toBe(false);
  expect(b.performMove).toHaveBeenCalledTimes(1);
});

test.each([false, true])('ordinary bell lifecycle after accepted pre-bell attempt (caught=%s)', async (caught) => {
  const b = bout();
  b.phase = 'intro';
  h.caught = caught;
  type Scene = Parameters<typeof startOpeningChoice>[0];
  const scene = b as unknown as Scene;
  startOpeningChoice(scene, 'attack:knife_edge_chop');
  startOpeningChoice(scene, 'attack:quick_jabs'); // second click while animation is in flight
  await vi.waitFor(() => expect(b.phase === 'ending' || b.matchStarting).toBe(true));
  expect(b.performMove).toHaveBeenCalledTimes(1);
  if (caught) {
    expect(b.phase).toBe('ending');
    expect(b.matchStarting).toBe(false);
    expect(b.time.delayedCall).not.toHaveBeenCalled();
  } else {
    expect(b.matchStarting).toBe(true);
    expect(b.time.delayedCall).toHaveBeenCalledTimes(1);
    const start = b.time.delayedCall.mock.calls[0][1] as () => void;
    start();
    expect(b.startTurns).toHaveBeenCalledTimes(1);
    expect(b.matchStarting).toBe(false);
  }
});

test('practice excludes pre-bell attack and waits for an explicit start', () => {
  const b = bout();
  b.phase = 'intro';
  Object.assign(b.match, { practice: { challengeId: 'jab_and_move', interval: 0 } });
  const scene = b as unknown as Parameters<typeof startOpeningChoice>[0];
  expect(offer(b)).toBeUndefined();
  autoBell(scene);
  expect(b.time.delayedCall).not.toHaveBeenCalled();
  startOpeningChoice(scene, 'attack');
  expect(b.performMove).not.toHaveBeenCalled();
});

test('ordinary gym choices wait for the player; only legacy bouts retain the automatic bell', () => {
  const b = bout();
  b.phase = 'intro';
  const scene = b as unknown as Parameters<typeof startOpeningChoice>[0];
  autoBell(scene);
  expect(b.time.delayedCall).not.toHaveBeenCalled();
  h.gym.gym = false;
  autoBell(scene);
  expect(b.time.delayedCall).toHaveBeenCalledWith(3200, expect.any(Function));
});
