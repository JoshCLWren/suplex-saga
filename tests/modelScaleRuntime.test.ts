import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Math: { Clamp: (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v)) } },
}));
const { pairScene } = vi.hoisted(() => ({ pairScene: vi.fn() }));
vi.mock('../src/scenes/three/pairRenderer', async (original) => ({
  ...(await original<typeof import('../src/scenes/three/pairRenderer')>()),
  pairScene,
  pairGraphicsAvailable: () => true,
}));

import { ModelMoves } from '../src/scenes/stage/modelMove';
import { matchFiles, matchSpec } from '../src/data/moveFile/catalogue';
import { stagePixelsPerMetre, NATIVE_ATLAS_PX_PER_METRE } from '../src/scenes/three/modelScale';
import quickJabs from '../moves/quick_jabs.json';
import camelClutch from '../moves/camel_clutch.json';

function picture(x: number) {
  return {
    x,
    y: 450,
    visible: true,
    frame: 0,
    scale: 1,
    angle: 0,
    setPosition(nx: number, ny: number) {
      this.x = nx;
      this.y = ny;
      return this;
    },
    setFrame(frame: number) {
      this.frame = frame;
      return this;
    },
    setScale(scale: number) {
      this.scale = scale;
      return this;
    },
    setAngle(angle: number) {
      this.angle = angle;
      return this;
    },
    setVisible(visible: boolean) {
      this.visible = visible;
      return this;
    },
    setFlipX() {
      return this;
    },
    setDepth() {
      return this;
    },
    setOrigin() {
      return this;
    },
  };
}
const unitScale = 1.6;
function wrestler(team: 'player' | 'rival', heightScale: number, visibleHeight: number) {
  const homeX = team === 'player' ? 125 : 265;
  return {
    team,
    unitScale,
    heightScale,
    visibleHeight,
    homeX,
    homeY: 450,
    appearance: { model: team },
    sprite: picture(homeX),
    shadow: picture(homeX),
    stance: 'up',
    lieX: homeX,
    lieFace: 'up',
    ko: false,
    stunned: 0,
  };
}
const ring = { left: 8, right: 382, top: 400, bottom: 500, postLeft: 10, postRight: 380, postY: 310 };
const camera = { view: { fitNativePair: false, width: 390 }, focus: vi.fn() };

afterEach(() => {
  vi.unstubAllGlobals();
  pairScene.mockReset();
});

describe('native animation renderer handoff retains physical stage metre', () => {
  it.each([
    { attackSide: 'player', keep: false, file: quickJabs },
    { attackSide: 'rival', keep: false, file: quickJabs },
    { attackSide: 'player', keep: true, file: camelClutch },
    { attackSide: 'rival', keep: true, file: camelClutch },
  ])(
    'preserves scale at approach, live, held and restored support: $attackSide / hold=$keep',
    async ({ attackSide, keep, file }) => {
      const loaded = matchFiles.put(file);
      if (!loaded.ok) throw Error(loaded.problems.join('; '));
      try {
        const a = wrestler('player', 0.82, 80),
          b = wrestler('rival', 1.26, 300);
        const attacker = attackSide === 'player' ? a : b,
          target = attacker === a ? b : a;
        const pair = picture(0).setVisible(false);
        const draw = vi.fn(() => ({ a: -0.3, b: 0.53, up: { a: 1, b: 1 } }));
        pairScene.mockResolvedValue({
          length: 60,
          keys: [0, 10, 30, 60],
          draw,
          dispose: vi.fn(),
          file: {
            impact: 10,
            held: keep ? 30 : undefined,
            sound: 'hit',
            attackerEnds: 'standing',
            defenderEnds: 'standing',
            lieFaces: () => ({ attacker: 'up', defender: 'up' }),
          },
        });
        vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0 }) });
        const stage = Reflect.construct(ModelMoves, [
          { textures: { exists: () => true, get: () => ({ refresh: vi.fn() }) }, add: { sprite: () => pair } },
        ]);
        const played = Reflect.apply(stage.play, stage, [
          { attacker, target, keep, move: matchSpec(loaded.move), outcome: 'land', onImpact: vi.fn() },
          ring,
        ]);
        await vi.waitFor(() => expect(Reflect.get(stage, 'now')).toBeTruthy());
        const expectedMetre = stagePixelsPerMetre(unitScale);
        expect(Reflect.get(stage, 'now').metre).toBe(expectedMetre);
        for (let i = 0; i < 150 && stage.playing; i++) {
          Reflect.apply(stage.update, stage, [16, camera]);
          if (pair.visible) expect(pair.scale).toBeCloseTo(expectedMetre / NATIVE_ATLAS_PX_PER_METRE, 8);
        }
        expect(await played).toBe(true);
        expect(draw).toHaveBeenCalled();
        if (keep) {
          expect(Reflect.get(stage, 'held').metre).toBe(expectedMetre);
          stage.strain(200);
          Reflect.apply(stage.update, stage, [16, camera]);
          expect(pair.scale).toBeCloseTo(expectedMetre / NATIVE_ATLAS_PX_PER_METRE, 8);
          stage.unlock(true);
        }
        expect(pair.visible).toBe(false);
        expect(a.sprite.visible && b.sprite.visible).toBe(true);
        expect(a.unitScale).toBe(unitScale);
        expect(b.unitScale).toBe(unitScale);
      } finally {
        matchFiles.remove(loaded.move.id);
      }
    }
  );
});
