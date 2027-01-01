import { expect, it, vi } from 'vitest';
vi.mock('phaser', () => ({ default: {} }));
import { walkTo } from '../src/scenes/RoyalBrawl';
import { POSE } from '../src/systems/paperDoll';

it('projected running tweens a clock, not old sprite pixels, and uses the latest projection for every sample', () => {
  const sprite = {
    x: 10,
    y: 30,
    setPosition: vi.fn(function (x: number, y: number) {
      sprite.x = x;
      sprite.y = y;
      return sprite;
    }),
    setFrame: vi.fn(() => sprite),
    setFlipX: vi.fn(() => sprite),
    setAngle: vi.fn(() => sprite),
  };
  interface Config {
    targets: object;
    x?: number;
    y?: number;
    onUpdate: (t: { progress: number }) => void;
    onComplete: () => void;
  }
  const add = vi.fn<(config: Config) => void>();
  const scene = { tweens: { add } };
  let scale = 1,
    floor = 30;
  const arrived = vi.fn();
  Reflect.apply(walkTo, undefined, [
    scene,
    { sprite, visibleHeight: 100 },
    110,
    30,
    { run: true, arrived, project: (share: number) => ({ x: (10 + share * 100) * scale, y: floor }) },
  ]);
  const config = add.mock.calls[0][0];
  expect(config.targets).not.toBe(sprite);
  expect(config.x).toBeUndefined();
  expect(config.y).toBeUndefined();
  config.onUpdate({ progress: 0.5 });
  expect([sprite.x, sprite.y]).toEqual([60, 30]);
  scale = 2;
  floor = 95;
  config.onUpdate({ progress: 0.5 });
  expect([sprite.x, sprite.y]).toEqual([120, 95]);
  config.onComplete();
  expect([sprite.x, sprite.y]).toEqual([220, 95]);
  expect(sprite.setFrame).toHaveBeenLastCalledWith(POSE.IDLE);
  expect(arrived).toHaveBeenCalledOnce();
});
