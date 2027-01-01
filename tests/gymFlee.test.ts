import { gymLadder } from '../src/systems/gymLadder';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { matchFiles } from '../src/data/moveFile/catalogue';
import { readMove } from '../src/data/moveFile/check';
vi.mock('phaser', () => ({ default: {} }));
vi.mock('../src/scenes/battle/effects', () => ({ showFloatingText: vi.fn(), say: vi.fn(), mouthOff: vi.fn() }));
vi.mock('../src/systems/audio', () => ({ sound: { playSfx: vi.fn() } }));
import { gameState } from '../src/systems/gameState';
import { makeGymCareer } from '../src/systems/state/firstGym';
import { FIRST_GYM_STARTERS } from '../src/data/firstGym';
import { WRESTLER_TEMPLATES } from '../src/data/roster';
import { canFleeMatch } from '../src/scenes/battle/boutRules';
import { flee } from '../src/scenes/battle/basicTurns';
import { getMenu } from '../src/scenes/battle/menu';
import { doMenu } from '../src/scenes/battle/actions';
import type { MatchDef } from '../src/types';
import type { MenuEntry } from '../src/scenes/battle/types';

beforeEach(() => {
  const chosen = structuredClone(WRESTLER_TEMPLATES.rocco);
  [chosen.appearance.model, chosen.name] = FIRST_GYM_STARTERS[0];
  gameState.data = makeGymCareer(chosen, 'Escape audit');
});
afterEach(() => vi.restoreAllMocks());

function bookedMatch() {
  const s = gameState.data.rivalStables.find((r) => r.id === gymLadder(gameState.data).next?.stable)!;
  const match = gameState.createMatchAgainstWrestler(s.memberIds[0], s.id, { forcedFormat: '1v1' });
  if (!match) throw Error('actual ordinary booking failed');
  return match;
}
function realMenuFor(match: MatchDef) {
  const common = {
    ko: false,
    stance: 'up',
    sta: 90,
    maxSta: 90,
    hp: 100,
    maxHp: 100,
    momentum: 20,
    injury: null,
    climbing: false,
    activeSlot: 0,
    onApron: false,
    moves: [],
    styles: ['Strong Style'],
    homeX: 100,
    homeY: 100,
    visibleHeight: 100,
  };
  const u = { ...common, uid: 'player', team: 'player', templateId: gameState.data.rosterIds[0], name: 'Kojiro' };
  const t = { ...common, uid: 'rival', team: 'rival', templateId: match.rivals[0].id, name: 'Tane' };
  const bout = {
    match,
    activeUnitUid: u.uid,
    phase: 'player_menu',
    players: [u],
    rivals: [t],
    outside: new Set(),
    hold: null,
    knuckles: new Set(),
    blind: null,
    turnQueue: [],
    floorProps: [],
    splats: [],
    hasRopes: () => !match.areaMatchType,
    isWeaponLegalInMatch: () => false,
    canFleeMatch: () => canFleeMatch({ match }),
    getUnit: (id: string) => (id === u.uid ? u : t),
    getMenu: (id: string): MenuEntry[] => Reflect.apply(getMenu, undefined, [bout, id]),
    returnToDojo: vi.fn(),
    emitSnapshot: vi.fn(),
    time: { delayedCall: vi.fn((_ms: number, cb: () => void) => cb()) },
  };
  return { bout, u, t, options: () => bout.getMenu(t.uid) };
}

test('actual first-gym sanctioned booking no longer offers or dispatches incidental flee', () => {
  const match = bookedMatch();
  expect(match.id.startsWith('roving_')).toBe(true);
  expect(match.format).toBe('1v1');
  const { bout, u, t, options } = realMenuFor(match);
  const before = structuredClone(gameState.data);
  expect(options().some((entry) => entry.key === 'move:quick_jabs' && !entry.locked)).toBe(true);
  expect(options().find((entry) => entry.key === 'flee')).toBeUndefined();
  // A stale visible button from a prior snapshot revalidates against the real current menu.
  Reflect.apply(doMenu, undefined, [bout, 'flee', t.uid]);
  // Even a direct call to the underlying manoeuvre cannot silently return without settlement.
  Reflect.apply(flee, undefined, [bout, u]);
  expect(bout.returnToDojo).not.toHaveBeenCalled();
  expect(bout.time.delayedCall).not.toHaveBeenCalled();
  expect(bout.emitSnapshot).not.toHaveBeenCalled();
  expect(bout.phase).toBe('player_menu');
  expect(gameState.data).toEqual(before);
});

test('genuine non-gym roving and street encounters retain their existing free escape', () => {
  gameState.data.gym = false;
  const roving = bookedMatch();
  const street = gameState.createAreaMatch('street_fight', roving.rivals[0].id);
  for (const match of [roving, street]) {
    const { bout, t, options } = realMenuFor(match);
    expect(canFleeMatch({ match })).toBe(true);
    expect(options().find((entry) => entry.key === 'flee')?.locked).toBeUndefined();
    expect(options().some((entry) => entry.key === 'flee')).toBe(true);
    const before = structuredClone(gameState.data);
    Reflect.apply(doMenu, undefined, [bout, 'flee', t.uid]);
    expect(bout.returnToDojo).toHaveBeenCalledOnce();
    expect(gameState.data).toEqual(before);
  }
});

test('protected non-gym championship and gauntlet bookings still refuse accidental flee', () => {
  gameState.data.gym = false;
  const match = bookedMatch();
  expect(canFleeMatch({ match: { ...match, isChampionship: true } })).toBe(false);
  expect(canFleeMatch({ match: { ...match, isGauntlet: true } })).toBe(false);
});

test('a ready Low Blow only appears as the dedicated cheating action in the real match menu', async () => {
  const parsed = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!parsed.ok) throw Error(parsed.problems.join('; '));
  const ready = { ...parsed.move, id: 'low_blow', name: 'Low Blow', status: 'ready', category: 'strike' };
  expect(matchFiles.put(ready).ok).toBe(true);
  const { bout, u, t, options } = realMenuFor(bookedMatch());
  const attempt = vi.fn().mockResolvedValue(false);
  const finishTurn = vi.fn();
  Object.assign(bout, { performMove: attempt, finishTurn, totalOffensiveMoves: 0 });
  const recordCheat = vi
    .spyOn(gameState, 'recordCheatSuccess')
    .mockReturnValue({ leveledUp: false, newLevel: 0, popLost: 0 });
  vi.spyOn(Math, 'random').mockReturnValue(1);
  try {
    expect(options().some((entry) => entry.key === 'move:low_blow')).toBe(false);
    expect(options().filter((entry) => entry.key === 'cheat_strike' && !entry.locked)).toHaveLength(1);
    Reflect.apply(doMenu, undefined, [bout, 'move:low_blow', t.uid]);
    expect(attempt).not.toHaveBeenCalled();
    expect(bout.phase).toBe('player_menu');
    Reflect.apply(doMenu, undefined, [bout, 'cheat_strike', t.uid]);
    await vi.waitFor(() => expect(finishTurn).toHaveBeenCalledWith(u));
    expect(attempt).toHaveBeenCalledOnce();
    expect(recordCheat).toHaveBeenCalledOnce();
  } finally {
    matchFiles.remove(ready.id);
  }
});
