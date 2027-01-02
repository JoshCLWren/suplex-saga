import { gymLadder } from '../src/systems/gymLadder';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
const { loadMen, model, selectGymPair } = vi.hoisted(() => ({
  loadMen: vi.fn(),
  model: vi.fn(),
  selectGymPair: vi.fn(),
}));
vi.mock('../src/scenes/three/models', () => ({ loadMen }));
import { gameState } from '../src/systems/gameState';
import { makeGymCareer } from '../src/systems/state/firstGym';
import { FIRST_GYM_STARTERS } from '../src/data/firstGym';
import { gymCoachProfile, GYM_COACH_MODEL } from '../src/data/gymProfiles';
import { WRESTLER_TEMPLATES } from '../src/data/roster';
import { bookedGymModelIds, warmBookedGymModels } from '../src/scenes/battle/bookedModels';
import { preloadMatchExtras } from '../src/scenes/battle/matchExtras';

beforeEach(() => {
  const chosen = structuredClone(WRESTLER_TEMPLATES.rocco);
  [chosen.appearance.model, chosen.name] = FIRST_GYM_STARTERS[0];
  gameState.data = makeGymCareer(chosen, 'Booked model preload');
  loadMen.mockResolvedValue({ model, selectGymPair });
  model.mockResolvedValue(undefined);
});
afterEach(() => vi.resetAllMocks());
function book() {
  const stable = gameState.data.rivalStables.find((r) => r.id === gymLadder(gameState.data).next?.stable)!;
  const match = gameState.createMatchAgainstWrestler(stable.memberIds[0], stable.id, { forcedFormat: '1v1' });
  if (!match) throw Error('ordinary gym booking was rejected');
  return match;
}

test('valid ordinary booked pair starts both existing model promises concurrently, no unchosen model', async () => {
  const match = book();
  const expected = bookedGymModelIds(gameState, match);
  expect(expected).toEqual(['kojiro-sakamoto', gymLadder(gameState.data).next?.model]);
  let finish: () => void = () => {};
  model.mockReturnValue(
    new Promise<void>((resolve) => {
      finish = resolve;
    })
  );
  const warming = warmBookedGymModels(gameState, match);
  await vi.waitFor(() => expect(model.mock.calls).toEqual(expected.map((id) => [id])));
  expect(loadMen).toHaveBeenCalledOnce();
  expect(selectGymPair).toHaveBeenCalledExactlyOnceWith(expected);
  finish();
  await warming;
});

test('reverse starter booking warms only its actual selected identities in role order', async () => {
  const chosen = structuredClone(WRESTLER_TEMPLATES.rocco);
  [chosen.appearance.model, chosen.name] = FIRST_GYM_STARTERS[1];
  gameState.data = makeGymCareer(chosen, 'Reverse booked models');
  const match = book();
  const expected = ['tane-whakatau', gymLadder(gameState.data).next?.model];
  expect(bookedGymModelIds(gameState, match)).toEqual(expected);
  await warmBookedGymModels(gameState, match);
  expect(model.mock.calls).toEqual(expected.map((id) => [id]));
});

test('unbooked/invalid, non-gym, area and multiple-slot paths never speculatively fetch fighters', async () => {
  const match = book();
  await warmBookedGymModels(gameState, { ...match, rivals: [] });
  await warmBookedGymModels(gameState, { ...match, activeSlots: 2 });
  await warmBookedGymModels(gameState, { ...match, playerSlots: 2 });
  await warmBookedGymModels(gameState, { ...match, areaMatchType: 'supermarket_brawl' });
  await warmBookedGymModels(gameState, { ...match, isGauntlet: true });
  gameState.data.gym = false;
  await warmBookedGymModels(gameState, match);
  expect(loadMen).not.toHaveBeenCalled();
  expect(model).not.toHaveBeenCalled();
  expect(selectGymPair).not.toHaveBeenCalled();
});

test('warming failure is never an unhandled rejection or a replacement readiness gate', async () => {
  const match = book();
  model.mockRejectedValueOnce(Error('one model fetch failed'));
  await expect(warmBookedGymModels(gameState, match)).resolves.toBeUndefined();
  expect(model).toHaveBeenCalledTimes(2);
  loadMen.mockRejectedValueOnce(Error('shared loader failed'));
  await expect(warmBookedGymModels(gameState, match)).resolves.toBeUndefined();
});

test('ordinary ring only keeps Reaper; actual supermarket loads clerk and food with original cell dimensions', () => {
  const exists = vi.fn(() => false);
  const spritesheet = vi.fn();
  const scene = { textures: { exists }, load: { spritesheet } };
  Reflect.apply(preloadMatchExtras, undefined, [scene, {}]);
  expect(spritesheet.mock.calls).toEqual([
    ['reaper', 'assets/sprites/doll/reaper.webp', { frameWidth: 384, frameHeight: 384 }],
  ]);
  spritesheet.mockClear();
  Reflect.apply(preloadMatchExtras, undefined, [scene, { areaMatchType: 'supermarket_brawl' }]);
  expect(spritesheet.mock.calls).toEqual([
    ['reaper', 'assets/sprites/doll/reaper.webp', { frameWidth: 384, frameHeight: 384 }],
    ['clerk_mop', 'assets/sprites/doll/clerk_mop.webp', { frameWidth: 384, frameHeight: 384 }],
    ['food', 'assets/sprites/doll/food.webp', { frameWidth: 192, frameHeight: 192 }],
  ]);
  spritesheet.mockClear();
  exists.mockReturnValue(true);
  Reflect.apply(preloadMatchExtras, undefined, [scene, { areaMatchType: 'supermarket_brawl' }]);
  expect(spritesheet).not.toHaveBeenCalled();
});

test('the fixed non-bookable practice coach uses the same pair warming path only in actual coach practice', async () => {
  const match = book(),
    coach = gymCoachProfile();
  const rivals = [{ ...match.rivals[0], id: coach.id, name: coach.name, appearance: coach.appearance }];
  const ordinary = { ...match, rivals };
  expect(bookedGymModelIds(gameState, ordinary)).toEqual([]);
  const practice = { ...ordinary, practice: { challengeId: 'jab_and_move', interval: 0 } };
  expect(bookedGymModelIds(gameState, practice)).toEqual(['kojiro-sakamoto', GYM_COACH_MODEL]);
  await warmBookedGymModels(gameState, practice);
  expect(selectGymPair).toHaveBeenCalledExactlyOnceWith(['kojiro-sakamoto', GYM_COACH_MODEL]);
  expect(model.mock.calls).toEqual([['kojiro-sakamoto'], [GYM_COACH_MODEL]]);
});
