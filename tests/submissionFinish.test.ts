import { afterEach, expect, test, vi } from 'vitest';

vi.mock('phaser', () => ({ default: {} }));
vi.mock('../src/scenes/battle/effects', () => ({ showFloatingText: vi.fn(), spawnImpactBurst: vi.fn() }));
vi.mock('../src/scenes/battle/timing', () => ({ wait: vi.fn(async () => {}), walk: vi.fn(async () => {}) }));
vi.mock('../src/systems/audio', () => ({ sound: { playSfx: vi.fn() } }));

import { playSubmissionFinish } from '../src/scenes/battle/submissionFinish';
import { recordFall } from '../src/scenes/battle/falls';
import { showFloatingText, spawnImpactBurst } from '../src/scenes/battle/effects';
import { sound } from '../src/systems/audio';
import { REF } from '../src/data/refereeAsset';
import { POSE } from '../src/systems/paperDoll';

afterEach(() => vi.clearAllMocks());

function fixture() {
  const sprite = {
    x: 141,
    y: 440,
    rotation: 0,
    setAngle: vi.fn().mockReturnThis(),
    setFrame: vi.fn().mockReturnThis(),
    setPosition: vi.fn().mockReturnThis(),
  };
  const loser = {
    name: 'Receiver',
    team: 'player',
    visibleHeight: 120,
    homeX: 100,
    homeY: 460,
    sprite,
    hp: 0,
    ko: false,
    down: true,
    stance: 'down',
    lieFace: 'up',
    activeSlot: 0,
  };
  const winner = { name: 'Holder', team: 'rival', ko: false };
  const bout = {
    match: {},
    hold: null,
    players: [loser],
    rivals: [winner],
    outside: new Set<string>(),
    stage: { focus: vi.fn(), refereeShows: vi.fn() },
    cameras: { main: { shake: vi.fn() } },
  };
  return { bout, loser, winner, sprite };
}

test('a technical submission records the actual fall, outCold and referee stoppage without any tap animation or reposition', async () => {
  const { bout, loser, winner, sprite } = fixture();
  Reflect.apply(recordFall, undefined, [bout, 'rival', loser, 'Holder made Receiver pass out', 'passout', winner]);
  expect(loser).toMatchObject({ hp: 0, ko: true, outCold: true, down: false, stance: 'down', activeSlot: -1 });
  expect(Reflect.get(bout, 'fallWonBy')).toBe('rival');
  expect(Reflect.get(bout, 'lastFall')).toMatchObject({ kind: 'passout', loser, winner });
  expect(sprite.setFrame).toHaveBeenCalledExactlyOnceWith(POSE.FLAT);
  sprite.setFrame.mockClear();
  await Reflect.apply(playSubmissionFinish, undefined, [bout, Reflect.get(bout, 'lastFall')]);
  expect(bout.stage.refereeShows).toHaveBeenCalledExactlyOnceWith(REF.WAVE);
  expect(sprite.setFrame).not.toHaveBeenCalled();
  expect(sprite.setPosition).not.toHaveBeenCalled();
  expect(bout.cameras.main.shake).not.toHaveBeenCalled();
  expect(showFloatingText).toHaveBeenCalledExactlyOnceWith(bout, 141, 386, 'REFEREE STOPPAGE!', '#ffd447');
  expect(spawnImpactBurst).not.toHaveBeenCalled();
  expect(sound.playSfx).not.toHaveBeenCalled();
});

test('a conscious voluntary tap remains a surrender, not an out-cold injury', async () => {
  const { bout, loser, winner, sprite } = fixture();
  Reflect.apply(recordFall, undefined, [bout, 'rival', loser, 'Holder made Receiver tap out', 'tap', winner]);
  expect(loser).not.toHaveProperty('outCold');
  expect(Reflect.get(bout, 'fallWonBy')).toBe('rival');
  await Reflect.apply(playSubmissionFinish, undefined, [bout, Reflect.get(bout, 'lastFall')]);
  expect(sprite.setFrame).toHaveBeenCalledWith(POSE.TAP);
  expect(sprite.setFrame).toHaveBeenCalledWith(POSE.TAP + 2);
  expect(spawnImpactBurst).toHaveBeenCalledTimes(3);
  expect(bout.stage.refereeShows).toHaveBeenCalledWith(REF.WAVE);
});
