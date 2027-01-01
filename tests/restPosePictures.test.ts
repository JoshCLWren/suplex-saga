import { expect, it, vi } from 'vitest';
import { RestPosePictures } from '../src/scenes/stage/restPosePictures';
import { POSE } from '../src/systems/paperDoll';
import { stagePixelsPerMetre } from '../src/scenes/three/modelScale';

function fixture() {
  const pictures: ReturnType<typeof sprite>[] = [];
  function sprite() {
    const s = {
      x: 200,
      y: 300,
      depth: 25,
      active: true,
      visible: true,
      alpha: 1,
      frame: { name: Number(POSE.FLAT) },
      setPosition: vi.fn(),
      setScale: vi.fn(),
      setOrigin: vi.fn(),
      setFlipX: vi.fn(),
      setDepth: vi.fn(),
      setVisible: vi.fn((v: boolean) => {
        s.visible = v;
        return s;
      }),
      setAlpha: vi.fn((v: number) => {
        s.alpha = v;
        return s;
      }),
      destroy: vi.fn(),
    };
    for (const f of [s.setPosition, s.setScale, s.setOrigin, s.setFlipX, s.setDepth]) f.mockReturnValue(s);
    return s;
  }
  const scene = {
    textures: { addCanvas: vi.fn(), remove: vi.fn() },
    add: {
      sprite: vi.fn(() => {
        const s = sprite();
        pictures.push(s);
        return s;
      }),
    },
  };
  const rest = Reflect.construct(RestPosePictures, [scene]);
  const a = { uid: 'a', sprite: sprite(), unitScale: 1 };
  const b = { uid: 'b', sprite: sprite(), unitScale: 1 };
  const captureActor = vi.fn(() => ({}));
  const m = {
    continuous: true,
    clip: 1500,
    dir: -1,
    hips: { a: -0.98, b: -2.75, cameraX: -1 },
    o: { attacker: a, target: b },
    scene: { length: 1500, captureActor, file: { attackerEnds: 'down', defenderEnds: 'down' } },
  };
  return { rest, m, a, b, scene, captureActor, pictures };
}

it('copies each authored downed actor with the same projected hip anchor and shared metre', () => {
  const { rest, m, a, b, scene, captureActor, pictures } = fixture();
  rest.capture(m);
  expect(captureActor.mock.calls).toEqual([['attacker'], ['defender']]);
  expect(a.sprite.alpha).toBe(0);
  expect(b.sprite.alpha).toBe(0);
  expect(pictures[0].setPosition).toHaveBeenCalledWith(200 + 0.02 * stagePixelsPerMetre(1), 300);
  expect(pictures[1].setPosition).toHaveBeenCalledWith(200 - 1.75 * stagePixelsPerMetre(1), 300);
  expect(pictures[0].setFlipX).toHaveBeenCalledWith(true);
  expect(scene.textures.addCanvas).toHaveBeenCalledTimes(2);
});
it('lets the next recovery frame replace a downed endpoint and destroys only its cached texture', () => {
  const { rest, m, a, b, scene, pictures } = fixture();
  rest.capture(m);
  a.sprite.frame.name = POSE.SIT;
  rest.sync();
  expect(a.sprite.alpha).toBe(1);
  expect(b.sprite.alpha).toBe(0);
  expect(pictures[0].destroy).toHaveBeenCalledOnce();
  expect(scene.textures.remove).toHaveBeenCalledWith('native_rest_a');
  expect(pictures[1].destroy).not.toHaveBeenCalled();
  rest.dispose();
  expect(b.sprite.alpha).toBe(1);
  expect(pictures[1].destroy).toHaveBeenCalledOnce();
});
it('hides old downed picture during native pair drawing; only final down endpoints get captured', () => {
  const { rest, m, a, captureActor, pictures } = fixture();
  rest.capture(m);
  a.sprite.visible = false;
  rest.sync();
  expect(pictures[0].visible).toBe(false);
  expect(a.sprite.alpha).toBe(1);
  m.clip = 1400;
  rest.capture(m);
  expect(captureActor).toHaveBeenCalledTimes(2);
  expect(pictures[0].destroy).toHaveBeenCalledOnce();
});

it('keeps the native climb endpoint anchored to the resized pad only until the perch is left', () => {
  const { rest, a, scene, pictures } = fixture();
  const climber = { ...a, stance: 'top' };
  const ring = { left: 0, right: 400, top: 300, bottom: 500, postLeft: 35, postRight: 365, postY: 230 };
  rest.capturePerch(climber, {}, 1, 1.3, ring);
  expect(climber.sprite.alpha).toBe(0);
  expect(pictures[0].setPosition).toHaveBeenCalledWith(ring.postLeft, ring.postY + 1.3 * stagePixelsPerMetre(1));
  climber.unitScale = 0.5;
  const rotated = { ...ring, postLeft: 180, postY: 120 };
  rest.sync(rotated);
  expect(pictures[0].setPosition).toHaveBeenCalledWith(
    rotated.postLeft,
    rotated.postY + 1.3 * stagePixelsPerMetre(0.5)
  );
  climber.sprite.visible = false;
  rest.sync(rotated);
  expect(pictures[0].visible).toBe(false);
  expect(climber.sprite.alpha).toBe(1);
  climber.sprite.visible = true;
  climber.stance = 'up';
  rest.sync(rotated);
  expect(pictures[0].destroy).toHaveBeenCalledOnce();
  expect(scene.textures.remove).toHaveBeenCalledWith('native_rest_a');
  expect(climber.sprite.alpha).toBe(1);
});
