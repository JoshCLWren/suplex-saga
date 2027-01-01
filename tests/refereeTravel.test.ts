import { expect, test, vi } from 'vitest';
vi.mock('../src/systems/characterRenderer', () => ({ LINEAR_FILTER: 1 }));
import { REF_GAIT, REF_DESCENT, REF_COUNT_ARC } from '../src/data/refereeAsset';
import { Referee, REF } from '../src/scenes/stage/referee';
import type { RingGeometry } from '../src/scenes/stage/types';
import type Phaser from 'phaser';

const ring: RingGeometry = {
  left: 100,
  right: 700,
  top: 200,
  bottom: 400,
  postLeft: 100,
  postRight: 700,
  postY: 200,
  interiorAt: () => [110, 690],
};
function fixture() {
  const sprite = {
    x: 250,
    y: 220,
    visible: true,
    depth: 22,
    scaleY: 1,
    frame: -1,
    flip: false,
    setOrigin() {
      return this;
    },
    setDepth(d: number) {
      this.depth = d;
      return this;
    },
    setPosition(x: number, y: number) {
      this.x = x;
      this.y = y;
      return this;
    },
    setVisible(v: boolean) {
      this.visible = v;
      return this;
    },
    setScale(s: number) {
      this.scaleY = s;
      return this;
    },
    setFrame(frame: number) {
      this.frame = frame;
      return this;
    },
    setFlipX(v: boolean) {
      this.flip = v;
      return this;
    },
  };
  const added: any[] = [];
  const kill = vi.fn(() => added.at(-1)?.onStop());
  const timers: { at: number; call: () => void; remove: ReturnType<typeof vi.fn> }[] = [];
  const scene = {
    time: {
      delayedCall(at: number, call: () => void) {
        const timer = { at, call, remove: vi.fn() };
        timers.push(timer);
        return timer;
      },
    },
    textures: { get: () => ({ setFilter: () => {} }) },
    add: { sprite: () => sprite },
    tweens: { killTweensOf: kill, add: (config: unknown) => added.push(config), getTweensOf: () => [] },
  } as unknown as Phaser.Scene;
  const ref = new Referee(scene);
  ref.layout(160, ring);
  return { ref, sprite, added, kill, timers };
}
test('a newer explicit gesture resolves cancelled visual wait and stale tween cannot overwrite it', async () => {
  const { ref, sprite, added } = fixture();
  let finished = 0;
  const old = ref.to(400, 240, REF.HAND_UP, 380, true).then(() => {
    finished++;
  });
  const stale = added.at(-1);
  ref.shows(REF.SLAP);
  await old;
  stale.onComplete();
  stale.onStop();
  expect(finished).toBe(1);
  expect(sprite.frame).toBe(REF.SLAP);
});

test('ordinary watch and forced layout cannot cancel awaited explicit pin approach, count starts at requested spot and duration', async () => {
  const { ref, sprite, added, kill } = fixture();
  const count = ref.to(450, 260, REF.HAND_UP, 380, false);
  const call = added.at(-1);
  expect(call.duration).toBe(380);
  const stops = kill.mock.calls.length;
  ref.watch(ring, 300, 400);
  ref.home(ring, 0);
  expect(added).toHaveLength(1);
  expect(kill).toHaveBeenCalledTimes(stops);
  sprite.setPosition(330, 235);
  call.onUpdate();
  expect(sprite.depth).toBe(25 + 235);
  expect(REF_GAIT.frames).toContain(sprite.frame);
  call.onComplete();
  await count;
  expect([sprite.x, sprite.y, sprite.frame, sprite.flip]).toEqual([450, 260, REF.HAND_UP, false]);
  ref.shows(REF.SLAP);
  expect(sprite.frame).toBe(REF.SLAP);
});

test('same ordinary observation does not restart a moving watch; long route uses body-height pace', () => {
  const { ref, sprite, added, kill } = fixture();
  ref.watch(ring, 620, 680);
  expect(added).toHaveLength(1);
  expect(added[0].duration).toBeGreaterThan(320);
  ref.watch(ring, 620, 680);
  ref.home(ring, 0);
  expect(added).toHaveLength(1);
  expect(kill).not.toHaveBeenCalled();
  added[0].onComplete();
  expect(sprite.frame).toBe(REF.STAND);
});
test('already-in-place official enters count without bogus walking but preserves explicit wait', async () => {
  const { ref, sprite, added } = fixture();
  const scale = sprite.scaleY;
  const promise = ref.to(250, 220, REF.HAND_UP, 380, true);
  expect(sprite.frame).toBe(REF_DESCENT[0]);
  expect(sprite.scaleY).toBe(scale);
  expect(added[0].duration).toBe(380);
  added[0].onComplete();
  await promise;
  expect([sprite.x, sprite.y, sprite.frame]).toEqual([250, 220, REF.HAND_UP]);
});
test('hidden scene settles the pending visual wait and stopped tween cannot later resurrect a gesture', async () => {
  const { ref, sprite, added } = fixture();
  const p = ref.to(450, 260, REF.HAND_UP);
  const stale = added.at(-1);
  ref.show(false);
  await p;
  stale.onComplete();
  expect(sprite.visible).toBe(false);
  expect(sprite.frame).not.toBe(REF.HAND_UP);
});

test('a stale count subframe cannot overwrite slap, hide or a newer count sequence', () => {
  const { ref, sprite, timers } = fixture();
  ref.shows(REF.CROUCH);
  ref.countSwing(520, true);
  expect(sprite.frame).toBe(REF.CROUCH);
  const old = timers.slice();
  old[0].call();
  expect(sprite.frame).toBe(REF_COUNT_ARC[5]);
  ref.shows(REF.SLAP);
  expect(old.every((timer) => timer.remove.mock.calls.length === 1)).toBe(true);
  old.at(-1)!.call();
  expect(sprite.frame).toBe(REF.SLAP);
  ref.countSwing(650, false);
  const recent = timers.slice(old.length);
  recent[0].call();
  expect(sprite.frame).toBe(REF_COUNT_ARC[5]);
  ref.show(false);
  old[0].call();
  recent.at(-1)!.call();
  expect(sprite.frame).toBe(REF_COUNT_ARC[5]);
  expect(sprite.visible).toBe(false);
});
