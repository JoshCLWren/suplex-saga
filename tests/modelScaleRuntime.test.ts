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
const landscape = { left: 272, right: 572, top: 189, bottom: 236, postLeft: 260, postRight: 584, postY: 79 };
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
        const impact = vi.fn();
        const played = Reflect.apply(stage.play, stage, [
          { attacker, target, keep, move: matchSpec(loaded.move), outcome: 'land', onImpact: impact },
          ring,
        ]);
        await vi.waitFor(() => expect(Reflect.get(stage, 'now')).toBeTruthy());
        const expectedMetre = stagePixelsPerMetre(unitScale);
        expect(Reflect.get(stage, 'now').metre).toBe(expectedMetre);
        const original = [
          { x: a.homeX, y: a.homeY },
          { x: b.homeX, y: b.homeY },
        ];
        const reflow = (field: 'now' | 'held') => {
          const run = Reflect.get(stage, field);
          const clip = run.clip;
          const calls = impact.mock.calls.length;
          const oldLocal = (pair.x - run.origin) / run.metre;
          Object.assign(a, { unitScale: 1.0, homeX: 344, homeY: 219 });
          Object.assign(b, { unitScale: 1.0, homeX: 500, homeY: 219 });
          Reflect.apply(stage.update, stage, [0, camera, landscape]);
          const resized = Reflect.get(stage, field);
          expect(resized.clip).toBe(clip);
          expect(impact.mock.calls.length).toBe(calls);
          expect(pair.scale).toBeCloseTo(stagePixelsPerMetre(1) / NATIVE_ATLAS_PX_PER_METRE, 8);
          expect(pair.y).toBe(219);
          expect((pair.x - resized.origin) / resized.metre).toBeCloseTo(oldLocal, 8);
          Object.assign(a, { unitScale, homeX: original[0].x, homeY: original[0].y });
          Object.assign(b, { unitScale, homeX: original[1].x, homeY: original[1].y });
          Reflect.apply(stage.update, stage, [0, camera, ring]);
          expect(Reflect.get(stage, field).clip).toBe(clip);
          expect(impact.mock.calls.length).toBe(calls);
          expect(pair.scale).toBeCloseTo(expectedMetre / NATIVE_ATLAS_PX_PER_METRE, 8);
          expect(pair.y).toBe(original[1].y);
        };
        let resizedWhileActive = false;
        for (let i = 0; i < 150 && stage.playing; i++) {
          Reflect.apply(stage.update, stage, [16, camera, ring]);
          if (pair.visible) {
            expect(pair.scale).toBeCloseTo(expectedMetre / NATIVE_ATLAS_PX_PER_METRE, 8);
            if (stage.playing && !resizedWhileActive) {
              reflow('now');
              resizedWhileActive = true;
            }
          }
        }
        expect(resizedWhileActive).toBe(true);
        expect(await played).toBe(true);
        expect(draw).toHaveBeenCalled();
        if (keep) {
          expect(Reflect.get(stage, 'held').metre).toBe(expectedMetre);
          reflow('held');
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
