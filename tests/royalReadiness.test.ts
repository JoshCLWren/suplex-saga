import { beforeEach, describe, expect, it, vi } from 'vitest';

const completeKeys = vi.hoisted(() => new Set<string>());

vi.mock('phaser', () => ({
  default: { Math: { Clamp: (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v)) } },
}));
vi.mock('../src/systems/characterRenderer', () => ({
  wrestlerSheetComplete: (key: string) => completeKeys.has(key),
  wrestlerTextureReady: () => true,
}));

import { RoyalBrawl, type Brawler } from '../src/scenes/RoyalBrawl';
import { POSE } from '../src/systems/paperDoll';

function man(uid: string, key: string): Brawler {
  const frames: number[] = [];
  const sprite: Record<string, unknown> = {
    x: 0,
    y: 0,
    visible: true,
    active: true,
    texture: { key },
    frames,
  };
  for (const name of ['setVisible', 'setAlpha', 'setAngle', 'setDepth', 'setFlipX']) sprite[name] = () => sprite;
  sprite.setPosition = (x: number, y: number) => Object.assign(sprite, { x, y });
  sprite.setFrame = (frame: number) => {
    frames.push(frame);
    return sprite;
  };
  const shadow: Record<string, unknown> = {};
  for (const name of ['setVisible', 'setDepth', 'setPosition']) shadow[name] = () => shadow;
  return { uid, sprite, shadow, visibleHeight: 85, homeX: 0, homeY: 0 } as unknown as Brawler;
}

function royalBrawl() {
  let beat: () => void = () => {};
  const time = {
    now: 0,
    addEvent: ({ callback }: { callback: () => void }) => {
      beat = callback;
      return { remove: () => {} };
    },
  };
  const royal = new RoyalBrawl({ time, tweens: { add: () => ({ remove: () => {} }) } } as never);
  return { royal, beat: () => beat() };
}

const box = { left: 0, right: 100, top: 400, bottom: 500 };

beforeEach(() => {
  completeKeys.clear();
});

describe('battle royal spare men wait for both complete sheets', () => {
  it('keeps both men on painted idle when only the left man is complete', () => {
    completeKeys.add('tex_a');
    const a = man('a', 'tex_a');
    const b = man('b', 'tex_b');
    const { royal, beat } = royalBrawl();
    royal.arrange([a, b], box);
    Object.assign(a.sprite!, { x: 30, y: 450 });
    Object.assign(b.sprite!, { x: 70, y: 450 });
    beat();
    beat();
    expect((a.sprite as unknown as { frames: number[] }).frames).toEqual([POSE.IDLE, POSE.IDLE]);
    expect((b.sprite as unknown as { frames: number[] }).frames).toEqual([POSE.IDLE, POSE.IDLE]);
  });

  it('keeps both men on painted idle when only the right man is complete', () => {
    completeKeys.add('tex_b');
    const a = man('a', 'tex_a');
    const b = man('b', 'tex_b');
    const { royal, beat } = royalBrawl();
    royal.arrange([a, b], box);
    Object.assign(a.sprite!, { x: 30, y: 450 });
    Object.assign(b.sprite!, { x: 70, y: 450 });
    beat();
    beat();
    expect((a.sprite as unknown as { frames: number[] }).frames).toEqual([POSE.IDLE, POSE.IDLE]);
    expect((b.sprite as unknown as { frames: number[] }).frames).toEqual([POSE.IDLE, POSE.IDLE]);
  });

  it('allows trading frames only once both sheets are complete', () => {
    completeKeys.add('tex_a');
    completeKeys.add('tex_b');
    const a = man('a', 'tex_a');
    const b = man('b', 'tex_b');
    const { royal, beat } = royalBrawl();
    royal.arrange([a, b], box);
    Object.assign(a.sprite!, { x: 30, y: 450 });
    Object.assign(b.sprite!, { x: 70, y: 450 });
    beat();
    beat();
    expect((a.sprite as unknown as { frames: number[] }).frames.at(-1)).not.toBe(POSE.IDLE);
    expect((b.sprite as unknown as { frames: number[] }).frames.at(-1)).not.toBe(POSE.IDLE);
  });

  it('keeps the rope branch idle for an incomplete pair and allows it only when both are complete', () => {
    completeKeys.add('tex_a');
    const a = man('a', 'tex_a');
    const b = man('b', 'tex_b');
    const { royal, beat } = royalBrawl();
    royal.arrange([a, b], box);
    Object.assign(a.sprite!, { x: 5, y: 450 });
    Object.assign(b.sprite!, { x: 95, y: 450 });
    beat();
    beat();
    expect((a.sprite as unknown as { frames: number[] }).frames).toEqual([POSE.IDLE, POSE.IDLE]);
    expect((b.sprite as unknown as { frames: number[] }).frames).toEqual([POSE.IDLE, POSE.IDLE]);

    completeKeys.add('tex_b');
    beat();
    expect((a.sprite as unknown as { frames: number[] }).frames.at(-1)).toBe(POSE.HEAVE);
    expect((b.sprite as unknown as { frames: number[] }).frames.at(-1)).toBe(POSE.CLING);
  });
});
